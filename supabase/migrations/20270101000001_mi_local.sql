-- =====================================================================
-- Sellito: step 6b, "Mi local" and "Ajustar sellos".
-- Run ONCE in Supabase → SQL Editor. All-or-nothing: if any line fails,
-- nothing changes. No customer, card, stamp or employee is lost.
--
-- 1. New data: the owner's code, adjustments, birthday surprise, phones.
-- 2. The birthday gift, for the scanner.
-- 3. The owner's code.
-- 4. Adjust stamps and undo a redeem.
-- 5. "Mi local": employees, phones and birthday gift.
-- 6. History and home, with the adjustments.
-- 7. Permissions.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. NEW DATA
-- ---------------------------------------------------------------------

-- The owner's 4-digit code, scrambled (like the employees' PINs).
-- No policies: nobody can read or write it with the public key.
create table public.owner_codes (
  staff_id        uuid primary key,
  shop_id         uuid not null references public.shops(id) on delete cascade,
  code_hash       text not null,
  failed_attempts int  not null default 0,
  locked_until    timestamptz,           -- after 5 wrong codes: wait 5 minutes
  updated_at      timestamptz not null default now(),
  foreign key (staff_id, shop_id) references public.staff (id, shop_id) on delete cascade
);
alter table public.owner_codes enable row level security;
revoke all on public.owner_codes from anon, authenticated;
grant  all on public.owner_codes to service_role;

-- "Ajuste": the owner corrects how many stamps a card has.
alter table public.stamp_events
  drop constraint stamp_events_event_type_check,
  add constraint stamp_events_event_type_check
    check (event_type in ('stamp', 'redeem', 'undo', 'expire', 'adjust')),
  add column stamps_after int,
  add column reason text check (reason in ('staff_error', 'paper_card', 'claim', 'other')),
  add constraint stamp_events_adjust_complete
    check (event_type <> 'adjust' or (staff_id is not null and stamps_before is not null and stamps_after is not null));

-- Birthday gift: a product (birthday_reward_name), a surprise, or nothing.
alter table public.programs
  add column birthday_surprise boolean not null default false,
  add constraint programs_birthday_one_mode
    check (not birthday_surprise or birthday_reward_name is null);

-- To recognize each connected phone in the panel.
alter table public.scanner_devices
  add column device_name text,           -- "iPhone", "Android"...
  add column last_used_at timestamptz;

-- Employees can only be changed through the functions below, so the
-- owner's code can't be skipped, not even with the owner's own session.
drop policy "owners manage staff" on public.staff;
revoke insert, update, delete on public.staff from authenticated;

-- ---------------------------------------------------------------------
-- 2. THE BIRTHDAY GIFT
-- It lasts 7 days from the birthday, once a year. Null = no gift now.
--   gift = the product (null = surprise), until = the last day.
-- ---------------------------------------------------------------------
create function public.birthday_gift(p_card_id uuid, p_timezone text)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object('gift', p.birthday_reward_name, 'on', b.day, 'until', b.day + 6, 'today', b.day = t.today)
    from public.cards k
    join public.customers cu on cu.id = k.customer_id and cu.deleted_at is null
    join public.programs p on p.id = k.program_id and p.active
    cross join lateral (select (now() at time zone p_timezone)::date as today) t
    -- Their last birthday: this year's, or last year's if it didn't come yet.
    -- (Born on a 29/02: on the 28/02 of the other years.)
    cross join lateral (
      select max(x.day) as day
        from (select (cu.birth_date + make_interval(years =>
                extract(year from t.today)::int - extract(year from cu.birth_date)::int - ago))::date as day
                from generate_series(0, 1) ago) x
       where x.day <= t.today
    ) b
   where k.id = p_card_id
     and (p.birthday_surprise or p.birthday_reward_name is not null)
     and t.today <= b.day + 6
     -- Who signs up during those days gets it the next year, so nobody
     -- makes up a birthday to take the gift.
     and (cu.created_at at time zone p_timezone)::date < b.day
     -- Once a year, even if the birth date is corrected later.
     and not exists (
       select 1 from public.stamp_events ev join public.cards ck on ck.id = ev.card_id
        where ck.customer_id = cu.id and ev.event_type = 'redeem' and ev.reward = 'birthday'
          and ev.created_at > now() - interval '350 days'
          and not exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id));
$$;

-- New: the card says if there is a birthday gift.
create or replace function public.scanner_card(p_card_id uuid, p_timezone text)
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
    'birthday', public.birthday_gift(p_card_id, p_timezone),
    -- Why the card can't get another stamp today. The owner's adjustments
    -- don't count: they never use up the day's stamp.
    'blockedToday', case
      when exists (select 1 from done where is_today and event_type = 'redeem' and reward = 'main') then 'redeem'
      when (select count(*) from done where is_today and event_type = 'stamp') >= c.max_stamps_per_day then 'stamp'
    end,
    'lastVisit', (select jsonb_build_object('at', d.created_at, 'staff', d.staff_name)
                    from done d order by d.created_at desc limit 1)
  )
  from c;
$$;

-- New: 'birthday' can be redeemed. It doesn't change the stamps.
create or replace function public.scanner_redeem(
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
    if (case when p_reward = 'birthday' then public.birthday_gift(k.id, v.timezone) is null
             else public.scanner_card(k.id, v.timezone)->>'pending' is distinct from p_reward end) then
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
    elsif p_reward = 'middle' then
      update public.cards set middle_reward_redeemed = true where id = k.id;
    end if;
  end if;

  return jsonb_build_object('status', 'redeemed', 'eventId', v_event,
    'cardId', k.id, 'card', public.scanner_card(k.id, v.timezone));
end;
$$;

-- Our server calls it each time a phone uses the scanner.
create function public.scanner_seen(p_token_hash text, p_device_name text)
returns void
language sql set search_path = ''
as $$
  update public.scanner_devices
     set last_used_at = now(), device_name = coalesce(p_device_name, device_name)
   where token_hash = p_token_hash and revoked_at is null
     and (device_name is null or last_used_at is null or last_used_at < now() - interval '1 minute');
$$;

-- ---------------------------------------------------------------------
-- 3. THE OWNER'S CODE
-- ---------------------------------------------------------------------

-- Saves (or changes) the code. Only our server can call it, and only
-- after checking the password of the owner's account.
create function public.set_owner_code(p_shop_id uuid, p_user_id uuid, p_code text)
returns boolean
language plpgsql set search_path = ''
as $$
declare v_owner uuid;
begin
  if p_code is null or p_code !~ '^[0-9]{4}$' then
    raise exception 'El código tiene que ser de 4 números.';
  end if;
  select id into v_owner from public.staff
   where shop_id = p_shop_id and user_id = p_user_id and role = 'owner' and active;
  if v_owner is null then return false; end if;

  insert into public.owner_codes (staff_id, shop_id, code_hash)
  values (v_owner, p_shop_id, extensions.crypt(p_code, extensions.gen_salt('bf', 8)))
  on conflict (staff_id) do update
    set code_hash = excluded.code_hash, failed_attempts = 0, locked_until = null, updated_at = now();
  return true;
end;
$$;

-- Checks the code of the logged-in owner. problem null = it's right.
-- Only the functions below use it.
create function public.owner_code_check(p_shop_id uuid, p_code text, out owner_id uuid, out problem jsonb)
language plpgsql set search_path = ''
as $$
declare
  c_max_wrong constant int := 5;
  c public.owner_codes%rowtype;
begin
  select id into owner_id from public.staff
   where shop_id = p_shop_id and user_id = auth.uid() and role = 'owner' and active;
  -- "for update" makes simultaneous attempts wait in line.
  select * into c from public.owner_codes where staff_id = owner_id for update;
  if c.staff_id is null then
    problem := jsonb_build_object('status', 'no_code');
  elsif c.locked_until > now() then
    problem := jsonb_build_object('status', 'locked');
  elsif p_code is null or c.code_hash <> extensions.crypt(p_code, c.code_hash) then
    if c.failed_attempts + 1 >= c_max_wrong then
      update public.owner_codes set failed_attempts = 0, locked_until = now() + interval '5 minutes' where staff_id = owner_id;
      problem := jsonb_build_object('status', 'locked');
    else
      update public.owner_codes set failed_attempts = c.failed_attempts + 1 where staff_id = owner_id;
      problem := jsonb_build_object('status', 'wrong_code', 'attemptsLeft', c_max_wrong - c.failed_attempts - 1);
    end if;
  else
    update public.owner_codes set failed_attempts = 0, locked_until = null where staff_id = owner_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. ADJUST STAMPS AND UNDO A REDEEM (only the owner, with the code)
-- Besides what each one says, all the functions that ask for the code
-- can answer: no_code | wrong_code (attemptsLeft) | locked.
-- ---------------------------------------------------------------------

-- Changes how many stamps the card has, from p_from (what the owner saw)
-- to p_to.
--   ok | not_found | changed (someone added a stamp meanwhile)
create function public.panel_adjust_stamps(
  p_customer_id uuid, p_from int, p_to int, p_reason text, p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_tz      text;
  v_check   record;
  k         public.cards%rowtype;
  p         public.programs%rowtype;
begin
  select cu.shop_id, s.timezone into v_shop_id, v_tz
    from public.customers cu join public.shops s on s.id = cu.shop_id
   where cu.id = p_customer_id and cu.deleted_at is null;
  if v_shop_id is null or not public.is_shop_owner(v_shop_id) then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into v_check from public.owner_code_check(v_shop_id, p_code);
  if v_check.problem is not null then return v_check.problem; end if;

  select * into p from public.programs where shop_id = v_shop_id and active;
  select * into k from public.cards where customer_id = p_customer_id and program_id = p.id for update;
  if k.id is null then return jsonb_build_object('status', 'not_found'); end if;
  if p_from is null or p_to is null or p_from = p_to or p_to not between 0 and p.stamps_required then
    raise exception 'Datos inválidos.';
  end if;

  -- Expired stamps: the card starts over first, like in the scanner.
  if k.stamps > 0 and public.stamps_expired(k.last_stamp_at, p.stamp_expiry_days, v_tz) then
    insert into public.stamp_events (shop_id, card_id, event_type, stamps_before,
      middle_redeemed_before, last_stamp_at_before, created_at)
    values (v_shop_id, k.id, 'expire', k.stamps, k.middle_reward_redeemed, k.last_stamp_at, clock_timestamp());
    update public.cards set stamps = 0, middle_reward_redeemed = false, last_stamp_at = null
     where id = k.id returning * into k;
  end if;
  if k.stamps <> p_from then return jsonb_build_object('status', 'changed'); end if;

  insert into public.stamp_events (shop_id, card_id, staff_id, event_type, reason, stamps_before, stamps_after,
    middle_redeemed_before, last_stamp_at_before, created_at)
  values (v_shop_id, k.id, v_check.owner_id, 'adjust', p_reason, k.stamps, p_to,
    k.middle_reward_redeemed, k.last_stamp_at, clock_timestamp());
  -- Adding moves the expiry date, like a visit. Removing doesn't.
  update public.cards
     set stamps = p_to,
         last_stamp_at = case when p_to = 0 then null when p_to > k.stamps then now() else k.last_stamp_at end
   where id = k.id;
  return jsonb_build_object('status', 'ok', 'cardId', k.id);
end;
$$;

-- Can the owner still undo this redeem? Only the card's last one, up to 7
-- days later. Main reward: only if nothing changed the stamps since then,
-- because the card goes back to full.
create function public.redeem_can_undo(p_event_id uuid)
returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1
      from public.stamp_events ev
      join public.cards k on k.id = ev.card_id
      join public.customers cu on cu.id = k.customer_id and cu.deleted_at is null
      join public.programs p on p.id = k.program_id
      join public.shops s on s.id = ev.shop_id
     where ev.id = p_event_id and ev.event_type = 'redeem' and ev.staff_id is not null
       and ev.stamps_before is not null and ev.created_at > now() - interval '7 days'
       and not exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id)
       and not exists (
         select 1 from public.stamp_events later
          where later.card_id = ev.card_id and later.created_at > ev.created_at
            and case ev.reward
                  when 'main' then later.event_type in ('stamp', 'redeem', 'adjust', 'expire')
                  when 'middle' then later.event_type in ('redeem', 'expire')
                  else later.event_type = 'redeem'
                end
            and not exists (select 1 from public.stamp_events u where u.undoes_event_id = later.id))
       -- Stamps that would be expired by now can't come back.
       and not public.stamps_expired(
         case ev.reward when 'main' then ev.last_stamp_at_before when 'middle' then k.last_stamp_at end,
         p.stamp_expiry_days, s.timezone));
$$;

--   ok | not_found | too_late
create function public.panel_undo_redeem(p_event_id uuid, p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  ev      public.stamp_events%rowtype;
  v_check record;
begin
  select * into ev from public.stamp_events where id = p_event_id and event_type = 'redeem';
  if ev.id is null or not public.is_shop_owner(ev.shop_id) then
    return jsonb_build_object('status', 'not_found');
  end if;
  select * into v_check from public.owner_code_check(ev.shop_id, p_code);
  if v_check.problem is not null then return v_check.problem; end if;

  perform 1 from public.cards where id = ev.card_id for update;
  if not public.redeem_can_undo(ev.id) then return jsonb_build_object('status', 'too_late'); end if;

  insert into public.stamp_events (shop_id, card_id, staff_id, event_type, undoes_event_id, created_at)
  values (ev.shop_id, ev.card_id, v_check.owner_id, 'undo', ev.id, clock_timestamp());
  if ev.reward = 'main' then
    update public.cards
       set stamps = ev.stamps_before, middle_reward_redeemed = coalesce(ev.middle_redeemed_before, false),
           last_stamp_at = ev.last_stamp_at_before
     where id = ev.card_id;
  elsif ev.reward = 'middle' then
    update public.cards set middle_reward_redeemed = false where id = ev.card_id;
  end if; -- the birthday gift doesn't change the card
  return jsonb_build_object('status', 'ok', 'cardId', ev.card_id);
end;
$$;

-- ---------------------------------------------------------------------
-- 5. "MI LOCAL"
-- ---------------------------------------------------------------------

-- Employees and phones. It runs with full permissions (PINs and phones
-- are closed to everyone), so it first checks the owner. Never returns a
-- PIN, a code or a phone's key. Null = not the owner.
create function public.panel_local(p_shop_id uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'hasCode', exists (
      select 1 from public.owner_codes c join public.staff o on o.id = c.staff_id
       where o.shop_id = s.id and o.user_id = (select auth.uid()) and o.active),
    'staff', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', st.id, 'name', st.name, 'active', st.active,
               'hasPin', exists (select 1 from public.staff_pins sp where sp.staff_id = st.id),
               'shiftSince', case when st.active then (
                 select min(d.shift_started_at) from public.scanner_devices d
                  where d.staff_id = st.id and d.revoked_at is null
                    and d.shift_started_at > now() - interval '12 hours') end,
               'stamps', w.stamps, 'manual', w.manual, 'rewards', w.rewards) order by st.name)
        from public.staff st
        cross join lateral (
          select count(*) filter (where ev.event_type = 'stamp') as stamps,
                 count(*) filter (where ev.event_type = 'stamp' and ev.source = 'manual') as manual,
                 count(*) filter (where ev.event_type = 'redeem') as rewards
            from public.stamp_events ev
           where ev.shop_id = s.id and ev.staff_id = st.id
             and ev.created_at >= date_trunc('week', now() at time zone s.timezone) at time zone s.timezone
             and not exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id)
        ) w
       where st.shop_id = s.id and st.role = 'staff'), '[]'),
    'phones', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'name', d.device_name, 'location', l.name,
               'usedBy', case when d.shift_started_at > now() - interval '12 hours' and st.active then st.name end,
               'lastUsedAt', d.last_used_at, 'connectedAt', d.created_at)
               order by coalesce(d.last_used_at, d.created_at) desc)
        from public.scanner_devices d
        left join public.locations l on l.id = d.location_id
        left join public.staff st on st.id = d.staff_id
       where d.shop_id = s.id and d.revoked_at is null), '[]'))
    from public.shops s
   where s.id = p_shop_id and public.is_shop_owner(s.id);
$$;

-- Is this name free? Two employees with the same name would be mixed up
-- in the scanner. Null = yes; if not, who has it.
create function public.staff_name_taken(p_shop_id uuid, p_staff_id uuid, p_name text)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object('status', 'name_taken', 'name', st.name, 'active', st.active)
    from public.staff st
   where st.shop_id = p_shop_id and st.role = 'staff' and st.id is distinct from p_staff_id
     and public.plain_text(st.name) = public.plain_text(p_name)
   limit 1;
$$;

--   ok | not_found | name_taken (name, active)
create function public.panel_add_staff(p_shop_id uuid, p_name text, p_pin text, p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_check record;
  v_taken jsonb;
  v_id    uuid;
begin
  if not public.is_shop_owner(p_shop_id) then return jsonb_build_object('status', 'not_found'); end if;
  select * into v_check from public.owner_code_check(p_shop_id, p_code);
  if v_check.problem is not null then return v_check.problem; end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 30 then raise exception 'Datos inválidos.'; end if;

  -- One at a time, so two taps don't add the same person twice.
  perform 1 from public.shops where id = p_shop_id for update;
  v_taken := public.staff_name_taken(p_shop_id, null, p_name);
  if v_taken is not null then return v_taken; end if;
  insert into public.staff (shop_id, role, name) values (p_shop_id, 'staff', btrim(p_name)) returning id into v_id;
  perform public.set_staff_pin(p_shop_id, v_id, p_pin);
  return jsonb_build_object('status', 'ok', 'id', v_id);
end;
$$;

-- The shop of an employee, if the logged-in person owns it. Null = no.
create function public.owned_staff_shop(p_staff_id uuid)
returns uuid
language sql stable set search_path = ''
as $$
  select shop_id from public.staff where id = p_staff_id and role = 'staff' and public.is_shop_owner(shop_id);
$$;

--   ok | not_found | name_taken (name, active)
create function public.panel_rename_staff(p_staff_id uuid, p_name text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_shop_id uuid := public.owned_staff_shop(p_staff_id);
  v_taken   jsonb;
begin
  if v_shop_id is null then return jsonb_build_object('status', 'not_found'); end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 30 then raise exception 'Datos inválidos.'; end if;
  perform 1 from public.shops where id = v_shop_id for update;
  v_taken := public.staff_name_taken(v_shop_id, p_staff_id, p_name);
  if v_taken is not null then return v_taken; end if;
  update public.staff set name = btrim(p_name) where id = p_staff_id;
  return jsonb_build_object('status', 'ok');
end;
$$;

--   ok | not_found
create function public.panel_set_pin(p_staff_id uuid, p_pin text, p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_shop_id uuid := public.owned_staff_shop(p_staff_id);
  v_check   record;
begin
  if v_shop_id is null then return jsonb_build_object('status', 'not_found'); end if;
  select * into v_check from public.owner_code_check(v_shop_id, p_code);
  if v_check.problem is not null then return v_check.problem; end if;
  perform public.set_staff_pin(v_shop_id, p_staff_id, p_pin);
  return jsonb_build_object('status', 'ok');
end;
$$;

-- Turns an employee off (their shift ends now). False = not found.
create function public.panel_staff_off(p_staff_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if public.owned_staff_shop(p_staff_id) is null then return false; end if;
  update public.staff set active = false where id = p_staff_id;
  update public.scanner_devices set staff_id = null, shift_started_at = null where staff_id = p_staff_id;
  return true;
end;
$$;

-- Turns them on again, with the PIN they had. It opens the scanner to
-- someone, like adding an employee, so it asks for the code too.
--   ok | not_found
create function public.panel_staff_on(p_staff_id uuid, p_code text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_shop_id uuid := public.owned_staff_shop(p_staff_id);
  v_check   record;
begin
  if v_shop_id is null then return jsonb_build_object('status', 'not_found'); end if;
  select * into v_check from public.owner_code_check(v_shop_id, p_code);
  if v_check.problem is not null then return v_check.problem; end if;
  update public.staff set active = true where id = p_staff_id;
  return jsonb_build_object('status', 'ok');
end;
$$;

-- Disconnects a phone: its scanner stops working now. False = not found.
create function public.panel_disconnect_phone(p_phone_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.scanner_devices set revoked_at = now()
   where id = p_phone_id and revoked_at is null and public.is_shop_owner(shop_id);
  return found;
end;
$$;

-- p_mode: 'product' (with its name), 'surprise' or 'none'.
create function public.panel_set_birthday(p_shop_id uuid, p_mode text, p_product text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_shop_owner(p_shop_id) then return false; end if;
  if p_mode is null or p_mode not in ('product', 'surprise', 'none')
     or (p_mode = 'product' and (p_product is null or length(btrim(p_product)) not between 1 and 30)) then
    raise exception 'Datos inválidos.';
  end if;
  update public.programs
     set birthday_surprise = p_mode = 'surprise',
         birthday_reward_name = case when p_mode = 'product' then btrim(p_product) end
   where shop_id = p_shop_id and active;
  return true;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. HISTORY AND HOME
-- ---------------------------------------------------------------------

-- New: the adjustments ('adjust'), if a redeem can still be undone, and
-- "Vos" for what the logged-in owner did.
create or replace function public.panel_events(
  p_shop_id uuid, p_customer_id uuid, p_kind text, p_staff_id uuid, p_limit int)
returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('canUndo',
           x.type = 'redeem' and public.redeem_can_undo(x.id)) order by x.at desc), '[]')
    from (
      select ev.id, ev.created_at as at, ev.event_type as type, ev.source,
             ev.stamps_before as "stampsBefore", ev.stamps_after as "stampsAfter", ev.reason, ev.reward as "rewardKind",
             case ev.reward
               when 'middle' then p.middle_reward_name
               when 'main' then p.reward_name
               when 'birthday' then 'Regalo de cumpleaños'
             end as reward,
             case when cu.deleted_at is null then cu.id end as "customerId",
             cu.name as customer,
             case when st.user_id = (select auth.uid()) then 'Vos' else st.name end as staff,
             u.created_at as "undoneAt",
             -- Only when an owner undid it, from the panel.
             case when us.user_id = (select auth.uid()) then 'Vos' when us.role = 'owner' then us.name end as "undoneBy"
        from public.stamp_events ev
        join public.cards k on k.id = ev.card_id
        join public.customers cu on cu.id = k.customer_id
        join public.programs p on p.id = k.program_id
        left join public.staff st on st.id = ev.staff_id
        left join public.stamp_events u on u.undoes_event_id = ev.id
        left join public.staff us on us.id = u.staff_id
       where ev.shop_id = p_shop_id
         and ev.event_type <> 'undo'
         and (p_customer_id is null or cu.id = p_customer_id)
         and (p_staff_id is null or ev.staff_id = p_staff_id)
         and case p_kind
               when 'manual' then ev.event_type = 'stamp' and ev.source = 'manual' and u.id is null
               when 'reward' then ev.event_type = 'redeem'
               when 'adjust' then ev.event_type = 'adjust'
               else true
             end
       order by ev.created_at desc
       limit least(p_limit, 1001)
    ) x;
$$;

-- New: how many adjustments this week.
create or replace function public.panel_home(p_shop_id uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  with t as (
    select w.monday at time zone s.timezone as week_start,
           (w.monday - interval '7 days') at time zone s.timezone as last_week_start,
           (now() at time zone s.timezone - interval '7 days') at time zone s.timezone as last_week_now
      from public.shops s
      cross join lateral (select date_trunc('week', now() at time zone s.timezone) as monday) w
     where s.id = p_shop_id
  ),
  given as (
    select ev.event_type, ev.source, ev.staff_id, ev.created_at >= t.week_start as this_week,
           case ev.reward
             when 'middle' then p.middle_reward_name
             when 'main' then p.reward_name
             else 'Regalo de cumpleaños'
           end as reward
      from t
      join public.stamp_events ev on ev.shop_id = p_shop_id and ev.created_at >= t.last_week_start
      join public.cards k on k.id = ev.card_id
      join public.programs p on p.id = k.program_id
     where ev.event_type in ('stamp', 'redeem') and ev.staff_id is not null
       and (ev.created_at >= t.week_start or ev.created_at < t.last_week_now)
       and not exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id)
  )
  select jsonb_build_object(
    'weekStart', t.week_start,
    'stamps', (select count(*) from given where event_type = 'stamp' and this_week),
    'stampsLastWeek', (select count(*) from given where event_type = 'stamp' and not this_week),
    'rewards', coalesce((
      select jsonb_agg(jsonb_build_object('name', r.reward, 'count', r.n) order by r.n desc, r.reward)
        from (select reward, count(*) as n from given where event_type = 'redeem' and this_week group by reward) r), '[]'),
    -- Everyone who ever added a manual stamp, with how many this week.
    'manual', coalesce((
      select jsonb_agg(jsonb_build_object('staffId', m.id, 'name', m.name, 'count', m.n) order by m.n desc, m.name)
        from (
          select st.id, st.name,
                 (select count(*) from given g
                   where g.staff_id = st.id and g.event_type = 'stamp' and g.source = 'manual' and g.this_week) as n
            from public.staff st
           where st.shop_id = p_shop_id
             and exists (select 1 from public.stamp_events ev
                          where ev.shop_id = p_shop_id and ev.staff_id = st.id
                            and ev.event_type = 'stamp' and ev.source = 'manual')
        ) m), '[]'),
    -- The owner's adjustments: apart, they are not stamps of the week.
    'adjusted', (select count(*) from public.stamp_events ev
                  where ev.shop_id = p_shop_id and ev.event_type = 'adjust' and ev.created_at >= t.week_start),
    'customers', (select count(*) from public.customers where shop_id = p_shop_id and deleted_at is null),
    'newCustomers', (select count(*) from public.customers
                      where shop_id = p_shop_id and deleted_at is null and created_at >= t.week_start),
    -- Nobody ever signed up: the home shows how to start.
    'firstDay', not exists (select 1 from public.customers where shop_id = p_shop_id)
  )
  from t;
$$;

-- ---------------------------------------------------------------------
-- 7. PERMISSIONS
-- ---------------------------------------------------------------------
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('birthday_gift', 'scanner_seen', 'set_owner_code', 'owner_code_check', 'redeem_can_undo',
         'panel_adjust_stamps', 'panel_undo_redeem', 'panel_local', 'staff_name_taken', 'panel_add_staff',
         'owned_staff_shop', 'panel_rename_staff', 'panel_set_pin', 'panel_staff_off', 'panel_staff_on',
         'panel_disconnect_phone', 'panel_set_birthday')
  loop
    -- Closed for everyone first...
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
-- ...and then only what the panel calls, for logged-in people. Each one
-- checks by itself that they own the shop.
grant execute on function
  public.redeem_can_undo(uuid), public.panel_local(uuid),
  public.panel_adjust_stamps(uuid, int, int, text, text), public.panel_undo_redeem(uuid, text),
  public.panel_add_staff(uuid, text, text, text), public.panel_rename_staff(uuid, text),
  public.panel_set_pin(uuid, text, text), public.panel_staff_off(uuid), public.panel_staff_on(uuid, text),
  public.panel_disconnect_phone(uuid), public.panel_set_birthday(uuid, text, text)
  to authenticated;

commit;
