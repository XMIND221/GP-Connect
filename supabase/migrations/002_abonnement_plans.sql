-- Plans Basic / Pro + comptage trajets mensuel
do $$ begin
  create type public.plan_type as enum ('basic', 'pro');
exception when duplicate_object then null;
end $$;

alter table public.abonnements
  add column if not exists plan_type public.plan_type default 'pro';

alter table public.abonnements
  add column if not exists trips_this_month int not null default 0;

alter table public.abonnements
  add column if not exists month_key text;

comment on column public.abonnements.plan_type is 'basic: 15k FCFA max 10 trajets/mois; pro: 30k illimité + priorité';
