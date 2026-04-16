import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  ensureTransporteurRow,
  incrementTrajetsMois,
  insertEnvoiWithBagages,
  updateEnvoiStatus,
  upsertAbonnement,
} from '../lib/supabaseApi';
import { storageGetItem, storageRemoveItem, storageSetItem } from '../lib/storage';
import { allowAdminPromotion, isDemoAuth } from '../lib/config';
import { isUuid } from '../lib/uuid';
import {
  addDemoEnvoi,
  getDemoEnvois,
  makeDemoProfile,
  updateDemoEnvoi,
} from '../lib/demoStore';
import {
  canPublishTrip as canPublishTripCalc,
  monthKeyNow,
  resetMonthIfNeeded,
  subscriptionIsActive,
} from '../lib/plans';
import type { User } from '@supabase/supabase-js';
import type {
  BagageDraft,
  CarrierPlan,
  CarrierSubscriptionState,
  Envoi,
  UserProfile,
  UserRole,
} from '../types';

const SESSION_KEY = 'samagp_session_v2';

type Session = {
  profile: UserProfile;
  carrierSubscription: CarrierSubscriptionState;
};

type AuthContextValue = {
  ready: boolean;
  user: UserProfile | null;
  carrierSubscription: CarrierSubscriptionState;
  /** Abonnement payé et non expiré */
  carrierSubscriptionActive: boolean;
  /** Peut publier un trajet (actif + limite Basic non atteinte) */
  canPublishTrip: boolean;
  signInPhone: (phone: string) => Promise<{ error?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<{ error?: string }>;
  signUp: (
    phone: string,
    fullName: string,
    country: string,
    role: UserRole
  ) => Promise<{ error?: string }>;
  completeOnboarding: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  /** Souscription après paiement mock / réel */
  subscribeCarrier: (plan: CarrierPlan) => Promise<void>;
  /** Test : expire l’abonnement immédiatement */
  expireSubscriptionDemo: () => Promise<void>;
  /** Après publication réussie d’un trajet */
  recordTripPublished: () => Promise<void>;
  createEnvoiLocal: (
    bagages: BagageDraft[],
    meta: { depart: string; destination: string; date: string; trajetId?: string }
  ) => Promise<Envoi | null>;
  listEnvoisLocal: () => Envoi[];
  /** Incrémenté quand les données locales / distantes changent (rafraîchir listes). */
  dataRevision: number;
  /** Force le rechargement des écrans liés aux envois (ex. après upload preuve). */
  refreshRemoteData: () => void;
  updateEnvoiStatusLocal: (id: string, status: Envoi['status']) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function defaultCarrierSub(): CarrierSubscriptionState {
  return {
    plan: null,
    endsAt: null,
    tripsThisMonth: 0,
    monthKey: monthKeyNow(),
  };
}

function parseSession(raw: string): Session | null {
  try {
    const parsed = JSON.parse(raw) as Session & { carrierSubscriptionActive?: boolean };
    if (!parsed?.profile) return null;

    let sub: CarrierSubscriptionState;
    if (parsed.carrierSubscription && typeof parsed.carrierSubscription === 'object') {
      sub = resetMonthIfNeeded({
        plan: parsed.carrierSubscription.plan ?? null,
        endsAt: parsed.carrierSubscription.endsAt ?? null,
        tripsThisMonth: parsed.carrierSubscription.tripsThisMonth ?? 0,
        monthKey: parsed.carrierSubscription.monthKey ?? monthKeyNow(),
      });
    } else if (parsed.carrierSubscriptionActive === true) {
      sub = {
        plan: 'pro',
        endsAt: new Date(Date.now() + 30 * 86400000).toISOString(),
        tripsThisMonth: 0,
        monthKey: monthKeyNow(),
      };
    } else {
      sub = defaultCarrierSub();
    }
    return { profile: parsed.profile, carrierSubscription: sub };
  } catch {
    return null;
  }
}

async function loadSession(): Promise<Session | null> {
  const raw = await storageGetItem(SESSION_KEY);
  if (!raw) return null;
  return parseSession(raw);
}

async function saveSession(s: Session | null) {
  if (!s) await storageRemoveItem(SESSION_KEY);
  else await storageSetItem(SESSION_KEY, JSON.stringify(s));
}

function mapRowToProfile(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    phone: String(row.phone ?? ''),
    fullName: String(row.full_name ?? ''),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    country: String(row.country ?? 'SN'),
    role: (row.role as UserRole) ?? 'client',
    suspended: Boolean(row.suspended),
    onboardingDone: Boolean(row.onboarding_done),
    verifiedTransporteur: Boolean((row as { verified_transporteur?: boolean }).verified_transporteur),
  };
}

type PendingMeta = {
  fullName?: string;
  country?: string;
  role?: UserRole;
  phone?: string;
};

/** Charge ou crée public.users puis l’abonnement transporteur. */
async function hydrateSessionForUser(
  authUser: User,
  pending?: PendingMeta
): Promise<Session | null> {
  if (!supabase) return null;
  const { data: row } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (row) {
    const sub = await fetchCarrierSubscriptionFromSupabase(authUser.id);
    return { profile: mapRowToProfile(row), carrierSubscription: sub };
  }

  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  let phone =
    (pending?.phone ?? '').replace(/\s/g, '') ||
    (authUser.phone ? String(authUser.phone).replace(/\s/g, '') : '') ||
    String(meta.phone ?? '').replace(/\s/g, '');
  if (!phone || phone.length < 8) {
    phone = `+${authUser.id.replace(/-/g, '').slice(0, 15)}`;
  }

  let role: UserRole = 'client';
  const r = pending?.role ?? meta.role;
  if (r === 'transporteur' || r === 'admin' || r === 'client') role = r;

  const fullName = pending?.fullName ?? String(meta.full_name ?? '');
  const country = pending?.country ?? String(meta.country ?? 'SN');

  const { error: upErr } = await supabase.from('users').upsert({
    id: authUser.id,
    phone,
    full_name: fullName,
    country,
    role,
    onboarding_done: false,
  });
  if (upErr) {
    console.warn('[SamaGP] hydrate users:', upErr.message);
    return null;
  }
  if (role === 'transporteur') await ensureTransporteurRow(authUser.id);

  const { data: row2 } = await supabase
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();
  if (!row2) return null;
  const sub = await fetchCarrierSubscriptionFromSupabase(authUser.id);
  return { profile: mapRowToProfile(row2), carrierSubscription: sub };
}

async function fetchCarrierSubscriptionFromSupabase(
  userId: string
): Promise<CarrierSubscriptionState> {
  const def = defaultCarrierSub();
  if (!supabase) return def;
  const { data: t } = await supabase
    .from('transporteurs')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  if (!t?.id) return def;

  let row: {
    status?: string;
    ends_at?: string;
    plan_type?: string;
    trips_this_month?: number;
    month_key?: string;
  } | null = null;

  const full = await supabase
    .from('abonnements')
    .select('status, ends_at, plan_type, trips_this_month, month_key')
    .eq('transporteur_id', t.id)
    .eq('status', 'actif')
    .maybeSingle();

  if (full.error) {
    const min = await supabase
      .from('abonnements')
      .select('status, ends_at')
      .eq('transporteur_id', t.id)
      .eq('status', 'actif')
      .maybeSingle();
    row = min.data;
    if (!row?.ends_at || new Date(row.ends_at) <= new Date()) return def;
    return resetMonthIfNeeded({
      plan: 'pro',
      endsAt: row.ends_at,
      tripsThisMonth: 0,
      monthKey: monthKeyNow(),
    });
  }

  row = full.data;
  if (!row?.ends_at || new Date(row.ends_at) <= new Date()) return def;

  const plan = (row.plan_type as CarrierPlan | null) ?? 'pro';
  return resetMonthIfNeeded({
    plan,
    endsAt: row.ends_at,
    tripsThisMonth: typeof row.trips_this_month === 'number' ? row.trips_this_month : 0,
    monthKey: (row.month_key as string) || monthKeyNow(),
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [demoTick, setDemoTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        const u = data.session?.user;
        if (u) {
          const s = await hydrateSessionForUser(u);
          if (!cancelled && s) {
            setSession(s);
            await saveSession(s);
          }
        } else if (!cancelled) {
          const local = await loadSession();
          if (local) setSession(local);
        }
      } else {
        const local = await loadSession();
        if (!cancelled && local) setSession(local);
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signInPhone = useCallback(async (phone: string) => {
    const normalized = phone.replace(/\s/g, '');
    if (normalized.length < 9) return { error: 'Numéro invalide.' };
    /** Mode démo : pas d’appel Supabase (sinon SMS réels + incohérence avec code 123456). */
    if (isDemoAuth()) {
      return {};
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithOtp({ phone: normalized });
      if (error) return { error: error.message };
      return {};
    }
    return {};
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const normalized = phone.replace(/\s/g, '');
    if (code.length < 4) return { error: 'Code invalide.' };
    const sb = supabase;
    if (isSupabaseConfigured && sb && !isDemoAuth()) {
      const { data, error } = await sb.auth.verifyOtp({
        phone: normalized,
        token: code,
        type: 'sms',
      });
      if (error || !data.user) return { error: error?.message ?? 'Échec vérification.' };
      const pendingRaw = await storageGetItem('samagp_pending_profile');
      let pending: PendingMeta = {};
      if (pendingRaw) {
        try {
          pending = JSON.parse(pendingRaw) as PendingMeta;
        } catch {
          /* ignore */
        }
        await storageRemoveItem('samagp_pending_profile');
      }
      pending.phone = normalized;
      const next = await hydrateSessionForUser(data.user, pending);
      if (!next) {
        return {
          error:
            'Impossible de charger le profil (vérifiez la table public.users et les politiques RLS).',
        };
      }
      setSession(next);
      await saveSession(next);
      return {};
    }
    if (code !== '123456' && code.length !== 6) {
      return { error: 'En démo, utilisez le code 123456.' };
    }
    const pendingRaw = await storageGetItem('samagp_pending_signup');
    let role: UserRole = 'client';
    let fullName = '';
    let country = 'SN';
    if (pendingRaw) {
      try {
        const p = JSON.parse(pendingRaw) as {
          role?: UserRole;
          fullName?: string;
          country?: string;
        };
        role = p.role ?? 'client';
        fullName = p.fullName ?? '';
        country = p.country ?? 'SN';
      } catch {
        /* ignore */
      }
      await storageRemoveItem('samagp_pending_signup');
    }
    const existing = await loadSession();
    const profile =
      existing?.profile.phone === normalized
        ? existing.profile
        : makeDemoProfile(normalized, role);
    profile.fullName = fullName || profile.fullName;
    profile.country = country || profile.country;
    profile.role = pendingRaw ? role : profile.role;
    if (pendingRaw) profile.onboardingDone = false;

    let carrierSubscription: CarrierSubscriptionState =
      existing?.carrierSubscription ?? defaultCarrierSub();
    carrierSubscription = resetMonthIfNeeded(carrierSubscription);

    const next: Session = { profile, carrierSubscription };
    setSession(next);
    await saveSession(next);
    return {};
  }, []);

  const signUp = useCallback(
    async (phone: string, fullName: string, country: string, role: UserRole) => {
      const normalized = phone.replace(/\s/g, '');
      const sb = supabase;
      if (isSupabaseConfigured && sb && !isDemoAuth()) {
        const { error } = await sb.auth.signInWithOtp({
          phone: normalized,
          options: {
            data: { full_name: fullName, country, role },
          },
        });
        if (error) {
          const msg = error.message ?? '';
          if (/unsupported phone provider|phone provider not configured/i.test(msg)) {
            return {
              error:
                'SMS non configuré sur Supabase. Mettez EXPO_PUBLIC_AUTH_DEMO=true dans .env (code 123456), ou configurez un fournisseur SMS dans le dashboard.',
            };
          }
          return { error: msg };
        }
        await storageSetItem(
          'samagp_pending_profile',
          JSON.stringify({ fullName, country, role, phone: normalized })
        );
        return {};
      }
      await storageSetItem(
        'samagp_pending_signup',
        JSON.stringify({ phone: normalized, fullName, country, role })
      );
      return {};
    },
    []
  );

  const completeOnboarding = useCallback(async () => {
    if (!session) return;
    const profile = { ...session.profile, onboardingDone: true };
    const next = { ...session, profile };
    setSession(next);
    await saveSession(next);
    if (supabase) {
      await supabase.from('users').update({ onboarding_done: true }).eq('id', profile.id);
    }
  }, [session]);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    await saveSession(null);
  }, []);

  const updateProfile = useCallback(
    async (patchIn: Partial<UserProfile>) => {
      if (!session) return;
      const patch = { ...patchIn };
      if (patch.role === 'admin' && !allowAdminPromotion()) {
        delete patch.role;
        if (Object.keys(patch).length === 0) return;
      }
      const profile = { ...session.profile, ...patch };
      const next = { ...session, profile };
      setSession(next);
      await saveSession(next);
      if (supabase) {
        await supabase
          .from('users')
          .update({
            full_name: profile.fullName,
            avatar_url: profile.avatarUrl,
            country: profile.country,
            role: profile.role,
          })
          .eq('id', profile.id);
      }
    },
    [session]
  );

  const subscribeCarrier = useCallback(
    async (plan: CarrierPlan) => {
      if (!session) return;
      let endsAt = new Date(Date.now() + 30 * 86400000).toISOString();
      if (
        isSupabaseConfigured &&
        supabase &&
        session.profile.role === 'transporteur' &&
        isUuid(session.profile.id)
      ) {
        const tid = await ensureTransporteurRow(session.profile.id);
        if (tid) {
          const r = await upsertAbonnement(tid, plan);
          if (r.endsAt) endsAt = r.endsAt;
        }
      }
      const carrierSubscription = resetMonthIfNeeded({
        ...session.carrierSubscription,
        plan,
        endsAt,
        monthKey: monthKeyNow(),
      });
      const next = { ...session, carrierSubscription };
      setSession(next);
      await saveSession(next);
    },
    [session]
  );

  const expireSubscriptionDemo = useCallback(async () => {
    if (!session) return;
    if (isSupabaseConfigured && supabase && isUuid(session.profile.id)) {
      const tid = await ensureTransporteurRow(session.profile.id);
      if (tid) {
        await supabase
          .from('abonnements')
          .update({ status: 'expire' })
          .eq('transporteur_id', tid)
          .eq('status', 'actif');
      }
    }
    const carrierSubscription: CarrierSubscriptionState = {
      ...resetMonthIfNeeded(session.carrierSubscription),
      endsAt: new Date(Date.now() - 1000).toISOString(),
    };
    const next = { ...session, carrierSubscription };
    setSession(next);
    await saveSession(next);
  }, [session]);

  const recordTripPublished = useCallback(async () => {
    if (!session) return;
    if (isSupabaseConfigured && supabase && isUuid(session.profile.id)) {
      const tid = await ensureTransporteurRow(session.profile.id);
      if (tid) await incrementTrajetsMois(tid);
    }
    let sub = resetMonthIfNeeded(session.carrierSubscription);
    sub = {
      ...sub,
      tripsThisMonth: sub.tripsThisMonth + 1,
    };
    const next = { ...session, carrierSubscription: sub };
    setSession(next);
    await saveSession(next);
  }, [session]);

  const createEnvoiLocal = useCallback(
    async (
      bagages: BagageDraft[],
      meta: { depart: string; destination: string; date: string; trajetId?: string }
    ): Promise<Envoi | null> => {
      if (!session) return null;
      if (isSupabaseConfigured && supabase && isUuid(session.profile.id)) {
        const { envoi, error } = await insertEnvoiWithBagages(
          session.profile.id,
          bagages,
          meta,
          meta.trajetId
        );
        if (error) {
          console.warn('[SamaGP] envoi Supabase:', error);
          return null;
        }
        if (envoi) {
          setDemoTick((t) => t + 1);
          return envoi;
        }
      }
      const poids = bagages.reduce((s, b) => s + b.poidsEstimeKg, 0);
      const prix = Math.round(poids * 4000);
      const envoi: Envoi = {
        id: `e-${Date.now()}`,
        clientId: session.profile.id,
        status: 'en_attente',
        poidsTotalKg: poids,
        prixEstimeFcfa: prix,
        departSouhaite: meta.depart,
        destinationSouhaite: meta.destination,
        dateSouhaitee: meta.date,
        bagagesCount: bagages.length,
        createdAt: new Date().toISOString(),
      };
      addDemoEnvoi(envoi);
      setDemoTick((t) => t + 1);
      return envoi;
    },
    [session]
  );

  const listEnvoisLocal = useCallback(() => {
    void demoTick;
    return getDemoEnvois();
  }, [demoTick]);

  const updateEnvoiStatusLocal = useCallback((id: string, status: Envoi['status']) => {
    void (async () => {
      if (isSupabaseConfigured && isUuid(id)) {
        const { error } = await updateEnvoiStatus(id, status);
        if (error) console.warn('[SamaGP] update envoi:', error);
      } else {
        updateDemoEnvoi(id, { status });
      }
      setDemoTick((t) => t + 1);
    })();
  }, []);

  const dataRevision = demoTick;

  const refreshRemoteData = useCallback(() => {
    setDemoTick((t) => t + 1);
  }, []);

  const carrierSubscription = session
    ? resetMonthIfNeeded(session.carrierSubscription)
    : defaultCarrierSub();

  const carrierSubscriptionActive = subscriptionIsActive(carrierSubscription);
  const canPublishTrip = canPublishTripCalc(carrierSubscription);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      user: session?.profile ?? null,
      carrierSubscription,
      carrierSubscriptionActive,
      canPublishTrip,
      signInPhone,
      verifyOtp,
      signUp,
      completeOnboarding,
      signOut,
      updateProfile,
      subscribeCarrier,
      expireSubscriptionDemo,
      recordTripPublished,
      createEnvoiLocal,
      listEnvoisLocal,
      dataRevision,
      refreshRemoteData,
      updateEnvoiStatusLocal,
    }),
    [
      ready,
      session,
      carrierSubscription,
      carrierSubscriptionActive,
      canPublishTrip,
      signInPhone,
      verifyOtp,
      signUp,
      completeOnboarding,
      signOut,
      updateProfile,
      subscribeCarrier,
      expireSubscriptionDemo,
      recordTripPublished,
      createEnvoiLocal,
      listEnvoisLocal,
      dataRevision,
      refreshRemoteData,
      updateEnvoiStatusLocal,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
