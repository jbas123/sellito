-- =====================================================================
-- Sellito: step 6a, the owner's panel (/panel).
-- Run ONCE in Supabase → SQL Editor. All-or-nothing: if any line fails,
-- nothing changes. No customer, card or stamp is lost.
--
-- 1. "Borrar cliente": the personal data goes, the history stays.
-- 2. Customers can only be changed through the functions below.
-- 3. What the panel reads: home, customers, history.
-- 4. What the panel changes: details, promos off, delete.
-- 5. Small changes to the signup and the scanner.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. DELETED CUSTOMERS
-- The row stays, empty, so their stamps and rewards still count and the
-- manual ones can still be reviewed. Nothing left says who it was.
-- ---------------------------------------------------------------------
alter table public.customers
  add column deleted_at timestamptz,
  alter column phone drop not null,
  add constraint customers_phone_unless_deleted
    check (phone is not null or deleted_at is not null),
  -- The database itself refuses a "deleted" customer that keeps any data.
  add constraint customers_deleted_is_anonymous
    check (deleted_at is null or (
      name = 'Cliente borrado' and phone is null and email is null and birth_date is null
      and extra = '{}' and not marketing_consent and consent_at is null));

-- Deleting a customer gives the card a new id (the old one is in the QR
-- on their phone). The history follows the card by itself.
alter table public.stamp_events
  drop constraint stamp_events_card_id_shop_id_fkey,
  add constraint stamp_events_card_id_shop_id_fkey
    foreign key (card_id, shop_id) references public.cards (id, shop_id)
    on update cascade on delete cascade;

-- ---------------------------------------------------------------------
-- 2. CUSTOMERS: read directly, change only through functions
-- So the rules (promos can only be turned off, deleting keeps the
-- history) can't be skipped, not even with the owner's own session.
-- ---------------------------------------------------------------------
drop policy "members update customers" on public.customers;
drop policy "owners delete customers" on public.customers;
revoke insert, update, delete on public.customers from authenticated;

-- ---------------------------------------------------------------------
-- 3. READING
-- These run with the logged-in person's own permissions, so Row Level
-- Security applies: asking for another shop's id returns nothing.
-- ---------------------------------------------------------------------

-- The history, newest first. Undone things show once, with the time they
-- were undone. Used by the home ("Lo último"), the history and the
-- customer's page.
--   p_kind: 'all', 'manual' (stamps without scanning, not undone), 'reward'
create function public.panel_events(
  p_shop_id uuid, p_customer_id uuid, p_kind text, p_staff_id uuid, p_limit int)
returns jsonb
language sql stable set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]')
    from (
      select ev.id, ev.created_at as at, ev.event_type as type, ev.source,
             ev.stamps_before as "stampsBefore",
             case ev.reward
               when 'middle' then p.middle_reward_name
               when 'main' then p.reward_name
               when 'birthday' then 'Regalo de cumpleaños'
             end as reward,
             case when cu.deleted_at is null then cu.id end as "customerId",
             cu.name as customer,
             st.name as staff,
             u.created_at as "undoneAt"
        from public.stamp_events ev
        join public.cards k on k.id = ev.card_id
        join public.customers cu on cu.id = k.customer_id
        join public.programs p on p.id = k.program_id
        left join public.staff st on st.id = ev.staff_id
        left join public.stamp_events u on u.undoes_event_id = ev.id
       where ev.shop_id = p_shop_id
         and ev.event_type <> 'undo'
         and (p_customer_id is null or cu.id = p_customer_id)
         and (p_staff_id is null or ev.staff_id = p_staff_id)
         and case p_kind
               when 'manual' then ev.event_type = 'stamp' and ev.source = 'manual' and u.id is null
               when 'reward' then ev.event_type = 'redeem'
               else true
             end
       order by ev.created_at desc
       limit least(p_limit, 1001)
    ) x;
$$;

-- The numbers of the home. The week goes from Monday to Sunday.
-- Stamps and rewards: what the staff gave, without the undone ones (and
-- without welcome stamps, which nobody gives).
create function public.panel_home(p_shop_id uuid)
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
    'customers', (select count(*) from public.customers where shop_id = p_shop_id and deleted_at is null),
    'newCustomers', (select count(*) from public.customers
                      where shop_id = p_shop_id and deleted_at is null and created_at >= t.week_start),
    -- Nobody ever signed up: the home shows how to start.
    'firstDay', not exists (select 1 from public.customers where shop_id = p_shop_id)
  )
  from t;
$$;

-- One customer, as the panel shows them. Also used for each row of the list.
create function public.panel_customer(p_customer_id uuid)
returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', cu.id, 'name', cu.name, 'phone', cu.phone, 'email', cu.email,
    'birthDate', cu.birth_date, 'extra', cu.extra, 'createdAt', cu.created_at,
    'marketing', cu.marketing_consent, 'consentAt', cu.consent_at,
    'stamps', case when e.expired then 0 else coalesce(k.stamps, 0) end,
    'middleRedeemed', case when e.expired then false else coalesce(k.middle_reward_redeemed, false) end,
    -- The last day the stamps are good. Null = nothing to expire.
    'expiresAt', case when k.stamps > 0 and not e.expired
                      then k.last_stamp_at + make_interval(days => p.stamp_expiry_days) end,
    'lastVisit', v.at
  )
    from public.customers cu
    join public.shops s on s.id = cu.shop_id
    left join public.programs p on p.shop_id = cu.shop_id and p.active
    left join public.cards k on k.customer_id = cu.id and k.program_id = p.id
    cross join lateral (
      select public.stamps_expired(k.last_stamp_at, p.stamp_expiry_days, s.timezone) as expired
    ) e
    left join lateral (
      select max(ev.created_at) as at
        from public.cards ck
        join public.stamp_events ev on ev.card_id = ck.id
       where ck.customer_id = cu.id and ev.staff_id is not null and ev.event_type in ('stamp', 'redeem')
         and not exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id)
    ) v on true
   where cu.id = p_customer_id and cu.deleted_at is null;
$$;

-- The customer list: the last ones who came go first. With a search, by
-- name, by 3 or more numbers of the WhatsApp, or by email.
create function public.panel_customers(p_shop_id uuid, p_query text, p_limit int)
returns jsonb
language sql stable set search_path = ''
as $$
  with q as (
    select public.plain_text(coalesce(p_query, '')) as text,
           case when p_query ~ '[[:alpha:]@]' then ''
                else ltrim(regexp_replace(coalesce(p_query, ''), '\D', '', 'g')) end as digits
  ),
  found as (
    select cu.id, greatest(cu.created_at, v.at) as last_seen
      from q
      join public.customers cu on cu.shop_id = p_shop_id and cu.deleted_at is null
      left join lateral (
        select max(ev.created_at) as at
          from public.cards ck
          join public.stamp_events ev on ev.card_id = ck.id
         where ck.customer_id = cu.id and ev.staff_id is not null and ev.event_type in ('stamp', 'redeem')
           and not exists (select 1 from public.stamp_events u where u.undoes_event_id = ev.id)
      ) v on true
     where q.text = ''
        or position(q.text in public.plain_text(cu.name)) > 0
        or position(q.text in lower(cu.email)) > 0
        or (length(q.digits) >= 3 and position(q.digits in cu.phone) > 0)
        -- "011 5555 0142": the 0 is not saved.
        or (length(q.digits) > 10 and q.digits like '0%' and position(substr(q.digits, 2) in cu.phone) > 0)
  ),
  page as (select * from found order by last_seen desc, id limit least(p_limit, 500))
  select jsonb_build_object(
    'total', (select count(*) from found),
    'people', coalesce((select jsonb_agg(public.panel_customer(page.id) order by page.last_seen desc, page.id) from page), '[]'));
$$;

-- ---------------------------------------------------------------------
-- 4. CHANGING (only the shop's owner)
-- "security definer" = they run with full permissions, so each one starts
-- by checking that the logged-in person owns that customer's shop.
-- ---------------------------------------------------------------------

-- Corrects a customer's details.
--   ok | not_found | phone_taken (with who has that WhatsApp)
create function public.panel_update_customer(
  p_customer_id uuid, p_name text, p_phone text, p_birth_date date, p_email text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  cu    public.customers%rowtype;
  other record;
begin
  select * into cu from public.customers where id = p_customer_id and deleted_at is null for update;
  if cu.id is null or not public.is_shop_owner(cu.shop_id) then
    return jsonb_build_object('status', 'not_found');
  end if;
  if length(btrim(p_name)) not between 1 and 60 or p_phone !~ '^\+549[0-9]{10}$'
     or (p_birth_date is null and cu.birth_date is not null) then
    raise exception 'Datos inválidos.';
  end if;

  update public.customers
     set name = btrim(p_name), phone = p_phone, birth_date = p_birth_date, email = nullif(btrim(p_email), '')
   where id = cu.id;
  return jsonb_build_object('status', 'ok');
exception when unique_violation then
  select o.name, coalesce(max(k.stamps), 0) as stamps into other
    from public.customers o left join public.cards k on k.customer_id = o.id
   where o.shop_id = cu.shop_id and o.phone = p_phone
   group by o.id;
  return jsonb_build_object('status', 'phone_taken', 'name', other.name, 'stamps', other.stamps,
    'sameName', public.plain_text(other.name) = public.plain_text(p_name));
end;
$$;

-- Turns promos OFF. There is no function to turn them on: only the
-- customer can, on the signup page.
create function public.panel_promos_off(p_customer_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_shop_id uuid;
begin
  select shop_id into v_shop_id from public.customers where id = p_customer_id and deleted_at is null;
  if v_shop_id is null or not public.is_shop_owner(v_shop_id) then return false; end if;
  update public.customers set marketing_consent = false, consent_at = null where id = p_customer_id;
  return true;
end;
$$;

-- Erases a customer's personal data and leaves the history as "Cliente
-- borrado". Returns the old card ids, so our server can turn off the
-- wallet cards. Null = not found, or not the owner.
create function public.panel_forget_customer(p_customer_id uuid)
returns uuid[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_cards   uuid[];
begin
  select shop_id into v_shop_id from public.customers
   where id = p_customer_id and deleted_at is null for update;
  if v_shop_id is null or not public.is_shop_owner(v_shop_id) then return null; end if;

  select coalesce(array_agg(id), '{}') into v_cards from public.cards where customer_id = p_customer_id;
  delete from public.wallet_devices where card_id = any (v_cards);
  update public.cards
     set id = gen_random_uuid(), stamps = 0, middle_reward_redeemed = false, last_stamp_at = null
   where customer_id = p_customer_id;
  update public.customers
     set name = 'Cliente borrado', phone = null, email = null, birth_date = null, extra = '{}',
         marketing_consent = false, consent_at = null, deleted_at = now()
   where id = p_customer_id;
  return v_cards;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. SIGNUP AND SCANNER (the same functions, with small changes)
-- ---------------------------------------------------------------------

-- New: a returning customer who ticks the promos box turns them back on.
create or replace function public.signup_customer(
  p_slug        text,
  p_name        text,
  p_phone       text,
  p_birth_date  date,
  p_email       text,
  p_marketing   boolean,
  p_extra       jsonb,
  p_phone_key   text,
  p_ip_key      text
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  c_window         constant interval := interval '15 minutes';
  c_max_mismatches constant int := 3;   -- wrong birth date, per WhatsApp
  -- Wrong birth date, per connection (IP). Only mismatches count: many
  -- customers sign up from the same café Wi-Fi or a shared mobile
  -- connection, and their real signups must never block anyone.
  c_max_per_ip     constant int := 20;
  v_shop_id    uuid;
  v_program    public.programs%rowtype;
  v_customer   public.customers%rowtype;
  v_card       public.cards%rowtype;
  v_mismatches int;
  v_ip_count   int;
begin
  select id into v_shop_id from public.shops where slug = p_slug;
  if v_shop_id is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into v_program from public.programs
   where shop_id = v_shop_id and active
   order by created_at desc limit 1;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  -- Housekeeping: forget old attempts.
  delete from public.signup_attempts where created_at < now() - interval '1 day';

  -- Attempt limit.
  select count(*) into v_ip_count from public.signup_attempts
   where ip_key = p_ip_key and outcome = 'mismatch' and created_at > now() - c_window;
  select count(*) into v_mismatches from public.signup_attempts
   where shop_id = v_shop_id and phone_key = p_phone_key
     and outcome = 'mismatch' and created_at > now() - c_window;
  if v_ip_count >= c_max_per_ip or v_mismatches >= c_max_mismatches then
    return jsonb_build_object('status', 'blocked');
  end if;

  -- New customer? ("on conflict do nothing" covers two taps at the same time.)
  insert into public.customers
    (shop_id, name, phone, email, birth_date, marketing_consent, consent_at, privacy_accepted_at, extra)
  values
    (v_shop_id, p_name, p_phone, nullif(p_email, ''), p_birth_date, p_marketing,
     case when p_marketing then now() end, now(), coalesce(p_extra, '{}'::jsonb))
  on conflict (shop_id, phone) do nothing
  returning * into v_customer;

  if found then
    insert into public.cards (shop_id, customer_id, program_id)
    values (v_shop_id, v_customer.id, v_program.id)
    returning * into v_card;

    if v_program.welcome_stamp then
      update public.cards set stamps = 1, last_stamp_at = now()
       where id = v_card.id
       returning * into v_card;
      -- staff_id null = automatic stamp.
      insert into public.stamp_events (shop_id, card_id, event_type)
      values (v_shop_id, v_card.id, 'stamp');
    end if;

    insert into public.signup_attempts (shop_id, phone_key, ip_key, outcome)
    values (v_shop_id, p_phone_key, p_ip_key, 'created');

    return jsonb_build_object(
      'status', 'created',
      'first_name', split_part(v_customer.name, ' ', 1),
      'card_id', v_card.id,
      'stamps', v_card.stamps,
      'middle_redeemed', v_card.middle_reward_redeemed,
      'last_stamp_at', v_card.last_stamp_at);
  end if;

  -- That WhatsApp already has a customer here: the birth date must match.
  select * into v_customer from public.customers
   where shop_id = v_shop_id and phone = p_phone;

  if v_customer.birth_date is distinct from p_birth_date then
    insert into public.signup_attempts (shop_id, phone_key, ip_key, outcome)
    values (v_shop_id, p_phone_key, p_ip_key, 'mismatch');
    return jsonb_build_object(
      'status', 'mismatch',
      'attempts_left', greatest(c_max_mismatches - v_mismatches - 1, 0));
  end if;

  -- It matches. If they tick the promos box again, promos go back on (the
  -- owner can only turn them off). Not ticked = nothing changes.
  if p_marketing and not v_customer.marketing_consent then
    update public.customers set marketing_consent = true, consent_at = now() where id = v_customer.id;
  end if;

  -- Their card for the active program (a new one if the shop
  -- changed program since they signed up).
  select * into v_card from public.cards
   where customer_id = v_customer.id and program_id = v_program.id;
  if not found then
    insert into public.cards (shop_id, customer_id, program_id)
    values (v_shop_id, v_customer.id, v_program.id)
    returning * into v_card;
  end if;

  insert into public.signup_attempts (shop_id, phone_key, ip_key, outcome)
  values (v_shop_id, p_phone_key, p_ip_key, 'existing');

  return jsonb_build_object(
    'status', 'existing',
    'first_name', split_part(v_customer.name, ' ', 1),
    'card_id', v_card.id,
    'stamps', v_card.stamps,
    'middle_redeemed', v_card.middle_reward_redeemed,
    'last_stamp_at', v_card.last_stamp_at);
end;
$$;

-- New: deleted customers are never found.
create or replace function public.scanner_find_card(p_shop_id uuid, p_card_id uuid, p_customer_id uuid)
returns public.cards
language sql set search_path = ''
as $$
  select k.* from public.cards k
    join public.programs p on p.id = k.program_id
    join public.customers cu on cu.id = k.customer_id and cu.deleted_at is null
   where k.shop_id = p_shop_id
     and case when p_card_id is not null then k.id = p_card_id
              else k.customer_id = p_customer_id and p.active end
     for update of k;
$$;

create or replace function public.scanner_search(p_token_hash text, p_query text)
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
         where cu.shop_id = v.shop_id and cu.deleted_at is null
           and (position(v_text in public.plain_text(cu.name)) > 0
             or (length(v_digits) = 4 and right(cu.phone, 4) = v_digits)
             or (length(v_digits) > 4 and position(v_digits in cu.phone) > 0)
             or (position('@' in v_text) > 0 and position(v_text in lower(cu.email)) > 0))
         order by starts desc, cu.name
         limit 20
      ) x), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------
-- 6. PERMISSIONS
-- The panel's functions: only for logged-in people (never the public
-- key). These two helpers only work on what they are given: no data.
-- ---------------------------------------------------------------------
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.proname like 'panel\_%'
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
grant execute on function public.plain_text(text), public.stamps_expired(timestamptz, int, text) to authenticated;

commit;
