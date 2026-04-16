-- Bucket public pour photos bagages (URLs publiques)
insert into storage.buckets (id, name, public)
values ('bagages', 'bagages', true)
on conflict (id) do update set public = excluded.public;

-- Policies Storage (si RLS activé sur storage.objects)
do $$ begin
  create policy "bagages_select_public"
    on storage.objects for select
    using (bucket_id = 'bagages');
exception when duplicate_object then null;
end $$;

do $$ begin
  create policy "bagages_insert_authenticated"
    on storage.objects for insert
    to authenticated
    with check (bucket_id = 'bagages');
exception when duplicate_object then null;
end $$;

-- Sync auth.users -> public.users à l’inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.user_role;
begin
  begin
    r := coalesce(
      (nullif(trim(new.raw_user_meta_data->>'role'), ''))::public.user_role,
      'client'::public.user_role
    );
  exception when others then
    r := 'client'::public.user_role;
  end;

  insert into public.users (id, phone, full_name, country, role, onboarding_done)
  values (
    new.id,
    coalesce(new.phone, new.email),
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), ''),
    coalesce(nullif(trim(new.raw_user_meta_data->>'country'), ''), 'SN'),
    r,
    false
  )
  on conflict (id) do update set
    phone = coalesce(excluded.phone, public.users.phone),
    full_name = case
      when excluded.full_name is not null and length(trim(excluded.full_name)) > 0
      then excluded.full_name else public.users.full_name end,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
