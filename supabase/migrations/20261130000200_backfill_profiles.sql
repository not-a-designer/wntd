-- Accounts created before the on_auth_user_created trigger existed (for example, a Google
-- sign-in on production before the first migration ran) have no profile row, so creating
-- a list failed with "violates foreign key constraint lists_owner_id_fkey".
-- Give every existing auth user a profile, using the same name rules as handle_new_user().
insert into public.profiles (id, display_name, avatar_url)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'display_name', u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1)),
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);
