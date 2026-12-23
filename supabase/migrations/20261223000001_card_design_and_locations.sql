-- =====================================================================
-- Sellito: card design per shop + coordinates per location
-- Run ONCE in Supabase → SQL Editor, after the initial schema.
-- All-or-nothing: if any line fails, nothing changes.
-- No new security rules needed: the existing RLS policies already
-- cover these columns (owners edit their shop and locations).
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. CARD DESIGN (table shops)
-- brand_color (already exists) = card background.
-- ---------------------------------------------------------------------
alter table public.shops
  -- Symbol at the top of the card and inside each earned stamp.
  -- Only the symbols we have drawn; we add more with a new migration.
  add column card_symbol text not null default 'cup'
    check (card_symbol in ('cup', 'scissors')),
  -- Color of the earned stamps.
  add column stamp_color text not null default '#D9A066'
    check (stamp_color ~ '^#[0-9A-Fa-f]{6}$'),
  -- Optional photo behind the stamps (null = plain color).
  add column card_photo_url text;

-- Make sure the background color is also a valid color code.
alter table public.shops
  add constraint shops_brand_color_hex check (brand_color ~ '^#[0-9A-Fa-f]{6}$');

-- ---------------------------------------------------------------------
-- 2. REWARD NAMES: max 20 characters so they never break the card.
-- (The name is shown as a label on the card: "Medialuna gratis".)
-- ---------------------------------------------------------------------
alter table public.programs
  add constraint programs_reward_name_length
    check (char_length(reward_name) between 1 and 20),
  add constraint programs_middle_reward_name_length
    check (middle_reward_name is null or char_length(middle_reward_name) between 1 and 20);

-- ---------------------------------------------------------------------
-- 3. COORDINATES PER LOCATION (table locations)
-- Used by Google Wallet (merchantLocations) and Apple Wallet (locations)
-- to show the card when the customer is near the shop.
-- Both empty, or both filled.
-- ---------------------------------------------------------------------
alter table public.locations
  add column latitude  double precision check (latitude  between -90  and 90),
  add column longitude double precision check (longitude between -180 and 180),
  add constraint locations_lat_lng_together
    check ((latitude is null) = (longitude is null));

-- ---------------------------------------------------------------------
-- 4. CAFÉ DEMO: the design we agreed on + coordinates in Palermo
-- (approximate point near Plaza Serrano; change it for the real address).
-- ---------------------------------------------------------------------
update public.shops
set brand_color = '#3B2416',
    stamp_color = '#D9A066',
    card_symbol = 'cup'
where slug = 'cafe-demo';

update public.locations l
set latitude  = -34.5886,
    longitude = -58.4303
from public.shops s
where l.shop_id = s.id
  and s.slug = 'cafe-demo'
  and l.name = 'Sucursal Palermo';

commit;
