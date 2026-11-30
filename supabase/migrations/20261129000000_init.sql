-- WNTD initial schema: profiles, lists, members, products cache, items, reservations.
-- Surprise mode is enforced here, not in the UI: list owners have no SELECT on
-- reservations and read their lists through get_list_for_editor(), which hides
-- reservation details from them while surprise mode is on.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.occasion as enum ('birthday', 'christmas', 'wedding', 'baby', 'housewarming', 'graduation', 'other');
-- private: only members; link: anyone with the share link; public: link + may be listed for discovery later.
create type public.list_visibility as enum ('private', 'link', 'public');
create type public.member_role as enum ('collaborator', 'follower');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  avatar_url text,
  -- Profile card: sizes, colours, allergies, "please don't buy me".
  sizes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text check (char_length(description) <= 2000),
  occasion public.occasion not null default 'other',
  event_date date,
  visibility public.list_visibility not null default 'link',
  surprise_mode boolean not null default true,
  share_token text not null unique default encode(extensions.gen_random_bytes(9), 'hex'),
  cover_url text,
  group_gift_url text,
  -- Shown only to someone right after they reserve.
  delivery_address text check (char_length(delivery_address) <= 500),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lists_owner_idx on public.lists (owner_id);

create table public.list_members (
  list_id uuid not null references public.lists (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null,
  created_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index list_members_user_idx on public.list_members (user_id);

-- Shared cache of resolved product links, keyed by canonical URL. Written only by the resolve-url function.
create table public.products (
  id uuid primary key default gen_random_uuid(),
  canonical_url text not null unique,
  domain text not null,
  title text,
  description text,
  brand text,
  image_url text,
  price numeric(12, 2),
  currency char(3),
  source text not null,
  confidence text not null,
  fetched_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  url text check (char_length(url) <= 2048),
  image_url text check (char_length(image_url) <= 2048),
  price numeric(12, 2) check (price >= 0),
  currency char(3),
  notes text check (char_length(notes) <= 1000),
  quantity integer not null default 1 check (quantity between 1 and 99),
  -- 1 = must-have, 2 = normal, 3 = nice to have
  priority smallint not null default 2 check (priority between 1 and 3),
  similar_ok boolean not null default false,
  second_hand_ok boolean not null default false,
  favourite boolean not null default false,
  bought_elsewhere boolean not null default false,
  position integer not null default 0,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_list_idx on public.items (list_id, position);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  guest_name text check (char_length(guest_name) <= 80),
  guest_email text check (char_length(guest_email) <= 254),
  quantity integer not null default 1 check (quantity between 1 and 99),
  message text check (char_length(message) <= 500),
  cancel_token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  created_at timestamptz not null default now(),
  constraint reservation_has_person check (user_id is not null or guest_email is not null)
);
create index reservations_item_idx on public.reservations (item_id);
create index reservations_user_idx on public.reservations (user_id);

-- Per-user log for rate-limiting the resolve-url function.
create table public.resolve_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index resolve_requests_user_time_idx on public.resolve_requests (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger lists_touch before update on public.lists for each row execute function public.touch_updated_at();
create trigger items_touch before update on public.items for each row execute function public.touch_updated_at();

-- Every new auth user gets a profile.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Access helpers (security definer so policies don't recurse)
-- ---------------------------------------------------------------------------
create function public.is_list_owner(p_list_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists where id = p_list_id and owner_id = auth.uid());
$$;

create function public.is_list_editor(p_list_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists where id = p_list_id and owner_id = auth.uid())
      or exists (select 1 from public.list_members where list_id = p_list_id and user_id = auth.uid() and role = 'collaborator');
$$;

create function public.is_list_member(p_list_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_list_editor(p_list_id)
      or exists (select 1 from public.list_members where list_id = p_list_id and user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.lists enable row level security;
alter table public.list_members enable row level security;
alter table public.products enable row level security;
alter table public.items enable row level security;
alter table public.reservations enable row level security;
alter table public.resolve_requests enable row level security;

create policy "profiles readable by signed-in users" on public.profiles
  for select to authenticated using (true);
create policy "users update their own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "members read lists" on public.lists
  for select to authenticated using (public.is_list_member(id));
create policy "users create their own lists" on public.lists
  for insert to authenticated with check (owner_id = auth.uid());
create policy "editors update lists" on public.lists
  for update to authenticated using (public.is_list_editor(id)) with check (public.is_list_editor(id));
create policy "owners delete lists" on public.lists
  for delete to authenticated using (owner_id = auth.uid());

create policy "members see the member list" on public.list_members
  for select to authenticated using (user_id = auth.uid() or public.is_list_member(list_id));
create policy "owners add members" on public.list_members
  for insert to authenticated with check (public.is_list_owner(list_id));
create policy "owners or the member remove membership" on public.list_members
  for delete to authenticated using (public.is_list_owner(list_id) or user_id = auth.uid());

create policy "products readable by signed-in users" on public.products
  for select to authenticated using (true);
-- No write policies: only the service role (resolve-url function) writes products.

create policy "members read items" on public.items
  for select to authenticated using (public.is_list_member(list_id));
create policy "editors add items" on public.items
  for insert to authenticated with check (public.is_list_editor(list_id));
create policy "editors update items" on public.items
  for update to authenticated using (public.is_list_editor(list_id)) with check (public.is_list_editor(list_id));
create policy "editors delete items" on public.items
  for delete to authenticated using (public.is_list_editor(list_id));

-- People see only their own reservations. Owners read reservation info only via get_list_for_editor().
create policy "users read their own reservations" on public.reservations
  for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: reserve_item() and cancel_reservation() do that.

-- resolve_requests: no policies; only the service role touches it.

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Whether reservation details should be hidden from the caller for this list.
create function public.reservations_hidden_for_caller(p_list public.lists) returns boolean
language sql stable set search_path = '' as $$
  select p_list.owner_id = auth.uid() and p_list.surprise_mode and p_list.archived_at is null;
$$;

-- The list as an owner or collaborator sees it. In surprise mode the owner gets
-- only a total reservation count, never which items or who.
create function public.get_list_for_editor(p_list_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_list public.lists;
  v_hidden boolean;
  v_items jsonb;
begin
  select * into v_list from public.lists where id = p_list_id;
  if v_list.id is null or not public.is_list_editor(p_list_id) then
    raise exception 'List not found' using errcode = 'P0002';
  end if;

  v_hidden := public.reservations_hidden_for_caller(v_list);

  select coalesce(jsonb_agg(
    to_jsonb(i) || jsonb_build_object(
      'reserved_quantity', case when v_hidden then null else coalesce(r.qty, 0) end,
      'reservations', case when v_hidden then null else coalesce(r.people, '[]'::jsonb) end
    ) order by i.position, i.created_at), '[]'::jsonb)
  into v_items
  from public.items i
  left join lateral (
    select sum(res.quantity) as qty,
           jsonb_agg(jsonb_build_object(
             'name', coalesce(p.display_name, res.guest_name, 'Someone'),
             'quantity', res.quantity,
             'message', res.message,
             'created_at', res.created_at) order by res.created_at) as people
    from public.reservations res
    left join public.profiles p on p.id = res.user_id
    where res.item_id = i.id
  ) r on true
  where i.list_id = p_list_id;

  return jsonb_build_object(
    'list', to_jsonb(v_list),
    'items', v_items,
    'is_owner', v_list.owner_id = auth.uid(),
    'surprise_hidden', v_hidden,
    'reservation_count', case when v_hidden then (
      select count(*) from public.reservations res join public.items i on i.id = res.item_id where i.list_id = p_list_id
    ) end
  );
end $$;

-- The list as a giver sees it through the share link (signed in or not).
-- Never returns who reserved, nor the delivery address.
create function public.get_shared_list(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_list public.lists;
  v_hidden boolean;
  v_items jsonb;
begin
  select * into v_list from public.lists where share_token = p_token;
  if v_list.id is null or (v_list.visibility = 'private' and not public.is_list_member(v_list.id)) then
    return null;
  end if;

  v_hidden := public.reservations_hidden_for_caller(v_list);

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id, 'title', i.title, 'url', i.url, 'image_url', i.image_url,
      'price', i.price, 'currency', i.currency, 'notes', i.notes,
      'quantity', i.quantity, 'priority', i.priority,
      'similar_ok', i.similar_ok, 'second_hand_ok', i.second_hand_ok, 'favourite', i.favourite,
      'bought_elsewhere', i.bought_elsewhere,
      'reserved_quantity', case when v_hidden then null else coalesce(r.qty, 0) end,
      'my_reservation', r.mine
    ) order by i.position, i.created_at), '[]'::jsonb)
  into v_items
  from public.items i
  left join lateral (
    select sum(res.quantity) as qty,
           (array_agg(jsonb_build_object('id', res.id, 'quantity', res.quantity, 'cancel_token', res.cancel_token))
              filter (where auth.uid() is not null and res.user_id = auth.uid()))[1] as mine
    from public.reservations res
    where res.item_id = i.id
  ) r on true
  where i.list_id = v_list.id;

  return jsonb_build_object(
    'list', jsonb_build_object(
      'id', v_list.id, 'title', v_list.title, 'description', v_list.description,
      'occasion', v_list.occasion, 'event_date', v_list.event_date, 'cover_url', v_list.cover_url,
      'group_gift_url', v_list.group_gift_url, 'archived', v_list.archived_at is not null,
      'has_delivery_address', v_list.delivery_address is not null,
      'owner_name', (select display_name from public.profiles where id = v_list.owner_id)
    ),
    'items', v_items,
    'viewer_is_owner', v_list.owner_id = auth.uid(),
    'surprise_hidden', v_hidden
  );
end $$;

-- Reserve an item from a shared list. Guests must give an email (for the cancel link).
create function public.reserve_item(
  p_token text,
  p_item_id uuid,
  p_quantity integer default 1,
  p_guest_name text default null,
  p_guest_email text default null,
  p_message text default null
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_list public.lists;
  v_item public.items;
  v_taken integer;
  v_res public.reservations;
begin
  select * into v_list from public.lists where share_token = p_token;
  if v_list.id is null or (v_list.visibility = 'private' and not public.is_list_member(v_list.id)) then
    raise exception 'List not found' using errcode = 'P0002';
  end if;
  if v_list.archived_at is not null then
    raise exception 'This list is archived' using errcode = 'P0001';
  end if;
  if v_list.owner_id = auth.uid() then
    raise exception 'You cannot reserve items on your own list' using errcode = 'P0001';
  end if;
  if auth.uid() is null and (p_guest_email is null or p_guest_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'A valid email is required to reserve without an account' using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity < 1 then
    raise exception 'Quantity must be at least 1' using errcode = '22023';
  end if;

  -- Lock the item so two people can't take the last one at the same time.
  select * into v_item from public.items where id = p_item_id and list_id = v_list.id for update;
  if v_item.id is null then
    raise exception 'Item not found' using errcode = 'P0002';
  end if;
  if v_item.bought_elsewhere then
    raise exception 'This item has already been bought' using errcode = 'P0001';
  end if;

  select coalesce(sum(quantity), 0) into v_taken from public.reservations where item_id = v_item.id;
  if v_taken + p_quantity > v_item.quantity then
    raise exception 'Only % left to reserve', greatest(v_item.quantity - v_taken, 0) using errcode = 'P0001';
  end if;

  insert into public.reservations (item_id, user_id, guest_name, guest_email, quantity, message)
  values (
    v_item.id,
    auth.uid(),
    case when auth.uid() is null then nullif(trim(p_guest_name), '') end,
    case when auth.uid() is null then lower(trim(p_guest_email)) end,
    p_quantity,
    nullif(trim(p_message), '')
  )
  returning * into v_res;

  return jsonb_build_object(
    'reservation_id', v_res.id,
    'cancel_token', v_res.cancel_token,
    'delivery_address', v_list.delivery_address
  );
end $$;

-- Cancel with the token from the confirmation email (guests) or my_reservation (signed-in users).
create function public.cancel_reservation(p_cancel_token text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  delete from public.reservations where cancel_token = p_cancel_token returning id into v_id;
  return v_id is not null;
end $$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon;
grant execute on function public.get_shared_list(text) to anon, authenticated;
grant execute on function public.reserve_item(text, uuid, integer, text, text, text) to anon, authenticated;
grant execute on function public.cancel_reservation(text) to anon, authenticated;
grant execute on function public.get_list_for_editor(uuid) to authenticated;
grant execute on function public.is_list_owner(uuid) to authenticated;
grant execute on function public.is_list_editor(uuid) to authenticated;
grant execute on function public.is_list_member(uuid) to authenticated;
grant execute on function public.reservations_hidden_for_caller(public.lists) to authenticated, anon;

revoke all on public.resolve_requests from anon, authenticated;
revoke insert, update, delete on public.products from anon, authenticated;
revoke all on public.reservations from anon;
revoke insert, update, delete on public.reservations from authenticated;
