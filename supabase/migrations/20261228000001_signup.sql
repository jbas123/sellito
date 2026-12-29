-- =====================================================================
-- Sellito: step 4, the shop's signup page (/c/<slug>).
-- 1. Privacy acceptance is saved apart from marketing consent.
-- 2. A table of signup attempts, for the attempt limit.
-- 3. One function that does the whole signup in a single transaction,
--    so a customer is never left half-created (e.g. without a card).
-- =====================================================================

-- 1. Two different consents:
--    privacy_accepted_at = accepted the privacy policy (required to sign up)
--    consent_at          = accepted news and promos (optional, marketing_consent)
alter table public.customers add column privacy_accepted_at timestamptz;
comment on column public.customers.consent_at is
  'When the customer accepted news and promos (marketing_consent). Null if they did not.';
comment on column public.customers.privacy_accepted_at is
  'When the customer accepted the privacy policy on the signup page.';

-- 2. Signup attempts. Phone and IP are NOT saved as they are: the server
--    saves a keyed fingerprint (HMAC), enough to count attempts but not
--    to read the number back. Rows older than 1 day are deleted.
create table public.signup_attempts (
  id         bigint generated always as identity primary key,
  shop_id    uuid not null references public.shops(id) on delete cascade,
  phone_key  text not null,
  ip_key     text not null,
  outcome    text not null check (outcome in ('created', 'existing', 'mismatch')),
  created_at timestamptz not null default now()
);
create index signup_attempts_phone on public.signup_attempts (shop_id, phone_key, created_at);
create index signup_attempts_ip on public.signup_attempts (ip_key, created_at);

-- Row Level Security on, with NO policies: nobody can read or write it
-- with the public key. Only the server (secret key) uses it.
alter table public.signup_attempts enable row level security;

-- 3. The signup itself. The server calls it after checking the form.
--    It returns what happened:
--      created   → new customer and card (with the welcome stamp, if the shop has it)
--      existing  → that WhatsApp is already here and the birth date matches
--      mismatch  → that WhatsApp is already here but the birth date does not match
--      blocked   → too many attempts: wait 15 minutes
--      not_found → no such shop, or it has no active program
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

  -- It matches: their card for the active program (a new one if the shop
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

-- Only the server may call it: not the public key, not logged-in staff.
revoke execute on function public.signup_customer(text, text, text, date, text, boolean, jsonb, text, text)
  from public, anon, authenticated;
grant execute on function public.signup_customer(text, text, text, date, text, boolean, jsonb, text, text)
  to service_role;
