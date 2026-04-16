-- Upload avec upsert (remplacement fichier) : nécessite UPDATE / DELETE sur storage.objects
drop policy if exists "bagages_update_authenticated" on storage.objects;
create policy "bagages_update_authenticated"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'bagages')
  with check (bucket_id = 'bagages');

drop policy if exists "bagages_delete_authenticated" on storage.objects;
create policy "bagages_delete_authenticated"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'bagages');
