-- =====================================================================
-- Sellito: step 5, the staff scanner (/escaner).
-- Run ONCE in Supabase → SQL Editor. All-or-nothing: if any line fails,
-- nothing changes.
--
-- 1. Employees without email: they pick their name and type a PIN.
-- 2. The shop's phone ("device"): the owner logs in once on it.
-- 3. History: QR or manual, and what the card had before (for undo).
-- 4. The scanner's functions. All the rules live here (max per day,
--    5-minute undo, PIN attempts), so the phone can't skip them.
-- =====================================================================
begin;

-- Used to store PINs scrambled (bcrypt), never as they are.
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. EMPLOYEES AND PINS
-- ---------------------------------------------------------------------

-- An employee no longer needs a login. Owners still do.
alter table public.staff alter column user_id drop not null;
alter table public.staff add constraint staff_owner_has_login
  check (role <> 'owner' or user_id is not null);

-- In its own table (not in staff), because everyone in the shop can read
-- the staff table, and nobody should read this one.
create table public.staff_pins (
  staff_id        uuid primary key,
  shop_id         uuid not null references public.shops(id) on delete cascade,
  pin_hash        text not null,
  failed_attempts int  not null default 0,
  locked_until    timestamptz,           -- after 5 wrong PINs: wait 5 minutes
  updated_at      timestamptz not null default now(),
  foreign key (staff_id, shop_id) references public.staff (id, shop_id) on delete cascade
);

-- ---------------------------------------------------------------------
-- 2. THE SHOP'S PHONES
-- The phone keeps a long random code in a cookie; here we only save its
-- fingerprint (hash). That code opens the scanner and nothing else: the
-- owner's session does NOT stay on the shop's phone.
-- ---------------------------------------------------------------------
create table public.scanner_devices (
  id               uuid primary key default gen_random_uuid(),
  shop_id          uuid not null references public.shops(id) on delete cascade,
  location_id      uuid,                 -- which branch this phone is in
  token_hash       text not null unique,
  staff_id         uuid,                 -- who is using it now
  shift_started_at timestamptz,          -- when they typed their PIN
  revoked_at       timestamptz,          -- set it to disconnect the phone
  created_at       timestamptz not null default now(),
  foreign key (location_id, shop_id) references public.locations (id, shop_id)
    on delete set null (location_id),
  foreign key (staff_id, shop_id) references public.staff (id, shop_id)
    on delete set null (staff_id)
);
create index scanner_devices_shop_idx on public.scanner_devices (shop_id);

-- Row Level Security on, with NO policies: nobody can read or write these
-- two tables with the public key. Only our server (secret key) can.
alter table public.staff_pins      enable row level security;
alter table public.scanner_devices enable row level security;
revoke all on public.staff_pins, public.scanner_devices from anon, authenticated;
grant  all on public.staff_pins, public.scanner_devices to service_role;

-- ---------------------------------------------------------------------
-- 3. HISTORY (stamp_events)
-- ---------------------------------------------------------------------
alter table public.stamp_events
  -- 'qr' = the card was scanned. 'manual' = added from "Buscar cliente",
  -- without scanning. Null = automatic, or from before this change.
  add column source text check (source in ('qr', 'manual')),
  -- One code per tap. If the internet fails and the phone tries again,
  -- the same code arrives twice and the stamp is only added once.
  add column request_id uuid,
  -- The card just before this event, so undo leaves it exactly as it was.
  add column stamps_before int,
  add column middle_redeemed_before boolean,
  add column last_stamp_at_before timestamptz;

create unique index stamp_events_request on public.stamp_events (shop_id, request_id)
  where request_id is not null;
-- An event can be undone only once.
create unique index stamp_events_undone_once on public.stamp_events (undoes_event_id)
  where undoes_event_id is not null;

-- ---------------------------------------------------------------------
-- 4. FUNCTIONS
-- p_token_hash = fingerprint of the phone's code. The shop and the
-- employee always come from there, never from what the phone says.
-- ---------------------------------------------------------------------

-- Saves (or changes) an employee's PIN. The panel will use it too.
create function public.set_staff_pin(p_shop_id uuid, p_staff_id uuid, p_pin text)
returns void
language plpgsql set search_path = ''
as $$
begin
  if p_pin !~ '^[0-9]{4}$' then
    raise exception 'El PIN tiene que ser de 4 números.';
  end if;
  insert into public.staff_pins (staff_id, shop_id, pin_hash)
  values (p_staff_id, p_shop_id, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
  on conflict (staff_id) do update
    set pin_hash = excluded.pin_hash, failed_attempts = 0, locked_until = null, updated_at = now();
end;
$$;

-- Which shop is this phone from, and who is using it?
-- No rows = the phone is not connected. staff_id null = nobody typed a
-- PIN, the shift is over (12 hours), or the employee was turned off.
create function public.scanner_session(p_token_hash text)
returns table (shop_id uuid, location_id uuid, timezone text, staff_id uuid)
language sql stable set search_path = ''
as $$
  select d.shop_id, d.location_id, s.timezone,
         (select st.id from public.staff st
           where st.id = d.staff_id and st.active
             and d.shift_started_at > now() - interval '12 hours')
    from public.scanner_devices d
    join public.shops s on s.id = d.shop_id
   where d.token_hash = p_token_hash and d.revoked_at is null;
$$;

-- Did the card's stamps expire? They last through the day the card shows.
create function public.stamps_expired(p_last timestamptz, p_days int, p_timezone text)
returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    ((p_last + make_interval(days => p_days)) at time zone p_timezone)::date
      < (now() at time zone p_timezone)::date, false);
$$;

-- What the scanner shows about a card. Never the full phone number, and
-- never the card's id (that's what the QR contains).
create function public.scanner_card(p_card_id uuid, p_timezone text)
returns jsonb
language sql stable set search_path = ''
as $$
  with c as (
    select cu.id as customer_id, cu.name, cu.phone,
           p.stamps_required, p.reward_name, p.middle_reward_at, p.middle_reward_name, p.max_stamps_per_day,
           case when e.expired then 0 else k.stamps end as now_stamps,
           case when e.expired then false else k.middle_reward_redeemed end as now_middle
      from public.cards k
      join public.customers cu on cu.id = k.customer_id
      join public.programs p on p.id = k.program_id
      cross join lateral (
        select public.stamps_expired(k.last_stamp_at, p.stamp_expiry_days, p_timezone) as expired
      ) e
     where k.id = p_card_id
  ),
  -- What the staff did on this card and was not undone.
  -- (The welcome stamp has no staff: it's a gift and doesn't count.)
  done as (
    select ev.*, st.name as staff_name,
           (ev.created_at at time zone p_timezone)::date = (now() at time zone p_timezone)::date as is_today
      from public.stamp_events ev
      join public.staff st on st.id = ev.staff_id
     where ev.card_id = p_card_id and ev.event_type in ('stamp', 'redeem')
       and not exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id)
  )
  select jsonb_build_object(
    'customerId', c.customer_id,
    'name', c.name,
    'phoneEnd', right(c.phone, 4),
    'stamps', c.now_stamps,
    'required', c.stamps_required,
    'rewardName', c.reward_name,
    'middleAt', c.middle_reward_at,
    'middleName', c.middle_reward_name,
    'middleRedeemed', c.now_middle,
    'maxPerDay', c.max_stamps_per_day,
    -- The reward they can take now. The middle one goes first, as on the card.
    'pending', case
      when c.middle_reward_at is not null and not c.now_middle and c.now_stamps >= c.middle_reward_at then 'middle'
      when c.now_stamps >= c.stamps_required then 'main'
    end,
    -- Why the card can't get another stamp today.
    'blockedToday', case
      when exists (select 1 from done where is_today and event_type = 'redeem' and reward = 'main') then 'redeem'
      when (select count(*) from done where is_today and event_type = 'stamp') >= c.max_stamps_per_day then 'stamp'
    end,
    'lastVisit', (select jsonb_build_object('at', d.created_at, 'staff', d.staff_name)
                    from done d order by d.created_at desc limit 1)
  )
  from c;
$$;

-- The last thing this employee did, if it can still be undone.
create function public.scanner_last(p_shop_id uuid, p_staff_id uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select case when x.undone then null else jsonb_build_object(
           'eventId', x.id, 'type', x.event_type, 'at', x.created_at,
           'name', x.name, 'stamp', x.stamps_before + 1) end
    from (
      select ev.id, ev.event_type, ev.created_at, ev.stamps_before, cu.name,
             exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id) as undone
        from public.stamp_events ev
        join public.cards k on k.id = ev.card_id
        join public.customers cu on cu.id = k.customer_id
       where ev.shop_id = p_shop_id and ev.staff_id = p_staff_id
         and ev.event_type in ('stamp', 'redeem')
         and ev.created_at > now() - interval '5 minutes'
       order by ev.created_at desc limit 1
    ) x;
$$;

-- Everything the scanner needs to start. Null = phone not connected.
create function public.scanner_context(p_token_hash text)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'shop', jsonb_build_object('name', s.name, 'symbol', s.card_symbol),
    'locationId', v.location_id,
    'locations', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.created_at)
        from public.locations l where l.shop_id = s.id), '[]'),
    -- Only employees with a PIN can use the scanner.
    'staff', coalesce((
      select jsonb_agg(jsonb_build_object('id', st.id, 'name', st.name) order by st.name)
        from public.staff st join public.staff_pins pin on pin.staff_id = st.id
       where st.shop_id = s.id and st.active), '[]'),
    'staffId', v.staff_id,
    'last', case when v.staff_id is not null then public.scanner_last(s.id, v.staff_id) end
  )
  from public.scanner_session(p_token_hash) v
  join public.shops s on s.id = v.shop_id;
$$;

-- An employee starts their shift: name + PIN.
create function public.scanner_sign_in(p_token_hash text, p_staff_id uuid, p_pin text)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  c_max_wrong constant int := 5;
  v   record;
  pin public.staff_pins%rowtype;
begin
  select * into v from public.scanner_session(p_token_hash);
  if not found then return jsonb_build_object('status', 'no_device'); end if;

  -- "for update" makes simultaneous attempts wait in line.
  select sp.* into pin
    from public.staff_pins sp join public.staff st on st.id = sp.staff_id
   where sp.staff_id = p_staff_id and sp.shop_id = v.shop_id and st.active
     for update of sp;
  if not found then return jsonb_build_object('status', 'not_found'); end if;

  if pin.locked_until > now() then
    return jsonb_build_object('status', 'locked');
  end if;

  if pin.pin_hash <> extensions.crypt(p_pin, pin.pin_hash) then
    if pin.failed_attempts + 1 >= c_max_wrong then
      update public.staff_pins set failed_attempts = 0, locked_until = now() + interval '5 minutes'
       where staff_id = p_staff_id;
      return jsonb_build_object('status', 'locked');
    end if;
    update public.staff_pins set failed_attempts = pin.failed_attempts + 1 where staff_id = p_staff_id;
    return jsonb_build_object('status', 'wrong_pin', 'attemptsLeft', c_max_wrong - pin.failed_attempts - 1);
  end if;

  update public.staff_pins set failed_attempts = 0, locked_until = null where staff_id = p_staff_id;
  update public.scanner_devices set staff_id = p_staff_id, shift_started_at = now()
   where token_hash = p_token_hash;
  return jsonb_build_object('status', 'ok', 'last', public.scanner_last(v.shop_id, p_staff_id));
end;
$$;

-- Finds the card and locks it, so two phones can't change it at once.
-- With the card's id (it was in the QR) or with the customer (search).
create function public.scanner_find_card(p_shop_id uuid, p_card_id uuid, p_customer_id uuid)
returns public.cards
language sql set search_path = ''
as $$
  select k.* from public.cards k
    join public.programs p on p.id = k.program_id
   where k.shop_id = p_shop_id
     and case when p_card_id is not null then k.id = p_card_id
              else k.customer_id = p_customer_id and p.active end
     for update of k;
$$;

-- A visit: adds a stamp if the rules allow it.
--   stamped   → added                 already → no more stamps today
--   full      → card is full, redeem  not_found → not a card of this shop
-- The history says 'qr' or 'manual' depending on HOW the card was found.
-- cardId in the answer is for our server (to update the wallet card);
-- the server removes it before answering to the phone.
create function public.scanner_stamp(
  p_token_hash text, p_card_id uuid, p_customer_id uuid, p_request_id uuid)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  v         record;
  k         public.cards%rowtype;
  p         public.programs%rowtype;
  v_state   jsonb;
  v_event   uuid;
  v_expired boolean := false;
  v_status  text;
begin
  select * into v from public.scanner_session(p_token_hash);
  if not found then return jsonb_build_object('status', 'no_device'); end if;
  if v.staff_id is null then return jsonb_build_object('status', 'no_shift'); end if;

  select * into k from public.scanner_find_card(v.shop_id, p_card_id, p_customer_id);
  if k.id is null then return jsonb_build_object('status', 'not_found'); end if;
  select * into p from public.programs where id = k.program_id;

  -- The phone is trying again something that did work the first time.
  select id into v_event from public.stamp_events
   where shop_id = v.shop_id and request_id = p_request_id and card_id = k.id;
  if v_event is not null then
    return jsonb_build_object('status', 'stamped', 'eventId', v_event, 'expired', false,
      'cardId', k.id, 'card', public.scanner_card(k.id, v.timezone));
  end if;

  -- Expired stamps: the card starts over before this visit's stamp.
  if k.stamps > 0 and public.stamps_expired(k.last_stamp_at, p.stamp_expiry_days, v.timezone) then
    insert into public.stamp_events (shop_id, card_id, event_type, stamps_before,
      middle_redeemed_before, last_stamp_at_before, created_at)
    values (v.shop_id, k.id, 'expire', k.stamps, k.middle_reward_redeemed, k.last_stamp_at, clock_timestamp());
    update public.cards set stamps = 0, middle_reward_redeemed = false, last_stamp_at = null
     where id = k.id returning * into k;
    v_expired := true;
  end if;

  v_state := public.scanner_card(k.id, v.timezone);
  if k.stamps >= p.stamps_required then
    v_status := 'full';
  elsif v_state->>'blockedToday' is not null then
    v_status := 'already';
  else
    v_status := 'stamped';
    insert into public.stamp_events (shop_id, card_id, staff_id, location_id, event_type, source,
      request_id, stamps_before, middle_redeemed_before, last_stamp_at_before, created_at)
    values (v.shop_id, k.id, v.staff_id, v.location_id, 'stamp',
      case when p_card_id is not null then 'qr' else 'manual' end,
      p_request_id, k.stamps, k.middle_reward_redeemed, k.last_stamp_at, clock_timestamp())
    returning id into v_event;
    update public.cards set stamps = stamps + 1, last_stamp_at = now() where id = k.id;
    v_state := public.scanner_card(k.id, v.timezone);
  end if;

  return jsonb_build_object('status', v_status, 'eventId', v_event, 'expired', v_expired,
    'cardId', k.id, 'card', v_state);
end;
$$;

-- Gives a reward: 'middle' (the card goes on) or 'main' (it starts over).
create function public.scanner_redeem(
  p_token_hash text, p_card_id uuid, p_customer_id uuid, p_reward text, p_request_id uuid)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  v       record;
  k       public.cards%rowtype;
  v_event uuid;
begin
  select * into v from public.scanner_session(p_token_hash);
  if not found then return jsonb_build_object('status', 'no_device'); end if;
  if v.staff_id is null then return jsonb_build_object('status', 'no_shift'); end if;

  select * into k from public.scanner_find_card(v.shop_id, p_card_id, p_customer_id);
  if k.id is null then return jsonb_build_object('status', 'not_found'); end if;

  select id into v_event from public.stamp_events
   where shop_id = v.shop_id and request_id = p_request_id and card_id = k.id;
  if v_event is null then
    -- Someone may have redeemed it a second ago on another phone.
    if public.scanner_card(k.id, v.timezone)->>'pending' is distinct from p_reward then
      return jsonb_build_object('status', 'not_ready', 'card', public.scanner_card(k.id, v.timezone));
    end if;

    insert into public.stamp_events (shop_id, card_id, staff_id, location_id, event_type, reward, source,
      request_id, stamps_before, middle_redeemed_before, last_stamp_at_before, created_at)
    values (v.shop_id, k.id, v.staff_id, v.location_id, 'redeem', p_reward,
      case when p_card_id is not null then 'qr' else 'manual' end,
      p_request_id, k.stamps, k.middle_reward_redeemed, k.last_stamp_at, clock_timestamp())
    returning id into v_event;

    if p_reward = 'main' then
      update public.cards set stamps = 0, middle_reward_redeemed = false, last_stamp_at = null where id = k.id;
    else
      update public.cards set middle_reward_redeemed = true where id = k.id;
    end if;
  end if;

  return jsonb_build_object('status', 'redeemed', 'eventId', v_event,
    'cardId', k.id, 'card', public.scanner_card(k.id, v.timezone));
end;
$$;

-- Undoes a stamp or a reward, up to 5 minutes later and only if it is the
-- last thing that happened on that card.
create function public.scanner_undo(p_token_hash text, p_event_id uuid)
returns jsonb
language plpgsql set search_path = ''
as $$
declare
  v  record;
  ev public.stamp_events%rowtype;
begin
  select * into v from public.scanner_session(p_token_hash);
  if not found then return jsonb_build_object('status', 'no_device'); end if;
  if v.staff_id is null then return jsonb_build_object('status', 'no_shift'); end if;

  select * into ev from public.stamp_events
   where id = p_event_id and shop_id = v.shop_id
     and event_type in ('stamp', 'redeem') and staff_id is not null;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  perform 1 from public.cards where id = ev.card_id for update;

  -- Already undone (the phone tried again): the answer is the same.
  if not exists (select 1 from public.stamp_events where undoes_event_id = ev.id) then
    if ev.created_at < now() - interval '5 minutes' or exists (
      select 1 from public.stamp_events later
       where later.card_id = ev.card_id and later.created_at > ev.created_at and later.event_type <> 'undo'
         and not exists (select 1 from public.stamp_events u where u.undoes_event_id = later.id)
    ) then
      return jsonb_build_object('status', 'too_late');
    end if;

    insert into public.stamp_events (shop_id, card_id, staff_id, location_id, event_type, undoes_event_id, created_at)
    values (v.shop_id, ev.card_id, v.staff_id, v.location_id, 'undo', ev.id, clock_timestamp());
    update public.cards
       set stamps = ev.stamps_before, middle_reward_redeemed = ev.middle_redeemed_before,
           last_stamp_at = ev.last_stamp_at_before
     where id = ev.card_id;
  end if;

  return jsonb_build_object('status', 'undone', 'undone', ev.event_type,
    'cardId', ev.card_id, 'card', public.scanner_card(ev.card_id, v.timezone));
end;
$$;

-- "José Ñandú" → "jose nandu", so accents don't matter when searching.
create function public.plain_text(p text)
returns text
language sql immutable set search_path = ''
as $$
  select translate(lower(btrim(p)), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun');
$$;

-- Search by name, by the last 4 numbers of the WhatsApp (or more numbers),
-- or by email. At most 20 people.
create function public.scanner_search(p_token_hash text, p_query text)
returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  v        record;
  v_text   text := public.plain_text(p_query);
  v_digits text := regexp_replace(p_query, '\D', '', 'g');
begin
  select * into v from public.scanner_session(p_token_hash);
  if not found then return jsonb_build_object('status', 'no_device'); end if;
  if v.staff_id is null then return jsonb_build_object('status', 'no_shift'); end if;
  if length(v_text) < 2 then return jsonb_build_object('status', 'ok', 'people', '[]'::jsonb); end if;

  return jsonb_build_object('status', 'ok', 'people', coalesce((
    select jsonb_agg(public.scanner_card(x.card_id, v.timezone) order by x.starts desc, x.name)
      from (
        select k.id as card_id, cu.name, position(v_text in public.plain_text(cu.name)) = 1 as starts
          from public.customers cu
          join public.cards k on k.customer_id = cu.id
          join public.programs p on p.id = k.program_id and p.active
         where cu.shop_id = v.shop_id
           and (position(v_text in public.plain_text(cu.name)) > 0
             or (length(v_digits) = 4 and right(cu.phone, 4) = v_digits)
             or (length(v_digits) > 4 and position(v_digits in cu.phone) > 0)
             or (position('@' in v_text) > 0 and position(v_text in lower(cu.email)) > 0))
         order by starts desc, cu.name
         limit 20
      ) x), '[]'::jsonb));
end;
$$;

-- Only our server (secret key) may call these functions: not the public
-- key, not a logged-in person.
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and (p.proname like 'scanner\_%' or p.proname in ('set_staff_pin', 'stamps_expired', 'plain_text'))
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

commit;
