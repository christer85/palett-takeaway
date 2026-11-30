-- Palett Backoffice · testdata for Palett Takeaway
-- Kan kjøres på nytt: sletter stedet «palett» først. Datoer regnes relativt til dagens dato (Europe/Oslo).
-- Gir telefonnummeret 47 999 99 999 «Full tilgang».

do $seed$
declare
  v_org uuid;
  v_loc uuid;
  v_today date := (now() at time zone 'Europe/Oslo')::date;
  v_monday date := date_trunc('week', (now() at time zone 'Europe/Oslo'))::date;
  v_now timestamptz := now();
  g_food uuid; g_drink uuid;
  c_wrap uuid; c_poke uuid; c_salad uuid; c_comfort uuid; c_side uuid; c_drink uuid; c_dessert uuid;
  og_protein uuid; og_base uuid; og_sauce uuid; og_size uuid;
  r_kokk uuid; r_kasse uuid; r_sjafor uuid; r_leder uuid;
  emp uuid[];
  emp_role uuid[];
  d date; i int; j int; n int;
  v_emp uuid; v_shift uuid; v_punch uuid;
  s_start timestamptz; s_end timestamptz;
  prod record;
  v_prod record;
  v_order uuid; v_channel public.sales_channel; v_type public.delivery_type; v_status public.order_status;
  v_created timestamptz; v_cust record; v_total int; v_vat int; v_tip int; v_qty int; v_line int;
  v_rate int; v_day_offset int; v_minute int; v_r float;
  order_days int[]; order_minutes int[];
begin
  perform setseed(0.48);

  delete from public.locations where slug = 'palett';
  delete from public.organizations where name = 'Palett Takeaway AS';

  -- Speil eksisterende innlogginger til public.users (for brukere opprettet før triggeren fantes)
  insert into public.users (id, phone)
  select id, phone from auth.users
  on conflict (id) do update set phone = excluded.phone;

  insert into public.organizations (name, org_number) values ('Palett Takeaway AS', null) returning id into v_org;

  insert into public.locations (organization_id, name, slug, short_name, street, postal_code, city, phone, email, web_url)
  values (v_org, 'Palett Takeaway', 'palett', 'P', 'Bogstadveien 12', '0355', 'Oslo', '+47 22 00 00 00', 'hei@palett.no', 'https://palett.no')
  returning id into v_loc;

  -- Tilgang (kobles til innlogget bruker via telefon; triggeren gjør det for nye brukere)
  insert into public.user_access (location_id, phone, role, user_id)
  select v_loc, '4799999999', 'full', u.id
    from (select 1) x left join auth.users u on u.phone = '4799999999';

  -- Åpningstider: man–fre 10–22, lør 11–22, søn 12–21
  insert into public.opening_hours (location_id, weekday, is_closed, opens_at, closes_at)
  select v_loc, wd, false,
         case when wd <= 5 then '10:00' when wd = 6 then '11:00' else '12:00' end::time,
         case when wd = 7 then '21:00' else '22:00' end::time
    from generate_series(1, 7) wd;

  insert into public.settings (location_id, company_name, pay_in_store, pay_online, pay_invoice,
                               tip_distribution, labor_pct_target_bp, weekly_labor_budget_ore)
  values (v_loc, 'Palett Takeaway AS', true, false, true, 'hours', 2800, 4500000);

  -- Kanaler, kasse, bonus, rabatter -------------------------------------------
  insert into public.channels (location_id, kind, status, guest_message) values
    (v_loc, 'web', 'unpublished', 'Velkommen til Palett! Hent bestillingen din i disken.'),
    (v_loc, 'wolt', 'not_connected', null),
    (v_loc, 'foodora', 'not_connected', null);

  insert into public.tills (location_id, name, status) values (v_loc, 'Kasse 1', 'not_connected');

  insert into public.rewards_programs (location_id, is_active, earn_rate_bp, min_redeem_ore, max_redeem_pct_bp, expires_after_days)
  values (v_loc, false, 500, 5000, 5000, 365);

  insert into public.discounts (location_id, name, kind, value, code, valid_from, valid_to, is_active, usage_count) values
    (v_loc, 'Studentrabatt', 'percent', 1500, 'STUDENT', null, null, true, 42),
    (v_loc, 'Lunsjtilbud bowl', 'amount', 2000, null, v_today - 30, v_today + 60, true, 118),
    (v_loc, 'Black Week', 'percent', 2000, 'BLACK26', v_monday - 7, v_monday + 7, true, 23),
    (v_loc, 'Sommerkampanje', 'percent', 1000, 'SOMMER', '2026-06-01', '2026-08-31', false, 207);

  -- Varegrupper og kategorier -------------------------------------------------
  insert into public.goods_groups (location_id, name, vat_takeaway_bp, vat_eat_in_bp, vat_delivery_bp, sort_order)
  values (v_loc, 'Mat', 1500, 2500, 1500, 1) returning id into g_food;
  insert into public.goods_groups (location_id, name, vat_takeaway_bp, vat_eat_in_bp, vat_delivery_bp, sort_order)
  values (v_loc, 'Alkoholfri drikke', 1500, 2500, 1500, 2) returning id into g_drink;

  insert into public.categories (location_id, name, sort_order) values (v_loc, 'Wraps og Sandwiches', 1) returning id into c_wrap;
  insert into public.categories (location_id, name, sort_order) values (v_loc, 'Poké Bowls', 2) returning id into c_poke;
  insert into public.categories (location_id, name, sort_order) values (v_loc, 'Salad bowls', 3) returning id into c_salad;
  insert into public.categories (location_id, name, sort_order) values (v_loc, 'Healthy Comfort', 4) returning id into c_comfort;
  insert into public.categories (location_id, name, sort_order) values (v_loc, 'Sideretter', 5) returning id into c_side;
  insert into public.categories (location_id, name, sort_order) values (v_loc, 'Drikke', 6) returning id into c_drink;
  insert into public.categories (location_id, name, sort_order) values (v_loc, 'Dessert', 7) returning id into c_dessert;

  -- Produkter (pris i øre) ------------------------------------------------------
  insert into public.products (location_id, category_id, goods_group_id, kind, name, description, price_ore, sell_pos, sell_online, allow_delivery, sort_order, available_from, available_to, is_sold_out)
  select v_loc, cat, grp, kind::public.product_kind, name, descr, price, pos, online, deliv, sort, af::time, at::time, so
    from (values
      (c_wrap, g_food, 'heading', 'Wraps', null, 0, true, true, true, 1, null, null, false),
      (c_wrap, g_food, 'product', 'Kylling Caesar wrap', 'Grillet kylling, romaine, parmesan, krutonger og caesardressing i fullkornstortilla.', 14900, true, true, true, 2, null, null, false),
      (c_wrap, g_food, 'product', 'Falafel og hummus wrap', 'Hjemmelaget falafel, hummus, syltet rødløk, agurk og tahini.', 14900, true, true, true, 3, null, null, false),
      (c_wrap, g_food, 'product', 'Teriyaki laks wrap', 'Laks i teriyaki, edamame, rødkål, avokado og sesam.', 14900, true, true, true, 4, null, null, false),
      (c_wrap, g_food, 'product', 'Spicy tuna wrap', 'Tunfisk, sriracha-mayo, mango, vårløk og sprø løk.', 14900, true, true, true, 5, null, null, false),
      (c_wrap, g_food, 'heading', 'Sandwiches', null, 0, true, true, true, 6, null, null, false),
      (c_wrap, g_food, 'product', 'Club på surdeig', 'Kylling, bacon, tomat, salat og urtemajones på ristet surdeig.', 13900, true, true, true, 7, '10:00', '15:00', false),
      (c_wrap, g_food, 'product', 'Halloumi og pesto sandwich', 'Grillet halloumi, basilikumpesto, ruccola og soltørket tomat.', 13900, true, true, true, 8, '10:00', '15:00', false),
      (c_poke, g_food, 'product', 'Laks poké', 'Laks, sushiris, edamame, agurk, mango, avokado, ponzu og sesam.', 16900, true, true, true, 1, null, null, false),
      (c_poke, g_food, 'product', 'Tuna poké', 'Tunfisk, sushiris, wakame, reddik, vårløk og spicy mayo.', 17900, true, true, true, 2, null, null, false),
      (c_poke, g_food, 'product', 'Kylling teriyaki poké', 'Teriyakikylling, sushiris, rødkål, mais, gulrot og sesamdressing.', 16900, true, true, true, 3, null, null, false),
      (c_poke, g_food, 'product', 'Tofu sesam poké', 'Marinert tofu, brun ris, edamame, agurk, kimchi og sesam (vegansk).', 16900, true, true, true, 4, null, null, false),
      (c_poke, g_food, 'product', 'Reker og mango poké', 'Reker, sushiris, mango, avokado, chili og lime-ponzu.', 17500, true, true, true, 5, null, null, true),
      (c_salad, g_food, 'product', 'Caesar bowl', 'Kylling, romaine, parmesan, egg, krutonger og caesardressing.', 16900, true, true, true, 1, null, null, false),
      (c_salad, g_food, 'product', 'Gresk halloumi bowl', 'Halloumi, quinoa, tomat, agurk, oliven, rødløk og tzatziki.', 16900, true, true, true, 2, null, null, false),
      (c_salad, g_food, 'product', 'Søtpotet og quinoa bowl', 'Bakt søtpotet, quinoa, spinat, granateple, feta og sitronvinaigrette.', 16900, true, true, true, 3, null, null, false),
      (c_salad, g_food, 'product', 'Tuna niçoise bowl', 'Tunfisk, egg, aspargesbønner, poteter, oliven og dijondressing.', 17500, true, true, true, 4, null, null, false),
      (c_comfort, g_food, 'product', 'Kyllingcurry med brun ris', 'Mild kokoscurry med kylling, spinat og koriander.', 17900, true, true, true, 1, null, null, false),
      (c_comfort, g_food, 'product', 'Chili sin carne', 'Bønner, linser og søtpotet i røkt tomatsaus, med limekrem.', 15900, true, true, true, 2, null, null, false),
      (c_comfort, g_food, 'product', 'Kalkunkjøttboller med bulgur', 'Kjøttboller i tomatsaus, urtebulgur og yoghurt.', 17900, true, true, true, 3, null, null, false),
      (c_comfort, g_food, 'product', 'Laks med søtpotetmos', 'Ovnsbakt laks, søtpotetmos, brokkoli og sitronsmør.', 19900, true, true, true, 4, '15:00', '22:00', false),
      (c_side, g_food, 'product', 'Edamame med havsalt', null, 4900, true, true, true, 1, null, null, false),
      (c_side, g_food, 'product', 'Søtpotetfries', 'Med chipotle-mayo.', 5900, true, true, true, 2, null, null, false),
      (c_side, g_food, 'product', 'Misosuppe', null, 4500, true, true, false, 3, null, null, false),
      (c_side, g_food, 'product', 'Hummus og grønnsaker', 'Hummus med gulrot, agurk og paprika.', 5500, true, true, true, 4, null, null, false),
      (c_drink, g_drink, 'product', 'Green detox juice', 'Eple, spinat, agurk, selleri, ingefær og lime.', 5900, true, true, true, 1, null, null, false),
      (c_drink, g_drink, 'product', 'Gulrot og ingefær juice', 'Gulrot, appelsin, ingefær og gurkemeie.', 5900, true, true, true, 2, null, null, false),
      (c_drink, g_drink, 'product', 'Bær-smoothie', 'Blåbær, jordbær, banan og havremelk.', 6900, true, true, true, 3, null, null, false),
      (c_drink, g_drink, 'product', 'Kombucha ingefær', 'Lokalbrygget, 330 ml.', 6900, true, true, true, 4, null, null, false),
      (c_drink, g_drink, 'product', 'Kombucha bringebær', 'Lokalbrygget, 330 ml.', 6900, true, true, true, 5, null, null, false),
      (c_drink, g_drink, 'product', 'Farris naturell', '0,5 l.', 3500, true, true, true, 6, null, null, false),
      (c_dessert, g_food, 'product', 'Chiapudding med mango', 'Chia, kokosmelk, mango og pasjonsfrukt.', 5900, true, true, true, 1, null, null, false),
      (c_dessert, g_food, 'product', 'Raw brownie', 'Dadler, kakao og valnøtter. Glutenfri.', 4500, true, true, true, 2, null, null, false),
      (c_dessert, g_food, 'product', 'Gresk yoghurt med granola', 'Med honning og friske bær.', 5500, true, false, true, 3, null, null, false)
    ) as p(cat, grp, kind, name, descr, price, pos, online, deliv, sort, af, at, so);

  -- Tilvalg og varianter ------------------------------------------------------
  insert into public.option_groups (location_id, name, min_select, max_select, sort_order) values (v_loc, 'Velg base', 1, 1, 1) returning id into og_base;
  insert into public.option_groups (location_id, name, min_select, max_select, sort_order) values (v_loc, 'Ekstra protein', 0, 2, 2) returning id into og_protein;
  insert into public.option_groups (location_id, name, min_select, max_select, sort_order) values (v_loc, 'Ekstra saus', 0, 3, 3) returning id into og_sauce;
  insert into public.option_groups (location_id, name, min_select, max_select, sort_order) values (v_loc, 'Størrelse', 1, 1, 4) returning id into og_size;

  insert into public.product_options (location_id, option_group_id, name, price_delta_ore, is_default, sort_order) values
    (v_loc, og_base, 'Sushiris', 0, true, 1),
    (v_loc, og_base, 'Brun ris', 0, false, 2),
    (v_loc, og_base, 'Quinoa', 1000, false, 3),
    (v_loc, og_base, 'Salatmiks', 0, false, 4),
    (v_loc, og_protein, 'Kylling', 3500, false, 1),
    (v_loc, og_protein, 'Laks', 4500, false, 2),
    (v_loc, og_protein, 'Tofu', 2500, false, 3),
    (v_loc, og_protein, 'Egg', 1500, false, 4),
    (v_loc, og_sauce, 'Sriracha-mayo', 1000, false, 1),
    (v_loc, og_sauce, 'Ponzu', 1000, false, 2),
    (v_loc, og_sauce, 'Trøffelmajones', 1500, false, 3),
    (v_loc, og_size, 'Liten (330 ml)', 0, true, 1),
    (v_loc, og_size, 'Stor (500 ml)', 2000, false, 2);

  insert into public.product_option_groups (product_id, option_group_id, location_id, sort_order)
  select p.id, og_base, v_loc, 1 from public.products p where p.category_id = c_poke
  union all
  select p.id, og_protein, v_loc, 2 from public.products p where p.category_id in (c_poke, c_salad) or (p.category_id = c_wrap and p.kind = 'product')
  union all
  select p.id, og_sauce, v_loc, 3 from public.products p where p.category_id in (c_poke, c_wrap) and p.kind = 'product'
  union all
  select p.id, og_size, v_loc, 1 from public.products p where p.category_id = c_drink and p.name like any (array['%juice', '%smoothie']);

  -- Roller, medarbeidere og avtaler ------------------------------------------
  insert into public.staff_roles (location_id, name, color, sort_order) values (v_loc, 'Kokk', '#d9573b', 1) returning id into r_kokk;
  insert into public.staff_roles (location_id, name, color, sort_order) values (v_loc, 'Kasse', '#1d6b4f', 2) returning id into r_kasse;
  insert into public.staff_roles (location_id, name, color, sort_order) values (v_loc, 'Sjåfør', '#3b6fd9', 3) returning id into r_sjafor;
  insert into public.staff_roles (location_id, name, color, sort_order) values (v_loc, 'Skiftleder', '#e8a33d', 4) returning id into r_leder;

  insert into public.contract_templates (location_id, name, staff_role_id, employment_type, position_pct, hourly_wage_ore) values
    (v_loc, 'Kokk, deltid', r_kokk, 'hourly', 60, 21500),
    (v_loc, 'Kasse, tilkalling', r_kasse, 'hourly', 0, 19500),
    (v_loc, 'Sjåfør, tilkalling', r_sjafor, 'hourly', 0, 20000),
    (v_loc, 'Skiftleder, fast', r_leder, 'fixed', 100, 26000);

  emp := array[]::uuid[];
  emp_role := array[]::uuid[];
  for prod in
    select * from (values
      ('Ingrid', 'Haugen', '4791234501', r_leder, 'fixed', 100, 26000, '2024-03-01'),
      ('Jonas', 'Berg', '4791234502', r_leder, 'fixed', 80, 25500, '2024-08-15'),
      ('Amira', 'Hassan', '4791234503', r_kokk, 'hourly', 80, 22000, '2024-05-01'),
      ('Lukas', 'Nilsen', '4791234504', r_kokk, 'hourly', 60, 21500, '2025-01-10'),
      ('Sofie', 'Lie', '4791234505', r_kasse, 'hourly', 40, 19500, '2025-06-01'),
      ('Emil', 'Pedersen', '4791234506', r_kasse, 'hourly', 0, 19000, '2025-09-01'),
      ('Thea', 'Johansen', '4791234507', r_kasse, 'hourly', 0, 19000, '2026-02-01'),
      ('Mathias', 'Olsen', '4791234508', r_sjafor, 'hourly', 0, 20000, '2025-04-15')
    ) as e(fn, ln, ph, role, et, pct, wage, started)
  loop
    insert into public.employees (location_id, first_name, last_name, phone, started_on)
    values (v_loc, prod.fn, prod.ln, prod.ph, prod.started::date) returning id into v_emp;
    insert into public.contracts (location_id, employee_id, staff_role_id, employment_type, position_pct, hourly_wage_ore, valid_from)
    values (v_loc, v_emp, prod.role, prod.et::public.employment_type, prod.pct, prod.wage, prod.started::date);
    emp := emp || v_emp;
    emp_role := emp_role || prod.role;
  end loop;

  insert into public.shift_templates (location_id, name, staff_role_id, starts_time, ends_time, break_minutes) values
    (v_loc, 'Åpning', r_kokk, '09:30', '16:00', 30),
    (v_loc, 'Lunsj kasse', r_kasse, '10:45', '16:00', 30),
    (v_loc, 'Kveld kjøkken', r_kokk, '15:30', '22:30', 30),
    (v_loc, 'Kveld kasse', r_kasse, '16:00', '22:15', 30),
    (v_loc, 'Kveld sjåfør', r_sjafor, '16:30', '21:30', 0),
    (v_loc, 'Skiftleder dag', r_leder, '09:30', '17:00', 30),
    (v_loc, 'Skiftleder kveld', r_leder, '15:00', '22:30', 30);

  -- Fravær: Lukas syk i dag, Sofie ferie neste uke
  insert into public.absences (location_id, employee_id, kind, starts_on, ends_on, note, status) values
    (v_loc, emp[4], 'sick', v_today, v_today, 'Egenmelding', 'approved'),
    (v_loc, emp[5], 'vacation', v_monday + 9, v_monday + 11, 'Juletur', 'approved');

  -- Vakter: denne uka og neste uke --------------------------------------------
  for n in 0..13 loop
    d := v_monday + n;
    -- [ansattindeks, rolle, start, slutt, pause]; 0 = ledig vakt
    for prod in
      select * from (values
        (case when n % 2 = 0 then 1 else 2 end, r_leder, '09:30', '17:00', 30),
        (case when n % 2 = 0 then 2 else 1 end, r_leder, '15:00', '22:30', 30),
        (case when n % 3 = 0 then 4 else 3 end, r_kokk, '09:30', '16:00', 30),
        (case when n % 3 = 0 then 3 else 4 end, r_kokk, '15:30', '22:30', 30),
        (case when n % 2 = 0 then 5 else 6 end, r_kasse, '10:45', '16:00', 30),
        (case when n % 2 = 0 then 7 else 5 end, r_kasse, '16:00', '22:15', 30),
        (8, r_sjafor, '16:30', '21:30', 0)
      ) as s(idx, role, st, en, brk)
    loop
      -- Søndag: kortere dag, ingen dagskokk nr. 2
      continue when extract(isodow from d) = 7 and prod.st = '09:30' and prod.role = r_kokk;
      v_emp := emp[prod.idx];
      -- Ledige vakter neste uke (torsdag kveld kasse, lørdag sjåfør)
      if (n = 10 and prod.role = r_kasse and prod.st = '16:00') or (n = 12 and prod.role = r_sjafor) then
        v_emp := null;
      end if;
      -- Den som er borte, har ingen vakt
      if v_emp = emp[4] and d = v_today then v_emp := null; end if;
      if v_emp = emp[5] and d between v_monday + 9 and v_monday + 11 then v_emp := emp[7]; end if;

      s_start := (d + prod.st::time) at time zone 'Europe/Oslo';
      s_end := (d + prod.en::time) at time zone 'Europe/Oslo';
      insert into public.shifts (location_id, employee_id, staff_role_id, starts_at, ends_at, break_minutes)
      values (v_loc, v_emp, prod.role, s_start, s_end, prod.brk) returning id into v_shift;

      -- Stemplinger for vakter som har startet
      if v_emp is not null and s_start <= v_now then
        i := (random() * 8)::int - 4;  -- ± noen minutter
        if d = v_today - 1 and prod.role = r_kasse and prod.st = '16:00' then
          -- Glemt å stemple ut i går → avvik
          insert into public.punches (location_id, employee_id, shift_id, punched_in_at, punched_out_at, break_minutes, status)
          values (v_loc, v_emp, v_shift, s_start + make_interval(mins => i), null, 0, 'pending') returning id into v_punch;
          insert into public.deviations (location_id, employee_id, punch_id, shift_id, kind, minutes)
          values (v_loc, v_emp, v_punch, v_shift, 'missing_out', 0);
          insert into public.requests (location_id, employee_id, kind, message, punch_id, shift_id, payload)
          values (v_loc, v_emp, 'timesheet_fix', 'Glemte å stemple ut, gikk 22:20.', v_punch, v_shift,
                  jsonb_build_object('punched_out_at', (d + time '22:20') at time zone 'Europe/Oslo'));
        elsif d = v_today - 2 and prod.role = r_kokk and prod.st = '15:30' then
          -- Kom 14 minutter for sent
          insert into public.punches (location_id, employee_id, shift_id, punched_in_at, punched_out_at, break_minutes, status)
          values (v_loc, v_emp, v_shift, s_start + interval '14 minutes', s_end + interval '5 minutes', prod.brk, 'pending') returning id into v_punch;
          insert into public.deviations (location_id, employee_id, punch_id, shift_id, kind, minutes)
          values (v_loc, v_emp, v_punch, v_shift, 'late_in', 14);
        elsif s_end <= v_now then
          insert into public.punches (location_id, employee_id, shift_id, punched_in_at, punched_out_at, break_minutes, status)
          values (v_loc, v_emp, v_shift, s_start + make_interval(mins => i), s_end + make_interval(mins => abs(i)), prod.brk,
                  case when d < v_today - 3 then 'approved' else 'pending' end::public.approval_status);
        else
          -- Pågående vakt: stemplet inn
          insert into public.punches (location_id, employee_id, shift_id, punched_in_at, status)
          values (v_loc, v_emp, v_shift, s_start + make_interval(mins => i), 'pending');
        end if;
      end if;
    end loop;
  end loop;

  -- Søknader til avgjørelse
  insert into public.requests (location_id, employee_id, kind, message, starts_on, ends_on) values
    (v_loc, emp[6], 'time_off', 'Kan jeg få fri? Eksamen.', v_monday + 11, v_monday + 11);
  insert into public.requests (location_id, employee_id, kind, message, shift_id, target_employee_id)
  select v_loc, emp[3], 'shift_swap', 'Bytte med Lukas? Har tannlege.', s.id, emp[4]
    from public.shifts s where s.location_id = v_loc and s.employee_id = emp[3] and s.starts_at > v_now
   order by s.starts_at limit 1;

  -- Lønnsperioder
  insert into public.pay_periods (location_id, starts_on, ends_on, status, locked_at) values
    (v_loc, (date_trunc('month', v_today) - interval '1 month')::date + 15, (date_trunc('month', v_today) - interval '1 day')::date, 'locked', now() - interval '20 days'),
    (v_loc, date_trunc('month', v_today)::date, date_trunc('month', v_today)::date + 14,
     case when extract(day from v_today) > 15 then 'needs_lock' else 'in_progress' end::public.pay_period_status, null),
    (v_loc, date_trunc('month', v_today)::date + 15, (date_trunc('month', v_today) + interval '1 month - 1 day')::date,
     'in_progress', null);

  -- Kunder ------------------------------------------------------------------
  insert into public.customers (location_id, phone, name, platform, created_at)
  select v_loc, '479' || lpad((1000000 + k * 7919 % 8999999)::text, 7, '0'),
         (array['Kari Nordmann','Ola Hansen','Nora Andersen','Henrik Larsen','Maja Kristiansen','Oskar Karlsen','Ella Jensen',
                'Filip Eriksen','Sara Bakken','William Dahl','Ida Solberg','Aksel Moen','Vilde Strand','Sander Lunde',
                'Hanna Holm','Tobias Iversen','Leah Ruud','Jakob Halvorsen','Frida Aas','Noah Berntsen','Emma Myhre',
                'Isak Vik','Julie Tangen','Elias Hagen','Mia Fjeld'])[k],
         (array['ios','ios','android','web','pos','ios','android','web','ios','pos'])[1 + k % 10]::public.customer_platform,
         v_now - make_interval(days => 20 + k * 9)
    from generate_series(1, 25) k;

  -- 50 ordrer siste 14 dager (ca. 10 i dag) ----------------------------------
  order_days := array[]::int[];
  order_minutes := array[]::int[];
  for i in 1..50 loop
    if i > 40 then
      v_day_offset := 0;
    else
      v_day_offset := 1 + ((i - 1) % 13);
    end if;
    -- Lunsj- og middagstopp: 11:00–13:30 og 16:30–19:30, ellers spredt 10:30–21:30
    v_r := random();
    if v_r < 0.45 then v_minute := 660 + (random() * 150)::int;
    elsif v_r < 0.85 then v_minute := 990 + (random() * 180)::int;
    else v_minute := 630 + (random() * 660)::int;
    end if;
    -- Dagens ordrer må ligge før nå
    if v_day_offset = 0 then
      -- Dagens ordrer: siste ca. 90 minutter før nå, med de nyeste fortsatt på kjøkkenet
      v_minute := (extract(hour from v_now at time zone 'Europe/Oslo') * 60
                 + extract(minute from v_now at time zone 'Europe/Oslo'))::int - 3 - (50 - i) * 9;
      v_minute := greatest(v_minute, 0);
    end if;
    order_days := order_days || v_day_offset;
    order_minutes := order_minutes || v_minute;
  end loop;

  for prod in
    select k, order_days[k] as day_off, order_minutes[k] as minute
      from generate_series(1, 50) k
     order by order_days[k] desc, order_minutes[k]
  loop
    v_created := ((v_today - prod.day_off) + make_interval(mins => prod.minute)) at time zone 'Europe/Oslo';
    if v_created > v_now then v_created := v_now - interval '2 minutes'; end if;

    v_r := random();
    v_channel := case
      when v_r < 0.34 then 'pos' when v_r < 0.60 then 'web' when v_r < 0.75 then 'wolt'
      when v_r < 0.85 then 'foodora' when v_r < 0.95 then 'kiosk' else 'invoice' end;
    v_type := case
      when v_channel in ('wolt', 'foodora') then 'delivery'
      when v_channel = 'web' and random() < 0.25 then 'delivery'
      when v_channel in ('pos', 'kiosk') and random() < 0.3 then 'eat_in'
      else 'pickup' end;

    select * into v_cust from public.customers where location_id = v_loc order by random() limit 1;

    -- Status: dagens siste ordrer er aktive på kjøkkenet
    v_status := case
      when prod.day_off = 0 and v_created > v_now - interval '13 minutes' then 'new'
      when prod.day_off = 0 and v_created > v_now - interval '22 minutes' then 'in_progress'
      when prod.day_off = 0 and v_created > v_now - interval '32 minutes' then 'ready'
      when random() < 0.04 then 'cancelled'
      else 'completed' end;

    insert into public.orders (location_id, channel, delivery_type, status, customer_id, customer_name, customer_phone,
                               delivery_address, requested_at, created_at, payment_method, payment_status)
    values (v_loc, v_channel, v_type, v_status,
            case when v_channel in ('pos', 'kiosk') and random() < 0.6 then null else v_cust.id end,
            case when v_channel in ('pos', 'kiosk') and random() < 0.6 then null else v_cust.name end,
            case when v_channel in ('pos', 'kiosk') then null else v_cust.phone end,
            case when v_type = 'delivery' then (array['Majorstuveien 8','Kirkeveien 64','Josefines gate 21','Uranienborgveien 3','Industrigata 41'])[1 + (random() * 4)::int] || ', Oslo' end,
            v_created + case when v_channel = 'web' and random() < 0.4 then interval '45 minutes' else interval '20 minutes' end,
            v_created,
            case v_channel when 'pos' then (array['card','vipps','cash'])[1 + (random() * 2)::int]
                           when 'kiosk' then 'card' when 'web' then 'vipps' when 'invoice' then 'invoice' else 'platform' end,
            case when v_channel = 'invoice' then 'unpaid' when v_status = 'cancelled' then 'refunded' else 'paid' end::public.payment_status)
    returning id into v_order;

    -- Ordrelinjer
    v_total := 0; v_vat := 0;
    n := 1 + (random() * 2.4)::int;
    if v_channel = 'invoice' then n := 4; end if;
    for j in 1..n loop
      select p.id, p.name, p.price_ore into v_prod
        from public.products p
       where p.location_id = v_loc and p.kind = 'product' and p.is_active
       order by random() * case when p.category_id in (c_poke, c_salad, c_wrap) then 3 else 1 end desc
       limit 1;
      v_qty := case when v_channel = 'invoice' then 3 + (random() * 5)::int when random() < 0.15 then 2 else 1 end;
      v_rate := case when v_type = 'eat_in' then 2500 else 1500 end;
      v_line := v_prod.price_ore * v_qty;
      insert into public.order_items (location_id, order_id, product_id, name, quantity, unit_price_ore, vat_rate_bp, total_ore, created_at)
      values (v_loc, v_order, v_prod.id, v_prod.name, v_qty, v_prod.price_ore, v_rate, v_line, v_created);
      v_total := v_total + v_line;
      v_vat := v_vat + round(v_line * v_rate::numeric / (10000 + v_rate))::int;
    end loop;

    v_tip := case when v_channel in ('web', 'pos') and random() < 0.3 then (array[1000, 2000, 3000])[1 + (random() * 2)::int] else 0 end;

    update public.orders o set
      subtotal_ore = v_total,
      delivery_fee_ore = case when v_type = 'delivery' and v_channel = 'web' then 4900 else 0 end,
      total_ore = v_total + case when v_type = 'delivery' and v_channel = 'web' then 4900 else 0 end,
      vat_ore = v_vat,
      tip_ore = v_tip,
      accepted_at = case when v_status in ('in_progress', 'ready', 'completed') then v_created + interval '2 minutes' end,
      ready_at = case when v_status in ('ready', 'completed') then v_created + make_interval(mins => 8 + (random() * 10)::int) end,
      completed_at = case when v_status = 'completed' then v_created + make_interval(mins => case when v_type = 'delivery' then 30 + (random() * 20)::int else 14 + (random() * 12)::int end) end,
      cancelled_at = case when v_status = 'cancelled' then v_created + interval '5 minutes' end,
      driver_name = case when v_channel = 'wolt' then 'Wolt-bud' when v_channel = 'foodora' then 'Foodora-bud'
                         when v_type = 'delivery' then 'Mathias O.' end,
      driver_pickup_at = case when v_type = 'delivery' and v_status = 'completed' then v_created + make_interval(mins => 15 + (random() * 8)::int) end,
      tracking_url = case when v_type = 'delivery' then 'https://spor.palett.no/' || o.order_number end,
      needs_follow_up = (v_status = 'cancelled') or (v_channel = 'invoice' and prod.day_off > 7)
    where o.id = v_order;
  end loop;

  -- Kassedager for avsluttede dager
  insert into public.till_days (location_id, till_id, business_date, opened_at, closed_at, z_number, cash_ore, card_ore, vipps_ore, total_ore)
  select v_loc, t.id, x.day, (x.day + time '10:00') at time zone 'Europe/Oslo', (x.day + time '22:05') at time zone 'Europe/Oslo',
         row_number() over (order by x.day) + 300,
         coalesce(sum(o.total_ore) filter (where o.payment_method = 'cash'), 0),
         coalesce(sum(o.total_ore) filter (where o.payment_method = 'card'), 0),
         coalesce(sum(o.total_ore) filter (where o.payment_method = 'vipps'), 0),
         coalesce(sum(o.total_ore), 0)
    from public.tills t
    cross join lateral (select generate_series(v_today - 13, v_today - 1, '1 day')::date as day) x
    left join public.orders o on o.location_id = v_loc and o.channel in ('pos', 'kiosk') and o.status = 'completed'
         and (o.created_at at time zone 'Europe/Oslo')::date = x.day
   where t.location_id = v_loc
   group by t.id, x.day;
end
$seed$;
