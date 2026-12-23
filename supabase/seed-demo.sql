-- =====================================================================
-- Sellito: demo shop "Café Demo"
-- Only for a NEW, empty project, after running every file in supabase/migrations/.
-- BEFORE running:
--   1. Create the owner login in Supabase → Authentication → Users → Add user.
--   2. In the SQL Editor, change the email on the line marked  <-- CHANGE THIS
--      (only in the SQL Editor; don't save your real email in this file).
-- =====================================================================
do $$
declare
  v_owner_email text := 'TU_EMAIL@ejemplo.com';  -- <-- CHANGE THIS
  v_user_id     uuid;
  v_shop_id     uuid;
begin
  select id into v_user_id from auth.users where email = v_owner_email;
  if v_user_id is null then
    raise exception 'No hay ningún usuario con el email %. Crealo primero en Authentication → Users.', v_owner_email;
  end if;

  insert into public.shops (name, slug, brand_color, stamp_color, card_symbol)
  values ('Café Demo', 'cafe-demo', '#3B2416', '#D9A066', 'cup')
  returning id into v_shop_id;

  insert into public.locations (shop_id, name, address, latitude, longitude)
  values (v_shop_id, 'Sucursal Palermo', 'Av. Santa Fe 1234, CABA', -34.5886, -58.4303);

  insert into public.staff (shop_id, user_id, role, name)
  values (v_shop_id, v_user_id, 'owner', 'Dueño Demo');

  -- 10 stamps = free coffee; at 5, a free medialuna.
  insert into public.programs (
    shop_id, name, stamps_required, reward_name,
    middle_reward_at, middle_reward_name,
    welcome_stamp, stamp_expiry_days, birthday_reward_name, max_stamps_per_day
  ) values (
    v_shop_id, 'Tarjeta de café', 10, 'Café gratis',
    5, 'Medialuna gratis',
    true, 90, 'Café con medialuna de cumpleaños', 1
  );

  insert into public.form_fields (shop_id, field_key, label, field_type, required, position) values
    (v_shop_id, 'name',              'Tu nombre',                          'text',     true,  1),
    (v_shop_id, 'phone',             'Tu WhatsApp',                        'phone',    true,  2),
    (v_shop_id, 'birth_date',        'Tu fecha de nacimiento',             'date',     true,  3),
    (v_shop_id, 'email',             'Tu email (opcional)',                'email',    false, 4),
    (v_shop_id, 'marketing_consent', 'Quiero recibir novedades y promos',  'checkbox', false, 5);

  raise notice 'Listo: Café Demo creado (shop id %).', v_shop_id;
end $$;
