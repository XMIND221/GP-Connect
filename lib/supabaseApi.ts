import type { BagageDraft, CarrierPlan, Envoi, EnvoiStatus, Trajet, UserRole } from '../types';
import { BASIC_MONTHLY_FCFA, PRO_MONTHLY_FCFA } from './plans';
import { supabase } from './supabase';
import { uploadImageToBucket } from './supabaseUpload';

export async function ensureTransporteurRow(userId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data: ex } = await supabase
    .from('transporteurs')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  if (ex?.id) return ex.id;
  const { data, error } = await supabase
    .from('transporteurs')
    .insert({ user_id: userId })
    .select('id')
    .single();
  if (error) return null;
  return data?.id ?? null;
}

export async function upsertAbonnement(
  transporteurId: string,
  plan: CarrierPlan
): Promise<{ endsAt: string | null; error?: string }> {
  if (!supabase) return { endsAt: null, error: 'Supabase non configuré.' };
  const endsAt = new Date(Date.now() + 30 * 86400000).toISOString();
  const amount = plan === 'basic' ? BASIC_MONTHLY_FCFA : PRO_MONTHLY_FCFA;
  const monthKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  const full: Record<string, unknown> = {
    transporteur_id: transporteurId,
    status: 'actif',
    amount_fcfa: amount,
    starts_at: new Date().toISOString(),
    ends_at: endsAt,
    plan_type: plan,
    trips_this_month: 0,
    month_key: monthKey,
  };

  const { error: e1 } = await supabase.from('abonnements').insert(full);
  if (!e1) return { endsAt };

  const minimal: Record<string, unknown> = {
    transporteur_id: transporteurId,
    status: 'actif',
    amount_fcfa: amount,
    starts_at: new Date().toISOString(),
    ends_at: endsAt,
  };
  const { error: e2 } = await supabase.from('abonnements').insert(minimal);
  if (!e2) return { endsAt };

  const { error: e3 } = await supabase
    .from('abonnements')
    .update({
      status: 'actif',
      amount_fcfa: amount,
      ends_at: endsAt,
      starts_at: new Date().toISOString(),
    })
    .eq('transporteur_id', transporteurId);
  if (e3) return { endsAt: null, error: e3.message };
  return { endsAt };
}

export async function incrementTrajetsMois(transporteurId: string): Promise<void> {
  if (!supabase) return;
  const mk = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const { data: sub } = await supabase
    .from('abonnements')
    .select('id, trips_this_month, month_key')
    .eq('transporteur_id', transporteurId)
    .eq('status', 'actif')
    .maybeSingle();
  if (!sub?.id) return;
  const sameMonth = sub.month_key === mk;
  const next = sameMonth ? (sub.trips_this_month ?? 0) + 1 : 1;
  await supabase
    .from('abonnements')
    .update({ trips_this_month: next, month_key: mk })
    .eq('id', sub.id);
}

export async function insertTrajet(
  transporteurId: string,
  fields: {
    depart: string;
    destination: string;
    dateDepart: string;
    kgDisponibles: number;
    prixParKgFcfa: number;
  }
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const { error } = await supabase.from('trajets').insert({
    transporteur_id: transporteurId,
    depart: fields.depart,
    destination: fields.destination,
    date_depart: fields.dateDepart,
    kg_disponibles: fields.kgDisponibles,
    prix_par_kg_fcfa: fields.prixParKgFcfa,
    actif: true,
  });
  if (error) return { error: error.message };
  return {};
}

export async function fetchTrajetsSearch(): Promise<Trajet[]> {
  if (!supabase) return [];
  const { data: trajets, error: e1 } = await supabase
    .from('trajets')
    .select('*')
    .eq('actif', true)
    .order('created_at', { ascending: false });
  if (e1 || !trajets?.length) return [];

  const tIds = [...new Set(trajets.map((t) => t.transporteur_id as string))];
  const { data: transps } = await supabase
    .from('transporteurs')
    .select('id, user_id, rating_avg')
    .in('id', tIds);
  const uids = [...new Set((transps ?? []).map((t) => t.user_id as string))];
  const { data: users } = await supabase.from('users').select('id, full_name').in('id', uids);

  const { data: subs } = await supabase
    .from('abonnements')
    .select('transporteur_id, plan_type, status, ends_at')
    .in('transporteur_id', tIds)
    .eq('status', 'actif');

  const now = Date.now();
  const userMap = new Map((users ?? []).map((u) => [u.id as string, u.full_name as string]));
  const transpMap = new Map((transps ?? []).map((t) => [t.id as string, t]));
  const subByTransporteur = new Map<string, { plan_type?: string; ends_at?: string }>();
  for (const s of subs ?? []) {
    const tid = s.transporteur_id as string;
    const end = s.ends_at ? new Date(s.ends_at as string).getTime() : 0;
    if (end > now && s.status === 'actif') {
      subByTransporteur.set(tid, {
        plan_type: s.plan_type as string | undefined,
        ends_at: s.ends_at as string,
      });
    }
  }

  const mapped: Trajet[] = trajets.map((r) => {
    const tr = transpMap.get(r.transporteur_id as string);
    const uid = tr?.user_id as string | undefined;
    const name = (uid && userMap.get(uid)) ?? 'Transporteur';
    const rating = Number(tr?.rating_avg ?? 4.5);
    const sub = subByTransporteur.get(r.transporteur_id as string);
    const isPro =
      sub?.plan_type === 'pro' && sub.ends_at && new Date(sub.ends_at).getTime() > now;
    return {
      id: r.id as string,
      transporteurId: r.transporteur_id as string,
      depart: r.depart as string,
      destination: r.destination as string,
      dateDepart: r.date_depart as string,
      kgDisponibles: Number(r.kg_disponibles),
      prixParKgFcfa: r.prix_par_kg_fcfa as number,
      carrierName: name,
      rating,
      verified: true,
      isProCarrier: Boolean(isPro),
    };
  });

  return mapped.sort((a, b) => {
    const pa = a.isProCarrier ? 1 : 0;
    const pb = b.isProCarrier ? 1 : 0;
    if (pb !== pa) return pb - pa;
    return (b.rating ?? 0) - (a.rating ?? 0);
  });
}

function mapRowToEnvoi(row: Record<string, unknown>): Envoi {
  return {
    id: row.id as string,
    clientId: row.client_id as string,
    trajetId: (row.trajet_id as string | null) ?? undefined,
    transporteurId: (row.transporteur_id as string | null) ?? undefined,
    status: row.status as Envoi['status'],
    poidsTotalKg: Number(row.poids_total_kg),
    prixEstimeFcfa: row.prix_estime_fcfa as number,
    departSouhaite: (row.depart_souhaite as string | null) ?? undefined,
    destinationSouhaite: (row.destination_souhaite as string | null) ?? undefined,
    dateSouhaitee: (row.date_souhaitee as string | null) ?? undefined,
    photoDepotUrl: (row.photo_depot_url as string | null) ?? undefined,
    photoReceptionUrl: (row.photo_reception_url as string | null) ?? undefined,
    photoLivraisonUrl: (row.photo_livraison_url as string | null) ?? undefined,
    createdAt: row.created_at as string,
  };
}

export async function fetchEnvoiById(envoiId: string): Promise<Envoi | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('envois').select('*').eq('id', envoiId).maybeSingle();
  if (error || !data) return null;
  return mapRowToEnvoi(data as Record<string, unknown>);
}

export async function fetchEnvoisForClient(clientId: string): Promise<Envoi[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('envois')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.map((row) => mapRowToEnvoi(row as Record<string, unknown>));
}

export async function fetchTransporteurIdForUser(userId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from('transporteurs')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

export type ConversationInboxRow = {
  envoiId: string;
  status: Envoi['status'];
  prixEstimeFcfa: number;
  departSouhaite?: string;
  destinationSouhaite?: string;
  lastMessageBody?: string;
  lastMessageAt?: string;
};

async function fetchLastMessagePerEnvoi(
  envoiIds: string[]
): Promise<Map<string, { body: string; createdAt: string }>> {
  const map = new Map<string, { body: string; createdAt: string }>();
  if (!supabase || envoiIds.length === 0) return map;
  const { data, error } = await supabase
    .from('messages')
    .select('envoi_id, body, created_at')
    .in('envoi_id', envoiIds)
    .order('created_at', { ascending: false });
  if (error || !data) return map;
  for (const row of data) {
    const eid = row.envoi_id as string;
    if (!map.has(eid)) {
      map.set(eid, { body: String(row.body), createdAt: String(row.created_at) });
    }
  }
  return map;
}

/** Inbox : envois du client, ou du transporteur (trajets liés + transporteur_id). */
export async function fetchConversationInboxRows(
  userId: string,
  role: UserRole
): Promise<ConversationInboxRow[]> {
  if (!supabase) return [];
  let envois: Envoi[] = [];
  if (role === 'transporteur') {
    const tid = await fetchTransporteurIdForUser(userId);
    if (!tid) return [];
    const { data: trajRows } = await supabase
      .from('trajets')
      .select('id')
      .eq('transporteur_id', tid);
    const trajIds = [...new Set((trajRows ?? []).map((r) => r.id as string))];
    let query = supabase.from('envois').select('*');
    if (trajIds.length) {
      query = query.or(`transporteur_id.eq.${tid},trajet_id.in.(${trajIds.join(',')})`);
    } else {
      query = query.eq('transporteur_id', tid);
    }
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error || !data) return [];
    envois = data.map((row) => mapRowToEnvoi(row as Record<string, unknown>));
  } else {
    envois = await fetchEnvoisForClient(userId);
  }
  const ids = envois.map((e) => e.id);
  if (!ids.length) return [];
  const lastMap = await fetchLastMessagePerEnvoi(ids);
  return envois.map((e) => {
    const lm = lastMap.get(e.id);
    return {
      envoiId: e.id,
      status: e.status,
      prixEstimeFcfa: e.prixEstimeFcfa,
      departSouhaite: e.departSouhaite,
      destinationSouhaite: e.destinationSouhaite,
      lastMessageBody: lm?.body,
      lastMessageAt: lm?.createdAt,
    };
  });
}

/** Demandes en attente sur les trajets du transporteur. */
export async function fetchPendingEnvoisForCarrier(transporteurId: string): Promise<Envoi[]> {
  if (!supabase) return [];
  const { data: trajRows } = await supabase
    .from('trajets')
    .select('id')
    .eq('transporteur_id', transporteurId);
  const trajIds = [...new Set((trajRows ?? []).map((r) => r.id as string))];
  if (!trajIds.length) return [];
  const { data, error } = await supabase
    .from('envois')
    .select('*')
    .eq('status', 'en_attente')
    .in('trajet_id', trajIds)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.map((row) => mapRowToEnvoi(row as Record<string, unknown>));
}

export async function resolveTransporteurIdForEnvoi(envoi: Envoi): Promise<string | null> {
  if (envoi.transporteurId) return envoi.transporteurId;
  if (!supabase || !envoi.trajetId) return null;
  const { data } = await supabase
    .from('trajets')
    .select('transporteur_id')
    .eq('id', envoi.trajetId)
    .maybeSingle();
  return (data?.transporteur_id as string | undefined) ?? null;
}

export async function insertAvis(
  envoiId: string,
  clientId: string,
  transporteurId: string,
  note: number,
  commentaire?: string
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const { error } = await supabase.from('avis').insert({
    envoi_id: envoiId,
    client_id: clientId,
    transporteur_id: transporteurId,
    note,
    commentaire: commentaire ?? null,
  });
  if (error) return { error: error.message };
  return {};
}

export type EnvoiProofKind = 'depot' | 'reception' | 'livraison';

export async function updateEnvoiProofPhoto(
  envoiId: string,
  kind: EnvoiProofKind,
  publicUrl: string
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const col =
    kind === 'depot'
      ? 'photo_depot_url'
      : kind === 'reception'
        ? 'photo_reception_url'
        : 'photo_livraison_url';
  const { error } = await supabase.from('envois').update({ [col]: publicUrl }).eq('id', envoiId);
  if (error) return { error: error.message };
  return {};
}

export async function updateEnvoiStatus(
  envoiId: string,
  status: EnvoiStatus
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const { error } = await supabase.from('envois').update({ status }).eq('id', envoiId);
  if (error) return { error: error.message };
  return {};
}

export async function insertEnvoiWithBagages(
  clientId: string,
  bagages: BagageDraft[],
  meta: { depart: string; destination: string; date: string },
  trajetId?: string | null
): Promise<{ envoi: Envoi | null; error?: string }> {
  if (!supabase) return { envoi: null, error: 'Supabase non configuré.' };

  const poids = bagages.reduce((s, b) => s + b.poidsEstimeKg, 0);
  const prix = Math.round(poids * 4000);

  const { data: envoiRow, error: e1 } = await supabase
    .from('envois')
    .insert({
      client_id: clientId,
      trajet_id: trajetId ?? null,
      status: 'en_attente',
      poids_total_kg: poids,
      prix_estime_fcfa: prix,
      depart_souhaite: meta.depart,
      destination_souhaite: meta.destination,
      date_souhaitee: meta.date,
    })
    .select('id, created_at')
    .single();

  if (e1 || !envoiRow) return { envoi: null, error: e1?.message ?? 'Création envoi impossible.' };

  const envoiId = envoiRow.id as string;

  for (let i = 0; i < bagages.length; i++) {
    const b = bagages[i];
    const mainPath = `${clientId}/${envoiId}/main-${i}.jpg`;
    const up1 = await uploadImageToBucket('bagages', mainPath, b.photoUri);
    if (!up1.url) {
      return { envoi: null, error: up1.error ?? 'Upload photo bagage échoué.' };
    }
    let contentUrl: string | null = null;
    if (b.photoContenuUri) {
      const cPath = `${clientId}/${envoiId}/content-${i}.jpg`;
      const up2 = await uploadImageToBucket('bagages', cPath, b.photoContenuUri);
      contentUrl = up2.url;
    }

    const { error: be } = await supabase.from('bagages').insert({
      envoi_id: envoiId,
      type: b.type,
      poids_estime_kg: b.poidsEstimeKg,
      description: b.description || '',
      photo_url: up1.url,
      photo_contenu_url: contentUrl,
    });
    if (be) return { envoi: null, error: be.message };
  }

  const envoi: Envoi = {
    id: envoiId,
    clientId,
    trajetId: trajetId ?? undefined,
    status: 'en_attente',
    poidsTotalKg: poids,
    prixEstimeFcfa: prix,
    departSouhaite: meta.depart,
    destinationSouhaite: meta.destination,
    dateSouhaitee: meta.date,
    bagagesCount: bagages.length,
    createdAt: envoiRow.created_at as string,
  };
  return { envoi };
}

export type AdminUserRow = {
  id: string;
  phone: string | null;
  full_name: string | null;
  role: UserRole;
  suspended: boolean;
  created_at: string;
};

export async function fetchAdminUsers(): Promise<AdminUserRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('users')
    .select('id, phone, full_name, role, suspended, created_at')
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id as string,
    phone: (row.phone as string | null) ?? null,
    full_name: (row.full_name as string | null) ?? null,
    role: (row.role as UserRole) ?? 'client',
    suspended: Boolean(row.suspended),
    created_at: row.created_at as string,
  }));
}

export async function setUserSuspended(
  userId: string,
  suspended: boolean
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const { error } = await supabase.from('users').update({ suspended }).eq('id', userId);
  if (error) return { error: error.message };
  return {};
}

export type AdminTransporteurRow = {
  id: string;
  userId: string;
  fullName: string;
  verified: boolean;
  identityVerified: boolean;
};

export async function fetchAdminTransporteurs(): Promise<AdminTransporteurRow[]> {
  if (!supabase) return [];
  const { data: rows, error } = await supabase.from('transporteurs').select('id, user_id, verified, identity_verified');
  if (error || !rows?.length) return [];
  const uids = [...new Set(rows.map((r) => r.user_id as string))];
  const { data: users } = await supabase.from('users').select('id, full_name').in('id', uids);
  const names = new Map((users ?? []).map((u) => [u.id as string, (u.full_name as string) ?? '']));
  return rows.map((r) => ({
    id: r.id as string,
    userId: r.user_id as string,
    fullName: names.get(r.user_id as string) ?? '',
    verified: Boolean(r.verified),
    identityVerified: Boolean(r.identity_verified),
  }));
}

export async function setTransporteurIdentityVerified(
  transporteurId: string,
  identityVerified: boolean
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const { error } = await supabase
    .from('transporteurs')
    .update({ identity_verified: identityVerified, verified: identityVerified })
    .eq('id', transporteurId);
  if (error) return { error: error.message };
  return {};
}

export type AdminAbonnementRow = {
  id: string;
  transporteurId: string;
  planType: string | null;
  status: string;
  endsAt: string | null;
  amountFcfa: number;
};

export async function fetchAdminAbonnements(): Promise<AdminAbonnementRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('abonnements')
    .select('id, transporteur_id, plan_type, status, ends_at, amount_fcfa')
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id as string,
    transporteurId: row.transporteur_id as string,
    planType: (row.plan_type as string | null) ?? null,
    status: row.status as string,
    endsAt: (row.ends_at as string | null) ?? null,
    amountFcfa: row.amount_fcfa as number,
  }));
}

export async function insertPaiementEscrow(
  envoiId: string,
  amountFcfa: number,
  provider: 'wave' | 'orange_money' | 'mock',
  externalRef: string | null
): Promise<{ id?: string; error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const { data, error } = await supabase
    .from('paiements')
    .upsert(
      {
        envoi_id: envoiId,
        amount_fcfa: amountFcfa,
        provider,
        status: 'escrow',
        external_ref: externalRef,
      },
      { onConflict: 'envoi_id' }
    )
    .select('id')
    .single();
  if (error) return { error: error.message };
  return { id: data?.id as string | undefined };
}

export async function fetchPaiementByEnvoiId(envoiId: string): Promise<{
  id: string;
  status: string;
  amount_fcfa: number;
  provider: string;
} | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('paiements')
    .select('id, status, amount_fcfa, provider')
    .eq('envoi_id', envoiId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id as string,
    status: data.status as string,
    amount_fcfa: data.amount_fcfa as number,
    provider: data.provider as string,
  };
}

export async function updatePaiementStatus(
  paiementId: string,
  status: 'en_attente' | 'escrow' | 'libere' | 'echoue' | 'rembourse'
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase non configuré.' };
  const patch: Record<string, unknown> = { status };
  if (status === 'libere') patch.escrow_released_at = new Date().toISOString();
  const { error } = await supabase.from('paiements').update(patch).eq('id', paiementId);
  if (error) return { error: error.message };
  return {};
}

export type AdminPaiementRow = {
  id: string;
  envoiId: string;
  amountFcfa: number;
  status: string;
  provider: string;
  createdAt: string;
};

export async function fetchAdminPaiements(): Promise<AdminPaiementRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('paiements')
    .select('id, envoi_id, amount_fcfa, status, provider, created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id as string,
    envoiId: row.envoi_id as string,
    amountFcfa: row.amount_fcfa as number,
    status: row.status as string,
    provider: row.provider as string,
    createdAt: row.created_at as string,
  }));
}
