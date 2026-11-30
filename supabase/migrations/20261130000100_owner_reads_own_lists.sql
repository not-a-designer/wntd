-- Creating a list failed with "new row violates row-level security policy for table lists".
-- The app inserts and reads the new row back (insert ... returning). The read policy only
-- called is_list_member(id), which looks the list up in a snapshot taken before the insert,
-- so the brand-new row was not visible to it. Owners can now read their lists directly.
drop policy "members read lists" on public.lists;
create policy "members read lists" on public.lists
  for select to authenticated using (owner_id = auth.uid() or public.is_list_member(id));
