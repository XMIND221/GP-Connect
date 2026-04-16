-- SamaGP — schéma initial Supabase
-- Exécuter dans SQL Editor ou via CLI Supabase

-- Extensions
create extension if not exists "uuid-ossp";

-- Rôles applicatifs
create type public.user_role as enum ('client', 'transporteur', 'admin');
create type public.envoi_status as enum (
  'en_attente',
  'accepte',
  'pris_en_charge',
  'en_transit',
  'livre',
  'refuse',
  'annule'
);
create type public.paiement_status as enum ('en_attente', 'escrow', 'libere', 'echoue', 'rembourse');
create type public.paiement_provider as enum ('wave', 'orange_money', 'mock');
create type public.abonnement_status as enum ('actif', 'expire', 'annule');
create type public.bagage_type as enum ('valise', 'sac', 'carton', 'autre');

-- Profils (liés à auth.users)
create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text unique,
  full_name text,
  avatar_url text,
  country text default 'SN',
  role public.user_role not null default 'client',
  suspended boolean not null default false,
  onboarding_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Transporteur
create table public.transporteurs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users (id) on delete cascade,
  verified boolean not null default false,
  identity_verified boolean not null default false,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  bio text,
  created_at timestamptz not null default now()
);

create index idx_transporteurs_user on public.transporteurs (user_id);

-- Abonnements GP (30 000 FCFA / mois)
create table public.abonnements (
  id uuid primary key default gen_random_uuid(),
  transporteur_id uuid not null references public.transporteurs (id) on delete cascade,
  status public.abonnement_status not null default 'actif',
  amount_fcfa int not null default 30000,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index idx_abonnements_transporteur on public.abonnements (transporteur_id);

-- Trajets publiés
create table public.trajets (
  id uuid primary key default gen_random_uuid(),
  transporteur_id uuid not null references public.transporteurs (id) on delete cascade,
  depart text not null,
  destination text not null,
  date_depart date not null,
  kg_disponibles numeric(10,2) not null,
  prix_par_kg_fcfa int not null,
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

create index idx_trajets_search on public.trajets (depart, destination, date_depart);

-- Envois (commande)
create table public.envois (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.users (id) on delete cascade,
  trajet_id uuid references public.trajets (id) on delete set null,
  transporteur_id uuid references public.transporteurs (id) on delete set null,
  status public.envoi_status not null default 'en_attente',
  poids_total_kg numeric(10,2) not null default 0,
  prix_estime_fcfa int not null default 0,
  depart_souhaite text,
  destination_souhaite text,
  date_souhaitee date,
  photo_depot_url text,
  photo_reception_url text,
  photo_livraison_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_envois_client on public.envois (client_id);
create index idx_envois_trajet on public.envois (trajet_id);

-- Bagages
create table public.bagages (
  id uuid primary key default gen_random_uuid(),
  envoi_id uuid not null references public.envois (id) on delete cascade,
  type public.bagage_type not null,
  poids_estime_kg numeric(10,2) not null,
  description text,
  photo_url text not null,
  photo_contenu_url text,
  created_at timestamptz not null default now()
);

create index idx_bagages_envoi on public.bagages (envoi_id);

-- Messages (chat lié à envoi)
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  envoi_id uuid not null references public.envois (id) on delete cascade,
  sender_id uuid not null references public.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index idx_messages_envoi on public.messages (envoi_id);

-- Paiements (escrow)
create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  envoi_id uuid not null references public.envois (id) on delete cascade,
  amount_fcfa int not null,
  provider public.paiement_provider not null default 'mock',
  status public.paiement_status not null default 'en_attente',
  external_ref text,
  escrow_released_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index idx_paiements_envoi on public.paiements (envoi_id);

-- Avis
create table public.avis (
  id uuid primary key default gen_random_uuid(),
  envoi_id uuid not null unique references public.envois (id) on delete cascade,
  client_id uuid not null references public.users (id) on delete cascade,
  transporteur_id uuid not null references public.transporteurs (id) on delete cascade,
  note int not null check (note >= 1 and note <= 5),
  commentaire text,
  created_at timestamptz not null default now()
);

-- Optionnel : créer automatiquement public.users à l’inscription téléphone
-- create or replace function public.handle_new_user()
-- returns trigger as $$
-- begin
--   insert into public.users (id, phone) values (new.id, new.phone);
--   return new;
-- end;
-- $$ language plpgsql security definer;
-- create trigger on_auth_user_created after insert on auth.users
--   for each row execute function public.handle_new_user();

-- Storage buckets (à créer dans UI): avatars, bagages, preuves

alter table public.users enable row level security;
alter table public.transporteurs enable row level security;
alter table public.abonnements enable row level security;
alter table public.trajets enable row level security;
alter table public.envois enable row level security;
alter table public.bagages enable row level security;
alter table public.messages enable row level security;
alter table public.paiements enable row level security;
alter table public.avis enable row level security;

-- Politiques RLS simplifiées (à affiner en prod)
-- Exemple : utilisateur lit/écrit son profil
create policy "users_own" on public.users for all using (auth.uid() = id);

create policy "transporteurs_read" on public.transporteurs for select using (true);
create policy "transporteurs_own" on public.transporteurs for all using (
  exists (select 1 from public.users u where u.id = auth.uid() and u.id = transporteurs.user_id)
);

-- Ajuster selon vos besoins : envois visibles par client et parties liées au trajet
create policy "envois_participants" on public.envois for all using (
  client_id = auth.uid()
  or transporteur_id in (select id from public.transporteurs where user_id = auth.uid())
  or exists (select 1 from public.users where id = auth.uid() and role = 'admin')
);

create policy "bagages_via_envoi" on public.bagages for all using (
  exists (
    select 1 from public.envois e
    where e.id = bagages.envoi_id
    and (e.client_id = auth.uid() or e.transporteur_id in (select id from public.transporteurs where user_id = auth.uid()))
  )
);

create policy "messages_envoi" on public.messages for all using (
  exists (
    select 1 from public.envois e
    where e.id = messages.envoi_id
    and (e.client_id = auth.uid() or e.transporteur_id in (select id from public.transporteurs where user_id = auth.uid()))
  )
);

create policy "paiements_envoi" on public.paiements for all using (
  exists (
    select 1 from public.envois e
    where e.id = paiements.envoi_id
    and (e.client_id = auth.uid() or e.transporteur_id in (select id from public.transporteurs where user_id = auth.uid()))
  )
);

create policy "avis_read" on public.avis for select using (true);
create policy "avis_insert_client" on public.avis for insert with check (client_id = auth.uid());

create policy "trajets_read" on public.trajets for select using (actif = true or exists (
  select 1 from public.transporteurs t where t.id = trajets.transporteur_id and t.user_id = auth.uid()
));
create policy "trajets_write_carrier" on public.trajets for all using (
  exists (select 1 from public.transporteurs t where t.id = trajets.transporteur_id and t.user_id = auth.uid())
);

create policy "abonnements_own" on public.abonnements for all using (
  exists (select 1 from public.transporteurs t where t.id = abonnements.transporteur_id and t.user_id = auth.uid())
);
