-- =====================================================================
-- Sellito: 2 test employees for "Café Demo", to try the scanner.
-- Run after supabase/migrations/20261229000001_scanner.sql.
-- You can run it again: it doesn't repeat them, it only resets their PIN.
-- These PINs are only for the demo. In a real shop the owner will create
-- the employees and their PINs from the panel (step 6).
--   Sofi → 1234      Nico → 5678
-- =====================================================================
do $$
declare
  v_shop_id  uuid;
  v_staff_id uuid;
  e          record;
begin
  select id into v_shop_id from public.shops where slug = 'cafe-demo';
  if v_shop_id is null then
    raise exception 'No existe el comercio cafe-demo.';
  end if;

  for e in select * from (values ('Sofi', '1234'), ('Nico', '5678')) as t(name, pin) loop
    select id into v_staff_id from public.staff
     where shop_id = v_shop_id and name = e.name and role = 'staff';
    if v_staff_id is null then
      insert into public.staff (shop_id, role, name) values (v_shop_id, 'staff', e.name)
      returning id into v_staff_id;
    end if;
    perform public.set_staff_pin(v_shop_id, v_staff_id, e.pin);
  end loop;
end $$;
