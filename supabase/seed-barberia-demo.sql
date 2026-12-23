-- =====================================================================
-- Sellito: second demo shop "Barbería Demo" (to test 8-stamp cards
-- and that two shops can't see each other's data).
-- BEFORE running:
--   1. Create its owner login in Supabase → Authentication → Users → Add user
--      (a DIFFERENT user from Café Demo's owner).
--   2. In the SQL Editor, change the email on the line marked  <-- CHANGE THIS
--      (only in the SQL Editor; don't save the real email in this file).
-- =====================================================================
do $$
declare
  v_owner_email text := 'DUENO_BARBERIA@ejemplo.com';  -- <-- CHANGE THIS
  v_user_id     uuid;
  v_shop_id     uuid;
begin
  select id into v_user_id from auth.users where email = v_owner_email;
  if v_user_id is null then
    raise exception 'No hay ningún usuario con el email %. Crealo primero en Authentication → Users.', v_owner_email;
  end if;

  insert into public.shops (name, slug, brand_color, stamp_color, card_symbol)
  values ('Barbería Demo', 'barberia-demo', '#123B3A', '#E8C07D', 'scissors')
  returning id into v_shop_id;

  -- Approximate point on Av. Corrientes at Medrano (Almagro, CABA).
  insert into public.locations (shop_id, name, address, latitude, longitude)
  values (v_shop_id, 'Sucursal Almagro', 'Av. Corrientes 3800, CABA', -34.6037, -58.4206);

  insert into public.staff (shop_id, user_id, role, name)
  values (v_shop_id, v_user_id, 'owner', 'Dueño Barbería Demo');

  -- 8 stamps = free haircut; at 4, a free wash.
  insert into public.programs (
    shop_id, name, stamps_required, reward_name,
    middle_reward_at, middle_reward_name, max_stamps_per_day
  ) values (
    v_shop_id, 'Tarjeta de cortes', 8, 'Corte gratis',
    4, 'Lavado gratis', 1
  );

  insert into public.form_fields (shop_id, field_key, label, field_type, required, position) values
    (v_shop_id, 'name',              'Tu nombre',                          'text',     true,  1),
    (v_shop_id, 'phone',             'Tu WhatsApp',                        'phone',    true,  2),
    (v_shop_id, 'birth_date',        'Tu fecha de nacimiento',             'date',     true,  3),
    (v_shop_id, 'email',             'Tu email (opcional)',                'email',    false, 4),
    (v_shop_id, 'marketing_consent', 'Quiero recibir novedades y promos',  'checkbox', false, 5);

  raise notice 'Listo: Barbería Demo creada (shop id %).', v_shop_id;
end $$;
