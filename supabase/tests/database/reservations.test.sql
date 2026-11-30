-- Run with: npx supabase test db
-- Checks that surprise mode and list privacy are enforced in the database.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Users: owner, friend, stranger.
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000001', 'owner@t.test', '{"display_name":"Owner"}'),
  ('a0000000-0000-4000-8000-000000000002', 'friend@t.test', '{"display_name":"Friend"}'),
  ('a0000000-0000-4000-8000-000000000003', 'stranger@t.test', '{"display_name":"Stranger"}');

insert into public.lists (id, owner_id, title, visibility, surprise_mode, share_token, delivery_address) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Birthday', 'link', true, 'tok-link', '1 Test St'),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Secret', 'private', true, 'tok-private', null);
insert into public.items (id, list_id, title, quantity) values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Kettle', 1),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'Socks', 2);

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('role', case when p_user is null then 'anon' else 'authenticated' end, true),
         set_config('request.jwt.claims',
           case when p_user is null then '{"role":"anon"}' else json_build_object('sub', p_user, 'role', 'authenticated')::text end, true);
$$;

-- 1. A guest reserves with an email and gets the delivery address back.
select pg_temp.act_as(null);
select is(
  (public.reserve_item('tok-link', 'c0000000-0000-4000-8000-000000000001', 1, 'Gran', 'gran@t.test', 'Happy birthday!') ->> 'delivery_address'),
  '1 Test St', 'guest reservation returns the delivery address');

-- 2. A guest without an email is refused.
select throws_ok(
  $$ select public.reserve_item('tok-link', 'c0000000-0000-4000-8000-000000000002', 1, 'Anon', null, null) $$,
  '22023', null, 'guest without an email cannot reserve');

-- 3. Over-reserving is refused.
select throws_like(
  $$ select public.reserve_item('tok-link', 'c0000000-0000-4000-8000-000000000001', 1, 'Late', 'late@t.test', null) $$,
  'Only 0 left%', 'cannot reserve more than the quantity wanted');

-- 4. Guests cannot read the reservations table.
select throws_ok($$ select count(*) from public.reservations $$, '42501', null, 'anon has no access to reservations');

-- 5. The shared view shows givers what is taken, but not who.
select is(
  (select (i ->> 'reserved_quantity')::int from jsonb_array_elements(public.get_shared_list('tok-link') -> 'items') i where i ->> 'title' = 'Kettle'),
  1, 'givers see the kettle is reserved');
select ok(
  public.get_shared_list('tok-link')::text not like '%Gran%' and public.get_shared_list('tok-link')::text not like '%1 Test St%',
  'shared view never reveals who reserved or the address');

-- 6. A private list is invisible through its token to outsiders.
select is(public.get_shared_list('tok-private'), null, 'private list is hidden from guests');

-- 7. A signed-in friend reserves and sees it as theirs.
select pg_temp.act_as('a0000000-0000-4000-8000-000000000002');
select lives_ok(
  $$ select public.reserve_item('tok-link', 'c0000000-0000-4000-8000-000000000002', 1) $$,
  'signed-in friend can reserve');
select ok(
  (select i -> 'my_reservation' is not null and i -> 'my_reservation' <> 'null'::jsonb
     from jsonb_array_elements(public.get_shared_list('tok-link') -> 'items') i where i ->> 'title' = 'Socks'),
  'friend sees their own reservation');

-- 8. Strangers cannot read someone else's list directly.
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select is((select count(*) from public.lists)::int, 0, 'stranger reads no lists through the table');

-- 9a. Signed-in users can create a list and read it straight back (insert ... returning), as the app does.
select pg_temp.act_as('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ insert into public.lists (title, occasion) values ('Stranger list', 'hanukkah') returning id $$,
  'a user can create a list and read it back');
select is((select count(*) from public.lists)::int, 1, 'the new owner sees only their own list');

-- 9. The owner in surprise mode sees a count, not the details.
select pg_temp.act_as('a0000000-0000-4000-8000-000000000001');
select is((public.get_list_for_editor('b0000000-0000-4000-8000-000000000001') ->> 'surprise_hidden')::boolean, true,
  'owner view is hidden in surprise mode');
select is((public.get_list_for_editor('b0000000-0000-4000-8000-000000000001') ->> 'reservation_count')::int, 2,
  'owner sees only how many reservations exist');
select ok(public.get_list_for_editor('b0000000-0000-4000-8000-000000000001')::text not like '%Gran%',
  'owner cannot see who reserved in surprise mode');

-- 10. Archiving reveals everything to the owner.
update public.lists set archived_at = now() where id = 'b0000000-0000-4000-8000-000000000001';
select ok(public.get_list_for_editor('b0000000-0000-4000-8000-000000000001')::text like '%Gran%',
  'archiving reveals who reserved');

select * from finish();
rollback;
