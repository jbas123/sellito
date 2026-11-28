-- =====================================================================
-- Sellito: initial tables + Row Level Security (RLS)
-- Run ONCE in Supabase → SQL Editor. It is all-or-nothing:
-- if any line fails, nothing is created.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. TABLES
-- Every table that belongs to a shop has shop_id.
-- "unique (id, shop_id)" + the two-column foreign keys make sure a card,
-- stamp, etc. can never point to data from a DIFFERENT shop.
-- ---------------------------------------------------------------------

-- A business using Sellito (e.g. "Café Demo").
create table public.shops (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'), -- used in the signup link, e.g. /s/cafe-demo
  logo_url    text,
  brand_color text not null default '#6B4F3A',
  timezone    text not null default 'America/Argentina/Buenos_Aires',
  created_at  timestamptz not null default now()
);

-- Branches of a shop.
create table public.locations (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops(id) on delete cascade,
  name       text not null,
  address    text,
  created_at timestamptz not null default now(),
  unique (id, shop_id)
);

-- People who can log in for a shop. role 'owner' = dashboard + settings, 'staff' = scanner.
-- user_id links to the Supabase login (auth.users).
create table public.staff (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null default 'staff' check (role in ('owner', 'staff')),
  name       text not null,
  active     boolean not null default true, -- set to false instead of deleting, to keep history
  created_at timestamptz not null default now(),
  unique (shop_id, user_id),
  unique (id, shop_id)
);

-- The reward rules of a shop's card.
create table public.programs (
  id                   uuid primary key default gen_random_uuid(),
  shop_id              uuid not null references public.shops(id) on delete cascade,
  name                 text not null,
  stamps_required      int  not null check (stamps_required in (8, 10)),
  reward_name          text not null,              -- e.g. "Café gratis"
  middle_reward_at     int,                        -- null = no middle reward
  middle_reward_name   text,
  welcome_stamp        boolean not null default false,
  stamp_expiry_days    int check (stamp_expiry_days > 0), -- null = stamps never expire
  birthday_reward_name text,                       -- null = no birthday reward
  max_stamps_per_day   int  not null default 1 check (max_stamps_per_day >= 1),
  active               boolean not null default true,
  created_at           timestamptz not null default now(),
  unique (id, shop_id),
  check (
    middle_reward_at is null
    or (middle_reward_at > 0 and middle_reward_at < stamps_required and middle_reward_name is not null)
  )
);
-- Only one active program per shop.
create unique index programs_one_active_per_shop on public.programs (shop_id) where active;

-- Which fields the shop's signup form shows, and in what order.
create table public.form_fields (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops(id) on delete cascade,
  field_key  text not null,  -- 'name', 'phone', 'birth_date', 'email', 'marketing_consent' or a custom key
  label      text not null,  -- what the customer sees, e.g. "Tu WhatsApp"
  field_type text not null check (field_type in ('text', 'phone', 'email', 'date', 'checkbox')),
  required   boolean not null default false,
  enabled    boolean not null default true,
  position   int not null default 0,
  unique (shop_id, field_key)
);

-- People who signed up at a shop. The same person at two shops = two rows.
create table public.customers (
  id                uuid primary key default gen_random_uuid(),
  shop_id           uuid not null references public.shops(id) on delete cascade,
  name              text not null,
  phone             text not null,  -- WhatsApp
  email             text,
  birth_date        date,
  marketing_consent boolean not null default false,
  consent_at        timestamptz,    -- when they accepted
  extra             jsonb not null default '{}', -- answers to custom form fields
  created_at        timestamptz not null default now(),
  unique (shop_id, phone),
  unique (id, shop_id)
);

-- A customer's stamp card. The random id is what the QR code contains (no personal data).
create table public.cards (
  id                     uuid primary key default gen_random_uuid(),
  shop_id                uuid not null references public.shops(id) on delete cascade,
  customer_id            uuid not null,
  program_id             uuid not null,
  stamps                 int  not null default 0 check (stamps >= 0),
  middle_reward_redeemed boolean not null default false, -- resets when the card starts over
  last_stamp_at          timestamptz,
  created_at             timestamptz not null default now(),
  unique (customer_id, program_id),
  unique (id, shop_id),
  foreign key (customer_id, shop_id) references public.customers (id, shop_id) on delete cascade,
  foreign key (program_id, shop_id)  references public.programs (id, shop_id)
);

-- History: who (staff), where (location), what (stamp/redeem/undo/expire) and when.
create table public.stamp_events (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references public.shops(id) on delete cascade,
  card_id         uuid not null,
  staff_id        uuid,  -- null = automatic (welcome stamp, expiry)
  location_id     uuid,
  event_type      text not null check (event_type in ('stamp', 'redeem', 'undo', 'expire')),
  reward          text check (reward in ('middle', 'main', 'birthday')), -- only for 'redeem'
  undoes_event_id uuid references public.stamp_events(id),                -- only for 'undo'
  created_at      timestamptz not null default now(),
  foreign key (card_id, shop_id)     references public.cards (id, shop_id) on delete cascade,
  foreign key (staff_id, shop_id)    references public.staff (id, shop_id),
  foreign key (location_id, shop_id) references public.locations (id, shop_id)
);

-- Apple Wallet: which iPhones have a card installed (to send them updates).
create table public.wallet_devices (
  id                uuid primary key default gen_random_uuid(),
  shop_id           uuid not null references public.shops(id) on delete cascade,
  card_id           uuid not null,
  device_library_id text not null, -- Apple's id for the phone
  push_token        text not null, -- used to tell the phone "your card changed"
  created_at        timestamptz not null default now(),
  unique (device_library_id, card_id),
  foreign key (card_id, shop_id) references public.cards (id, shop_id) on delete cascade
);

-- Messages a shop sends to its customers' cards.
create table public.campaigns (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops(id) on delete cascade,
  name         text not null,
  message      text not null,
  status       text not null default 'draft' check (status in ('draft', 'scheduled', 'sent')),
  scheduled_at timestamptz,
  sent_at      timestamptz,
  created_at   timestamptz not null default now()
);

-- Indexes = faster searches for the things we look up most.
create index staff_user_id_idx          on public.staff (user_id);
create index customers_shop_name_idx    on public.customers (shop_id, name);
create index cards_shop_id_idx          on public.cards (shop_id);
create index stamp_events_card_time_idx on public.stamp_events (card_id, created_at desc);
create index stamp_events_shop_time_idx on public.stamp_events (shop_id, created_at desc);

-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS used by the security rules
-- "security definer" lets them read the staff table without
-- triggering the staff table's own rules (which would loop forever).
-- ---------------------------------------------------------------------

-- Is the logged-in person active staff (any role) of this shop?
create function public.is_shop_member(p_shop_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.staff
    where shop_id = p_shop_id
      and user_id = (select auth.uid())
      and active
  );
$$;

-- Is the logged-in person an active OWNER of this shop?
create function public.is_shop_owner(p_shop_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.staff
    where shop_id = p_shop_id
      and user_id = (select auth.uid())
      and role = 'owner'
      and active
  );
$$;

revoke execute on function public.is_shop_member(uuid), public.is_shop_owner(uuid) from public, anon;
grant  execute on function public.is_shop_member(uuid), public.is_shop_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY: ON for every table
-- With RLS on, NOTHING is allowed unless a policy below allows it.
-- The secret key (used only by our server) skips RLS; that's how
-- customer signup and wallet updates will work.
-- ---------------------------------------------------------------------
alter table public.shops          enable row level security;
alter table public.locations      enable row level security;
alter table public.staff          enable row level security;
alter table public.programs       enable row level security;
alter table public.form_fields    enable row level security;
alter table public.customers      enable row level security;
alter table public.cards          enable row level security;
alter table public.stamp_events   enable row level security;
alter table public.wallet_devices enable row level security;
alter table public.campaigns      enable row level security;

-- shops: staff see their shop, only owners edit it.
create policy "members read their shop" on public.shops
  for select to authenticated using (public.is_shop_member(id));
create policy "owners update their shop" on public.shops
  for update to authenticated
  using (public.is_shop_owner(id)) with check (public.is_shop_owner(id));

-- Settings tables: staff read, owners create/edit/delete.
create policy "members read staff" on public.staff
  for select to authenticated using (public.is_shop_member(shop_id));
create policy "owners manage staff" on public.staff
  for all to authenticated
  using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

create policy "members read locations" on public.locations
  for select to authenticated using (public.is_shop_member(shop_id));
create policy "owners manage locations" on public.locations
  for all to authenticated
  using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

create policy "members read programs" on public.programs
  for select to authenticated using (public.is_shop_member(shop_id));
create policy "owners manage programs" on public.programs
  for all to authenticated
  using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

create policy "members read form fields" on public.form_fields
  for select to authenticated using (public.is_shop_member(shop_id));
create policy "owners manage form fields" on public.form_fields
  for all to authenticated
  using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

create policy "members read campaigns" on public.campaigns
  for select to authenticated using (public.is_shop_member(shop_id));
create policy "owners manage campaigns" on public.campaigns
  for all to authenticated
  using (public.is_shop_owner(shop_id)) with check (public.is_shop_owner(shop_id));

-- customers: staff read and fix details (e.g. a typo in the phone); only owners delete.
-- New customers are created by our server during signup (secret key).
create policy "members read customers" on public.customers
  for select to authenticated using (public.is_shop_member(shop_id));
create policy "members update customers" on public.customers
  for update to authenticated
  using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy "owners delete customers" on public.customers
  for delete to authenticated using (public.is_shop_owner(shop_id));

-- cards + stamp_events: staff can only READ.
-- Adding stamps / redeeming will go through a database function (step 5)
-- that enforces the rules (max per day, 5-minute undo, etc.).
create policy "members read cards" on public.cards
  for select to authenticated using (public.is_shop_member(shop_id));
create policy "members read stamp events" on public.stamp_events
  for select to authenticated using (public.is_shop_member(shop_id));

-- wallet_devices: no policies on purpose = only our server can touch it.

-- ---------------------------------------------------------------------
-- 4. PERMISSIONS for the public API
-- anon = not logged in: no direct table access at all.
-- authenticated = logged in: allowed, but RLS above filters every row.
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

commit;
