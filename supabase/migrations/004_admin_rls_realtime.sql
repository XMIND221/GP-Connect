-- Admin RLS, Realtime messages, trigger PG14+ (execute function)

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.role = 'admin'::public.user_role
  );
$$;

grant execute on function public.is_admin() to authenticated;

drop policy if exists "users_admin_select" on public.users;
create policy "users_admin_select" on public.users
  for select using (public.is_admin());

drop policy if exists "users_admin_update" on public.users;
create policy "users_admin_update" on public.users
  for update using (public.is_admin());

drop policy if exists "transporteurs_admin_select" on public.transporteurs;
create policy "transporteurs_admin_select" on public.transporteurs
  for select using (public.is_admin());

drop policy if exists "transporteurs_admin_update" on public.transporteurs;
create policy "transporteurs_admin_update" on public.transporteurs
  for update using (public.is_admin());

drop policy if exists "abonnements_admin_select" on public.abonnements;
create policy "abonnements_admin_select" on public.abonnements
  for select using (public.is_admin());

drop policy if exists "trajets_admin_select" on public.trajets;
create policy "trajets_admin_select" on public.trajets
  for select using (public.is_admin());

drop policy if exists "envois_admin_select" on public.envois;
create policy "envois_admin_select" on public.envois
  for select using (public.is_admin());

drop policy if exists "messages_admin_select" on public.messages;
create policy "messages_admin_select" on public.messages
  for select using (public.is_admin());

drop policy if exists "paiements_admin_select" on public.paiements;
create policy "paiements_admin_select" on public.paiements
  for select using (public.is_admin());

-- Realtime : exposer les changements sur messages
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    execute 'alter publication supabase_realtime add table public.messages';
  end if;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
