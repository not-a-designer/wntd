-- Local development seed. Loaded by `supabase db reset`.
-- Test accounts (local only, never use these anywhere else):
--   alex@wntd.test / wntd-local-test   owns the "Alex's 30th" list
--   sam@wntd.test  / wntd-local-test   a friend who can reserve
-- Shared list link: http://localhost:4200/l/demo-birthday

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated',
   'alex@wntd.test', extensions.crypt('wntd-local-test', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Alex"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated',
   'sam@wntd.test', extensions.crypt('wntd-local-test', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"display_name":"Sam"}', now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u where u.email in ('alex@wntd.test', 'sam@wntd.test');

insert into public.lists (id, owner_id, title, description, occasion, event_date, visibility, surprise_mode, share_token, delivery_address)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
        'Alex''s 30th', 'Party is at the lake house. Anything on here is perfect!', 'birthday',
        (current_date + interval '30 days')::date, 'link', true, 'demo-birthday',
        '12 Example Lane, Springfield');

insert into public.items (list_id, title, url, image_url, price, currency, notes, quantity, priority, similar_ok, favourite, position, created_by)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Pour-over coffee kettle', 'https://example.com/kettle', null, 59.00, 'USD',
   'Matte black if possible', 1, 1, true, true, 0, '11111111-1111-4111-8111-111111111111'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Climbing chalk bags', 'https://example.com/chalk', null, 18.50, 'USD',
   null, 2, 2, true, false, 1, '11111111-1111-4111-8111-111111111111'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'A day of sailing lessons', null, null, null, null,
   'An experience rather than a thing', 1, 3, false, false, 2, '11111111-1111-4111-8111-111111111111');
