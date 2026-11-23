-- =====================================================================
-- FitDesk v2 — run ONCE in Supabase → SQL Editor (after schema.sql). Safe to run again.
-- Adds: enquiries/leads, expenses, body progress, member photos, reports, demo data.
-- =====================================================================

-- ---------------------------------------------------------------------
-- NEW TABLES
-- ---------------------------------------------------------------------
alter table public.members add column if not exists is_demo boolean not null default false;

create table if not exists public.enquiries (
  id              uuid primary key default gen_random_uuid(),
  gym_id          uuid not null references public.gyms(id) on delete cascade,
  name            text not null,
  phone           text,
  source          text not null default 'walk_in' check (source in ('walk_in','call','instagram','whatsapp','referral','other')),
  interested_plan text,
  note            text,
  follow_up_on    date,
  status          text not null default 'new' check (status in ('new','follow_up','joined','lost')),
  member_id       uuid references public.members(id) on delete set null,
  is_demo         boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists enquiries_gym_idx on public.enquiries(gym_id, status, follow_up_on);

create table if not exists public.expenses (
  id         uuid primary key default gen_random_uuid(),
  gym_id     uuid not null references public.gyms(id) on delete cascade,
  category   text not null default 'other' check (category in ('rent','salary','electricity','equipment','maintenance','marketing','other')),
  amount     numeric(10,2) not null check (amount > 0),
  spent_on   date not null default ((now() at time zone 'Asia/Kolkata')::date),
  note       text,
  is_demo    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists expenses_gym_idx on public.expenses(gym_id, spent_on desc);

create table if not exists public.member_progress (
  id          uuid primary key default gen_random_uuid(),
  gym_id      uuid not null references public.gyms(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  recorded_on date not null default ((now() at time zone 'Asia/Kolkata')::date),
  weight_kg   numeric(5,1),
  body_fat    numeric(4,1),
  chest_cm    numeric(5,1),
  waist_cm    numeric(5,1),
  arms_cm     numeric(5,1),
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists member_progress_idx on public.member_progress(member_id, recorded_on);

alter table public.enquiries       enable row level security;
alter table public.expenses        enable row level security;
alter table public.member_progress enable row level security;
do $$
declare t text;
begin
  foreach t in array array['enquiries','expenses','member_progress'] loop
    execute format('drop policy if exists %1$s_all on public.%1$s', t);
    execute format('create policy %1$s_all on public.%1$s for all using (is_gym_staff(gym_id)) with check (is_gym_staff(gym_id))', t);
  end loop;
end $$;
grant select, insert, update, delete on public.enquiries, public.expenses, public.member_progress to authenticated;

-- member_overview must be recreated to pick up the new members column
drop view if exists public.member_overview;
create view public.member_overview with (security_invoker = true) as
select
  m.*,
  ms.id            as membership_id,
  ms.plan_name,
  ms.start_date,
  ms.end_date,
  ms.total,
  ms.amount_paid,
  coalesce(ms.total - ms.amount_paid, 0) as due,
  (select coalesce(sum(x.total - x.amount_paid), 0) from memberships x where x.member_id = m.id) as total_due,
  case
    when not m.is_active then 'inactive'
    when ms.id is null then 'no_plan'
    when ms.end_date < (now() at time zone 'Asia/Kolkata')::date then 'expired'
    when ms.end_date <= (now() at time zone 'Asia/Kolkata')::date + 7 then 'expiring'
    else 'active'
  end as status,
  (ms.end_date - (now() at time zone 'Asia/Kolkata')::date) as days_left
from public.members m
left join lateral (
  select * from public.memberships x where x.member_id = m.id
  order by x.end_date desc, x.created_at desc limit 1
) ms on true;
grant select on public.member_overview to authenticated;

-- ---------------------------------------------------------------------
-- MEMBER PHOTOS (Supabase Storage bucket "member-photos", path: <gym_id>/<member_id>.jpg)
-- ---------------------------------------------------------------------
do $$
begin
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('member-photos', 'member-photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do nothing;
  execute 'drop policy if exists "fd photos read" on storage.objects';
  execute 'create policy "fd photos read" on storage.objects for select using (bucket_id = ''member-photos'')';
  execute 'drop policy if exists "fd photos write" on storage.objects';
  execute 'create policy "fd photos write" on storage.objects for insert to authenticated with check (bucket_id = ''member-photos'' and public.is_gym_staff(((storage.foldername(name))[1])::uuid))';
  execute 'drop policy if exists "fd photos update" on storage.objects';
  execute 'create policy "fd photos update" on storage.objects for update to authenticated using (bucket_id = ''member-photos'' and public.is_gym_staff(((storage.foldername(name))[1])::uuid))';
  execute 'drop policy if exists "fd photos delete" on storage.objects';
  execute 'create policy "fd photos delete" on storage.objects for delete to authenticated using (bucket_id = ''member-photos'' and public.is_gym_staff(((storage.foldername(name))[1])::uuid))';
exception when undefined_table or invalid_schema_name or insufficient_privilege then
  raise notice 'Storage not available here — skip photo bucket (%).', sqlerrm;
end $$;

-- ---------------------------------------------------------------------
-- DASHBOARD (replaces v1 — same signature, more numbers)
-- ---------------------------------------------------------------------
create or replace function public.dashboard_stats(p_gym uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_month_start date := date_trunc('month', v_today)::date;
  v_rev numeric; v_exp numeric;
  r json;
begin
  if not is_gym_staff(p_gym) then raise exception 'Not allowed'; end if;
  select coalesce(sum(amount),0) into v_rev from payments where gym_id = p_gym and (paid_on at time zone 'Asia/Kolkata')::date >= v_month_start;
  select coalesce(sum(amount),0) into v_exp from expenses where gym_id = p_gym and spent_on >= v_month_start;
  select json_build_object(
    'total_members',  (select count(*) from member_overview where gym_id = p_gym and is_active),
    'active',         (select count(*) from member_overview where gym_id = p_gym and status in ('active','expiring')),
    'expiring',       (select count(*) from member_overview where gym_id = p_gym and status = 'expiring'),
    'expired',        (select count(*) from member_overview where gym_id = p_gym and status = 'expired'),
    'no_plan',        (select count(*) from member_overview where gym_id = p_gym and status = 'no_plan'),
    'today_checkins', (select count(*) from attendance where gym_id = p_gym and check_date = v_today),
    'month_revenue',  v_rev,
    'month_expenses', v_exp,
    'month_profit',   v_rev - v_exp,
    'today_revenue',  (select coalesce(sum(amount),0) from payments where gym_id = p_gym and (paid_on at time zone 'Asia/Kolkata')::date = v_today),
    'total_due',      (select coalesce(sum(total - amount_paid),0) from memberships where gym_id = p_gym and total > amount_paid),
    'new_this_month', (select count(*) from members where gym_id = p_gym and joined_on >= v_month_start),
    'open_enquiries', (select count(*) from enquiries where gym_id = p_gym and status in ('new','follow_up')),
    'followups_today',(select count(*) from enquiries where gym_id = p_gym and status in ('new','follow_up') and follow_up_on <= v_today),
    'birthdays', (select coalesce(json_agg(json_build_object('id', id, 'name', name, 'phone', phone, 'photo_url', photo_url, 'member_code', member_code)), '[]'::json)
                  from members where gym_id = p_gym and is_active and dob is not null
                  and extract(month from dob) = extract(month from v_today) and extract(day from dob) = extract(day from v_today)),
    'revenue_6m', (
      select coalesce(json_agg(json_build_object('month', to_char(mo, 'Mon'), 'amount', amt, 'expenses', ex) order by mo), '[]'::json) from (
        select mo,
          coalesce((select sum(amount) from payments p where p.gym_id = p_gym and date_trunc('month', p.paid_on at time zone 'Asia/Kolkata') = mo), 0) as amt,
          coalesce((select sum(amount) from expenses e where e.gym_id = p_gym and date_trunc('month', e.spent_on) = mo), 0) as ex
        from generate_series(date_trunc('month', v_today) - interval '5 months', date_trunc('month', v_today), interval '1 month') mo
      ) s),
    'checkins_7d', (
      select coalesce(json_agg(json_build_object('day', to_char(d, 'Dy'), 'count', c) order by d), '[]'::json) from (
        select d::date as d, (select count(*) from attendance a where a.gym_id = p_gym and a.check_date = d::date) as c
        from generate_series(v_today - 6, v_today, interval '1 day') d
      ) s)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- REPORTS
-- ---------------------------------------------------------------------
create or replace function public.gym_reports(p_gym uuid, p_months integer default 6)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_from date := (date_trunc('month', v_today) - make_interval(months => greatest(1, least(p_months, 24)) - 1))::date;
  r json;
begin
  if not is_gym_staff(p_gym) then raise exception 'Not allowed'; end if;
  select json_build_object(
    'from', v_from, 'to', v_today,
    'revenue', (select coalesce(sum(amount),0) from payments where gym_id = p_gym and (paid_on at time zone 'Asia/Kolkata')::date >= v_from),
    'expenses', (select coalesce(sum(amount),0) from expenses where gym_id = p_gym and spent_on >= v_from),
    'new_members', (select count(*) from members where gym_id = p_gym and joined_on >= v_from),
    'visits', (select count(*) from attendance where gym_id = p_gym and check_date >= v_from),
    'monthly', (
      select coalesce(json_agg(json_build_object('month', to_char(mo, 'Mon YY'), 'revenue', rv, 'expenses', ex, 'joins', jn, 'visits', vs) order by mo), '[]'::json) from (
        select mo,
          coalesce((select sum(amount) from payments p where p.gym_id = p_gym and date_trunc('month', p.paid_on at time zone 'Asia/Kolkata') = mo), 0) rv,
          coalesce((select sum(amount) from expenses e where e.gym_id = p_gym and date_trunc('month', e.spent_on) = mo), 0) ex,
          (select count(*) from members m where m.gym_id = p_gym and date_trunc('month', m.joined_on) = mo) jn,
          (select count(*) from attendance a where a.gym_id = p_gym and date_trunc('month', a.check_date) = mo) vs
        from generate_series(v_from::timestamp, date_trunc('month', v_today), interval '1 month') mo
      ) s),
    'by_mode', (select coalesce(json_agg(json_build_object('mode', mode, 'amount', amt) order by amt desc), '[]'::json) from (
        select mode, sum(amount) amt from payments where gym_id = p_gym and (paid_on at time zone 'Asia/Kolkata')::date >= v_from group by mode) s),
    'by_plan', (select coalesce(json_agg(json_build_object('plan', plan, 'amount', amt, 'count', cnt) order by amt desc), '[]'::json) from (
        select coalesce(ms.plan_name, 'Other') plan, sum(p.amount) amt, count(distinct p.membership_id) cnt
        from payments p left join memberships ms on ms.id = p.membership_id
        where p.gym_id = p_gym and (p.paid_on at time zone 'Asia/Kolkata')::date >= v_from group by 1) s),
    'by_expense', (select coalesce(json_agg(json_build_object('category', category, 'amount', amt) order by amt desc), '[]'::json) from (
        select category, sum(amount) amt from expenses where gym_id = p_gym and spent_on >= v_from group by category) s),
    'busy_hours', (select coalesce(json_agg(json_build_object('hour', h, 'count', c) order by h), '[]'::json) from (
        select extract(hour from checked_in_at at time zone 'Asia/Kolkata')::int h, count(*) c
        from attendance where gym_id = p_gym and check_date >= v_today - 30 group by 1) s),
    'top_members', (select coalesce(json_agg(json_build_object('id', id, 'name', name, 'member_code', member_code, 'visits', c) order by c desc), '[]'::json) from (
        select m.id, m.name, m.member_code, count(*) c from attendance a join members m on m.id = a.member_id
        where a.gym_id = p_gym and a.check_date >= v_today - 30 group by m.id order by c desc limit 5) s)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- MEMBER PORTAL (replaces v1 — adds photo, progress)
-- ---------------------------------------------------------------------
create or replace function public.member_portal(p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare
  s member_sessions%rowtype;
  r json;
begin
  s := _member_from_token(p_token);
  if s.token is null then raise exception 'SESSION_EXPIRED'; end if;
  select json_build_object(
    'gym', (select json_build_object('name', g.name, 'code', g.code, 'phone', g.phone, 'address', g.address,
             'city', g.city, 'logo_url', g.logo_url, 'open_time', g.open_time, 'close_time', g.close_time)
            from gyms g where g.id = s.gym_id),
    'member', (select json_build_object('id', o.id, 'member_code', o.member_code, 'name', o.name, 'phone', o.phone,
             'email', o.email, 'gender', o.gender, 'dob', o.dob, 'photo_url', o.photo_url, 'joined_on', o.joined_on,
             'blood_group', o.blood_group, 'height_cm', o.height_cm, 'weight_kg', o.weight_kg, 'goal', o.goal,
             'status', o.status, 'plan_name', o.plan_name, 'start_date', o.start_date, 'end_date', o.end_date,
             'days_left', o.days_left, 'total', o.total, 'amount_paid', o.amount_paid, 'total_due', o.total_due)
            from member_overview o where o.id = s.member_id),
    'memberships', (select coalesce(json_agg(json_build_object('id', x.id, 'plan_name', x.plan_name,
             'start_date', x.start_date, 'end_date', x.end_date, 'total', x.total, 'amount_paid', x.amount_paid)
             order by x.end_date desc), '[]'::json) from memberships x where x.member_id = s.member_id),
    'payments', (select coalesce(json_agg(json_build_object('id', p.id, 'amount', p.amount, 'mode', p.mode,
             'paid_on', p.paid_on, 'note', p.note) order by p.paid_on desc), '[]'::json)
             from payments p where p.member_id = s.member_id),
    'attendance', (select coalesce(json_agg(a.check_date order by a.check_date desc), '[]'::json) from (
             select check_date from attendance where member_id = s.member_id order by check_date desc limit 120) a),
    'progress', (select coalesce(json_agg(json_build_object('recorded_on', pr.recorded_on, 'weight_kg', pr.weight_kg,
             'body_fat', pr.body_fat, 'waist_cm', pr.waist_cm, 'chest_cm', pr.chest_cm, 'arms_cm', pr.arms_cm) order by pr.recorded_on), '[]'::json)
             from member_progress pr where pr.member_id = s.member_id),
    'checked_in_today', exists (select 1 from attendance where member_id = s.member_id
             and check_date = (now() at time zone 'Asia/Kolkata')::date)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- DEMO DATA (owner only). Everything it creates is marked is_demo and can be removed with clear_demo_data().
-- ---------------------------------------------------------------------
create or replace function public.seed_demo_data(p_gym uuid)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  names text[] := array['Rahul Sharma','Priya Patil','Amit Deshmukh','Sneha Kulkarni','Rohit Jadhav','Kavya Nair','Arjun Mehta',
    'Pooja Joshi','Vikram Singh','Neha Gupta','Siddharth Rao','Ananya Iyer','Karan Malhotra','Ritika Shah','Aditya Pawar',
    'Meera Reddy','Yash Thakur','Isha Bhosale','Manish Verma','Tanvi Chavan','Harsh Agarwal','Divya Menon','Nikhil More',
    'Shruti Naik','Omkar Shinde'];
  goals text[] := array['Weight loss','Muscle gain','General fitness','Strength','Endurance'];
  v_plans uuid[];
  v_plan record;
  v_member uuid; v_ms uuid;
  v_start date; v_end date; v_total numeric; v_paid numeric;
  i int; d int; v_phone text; v_count int := 0; v_d date; v_join date;
begin
  if not is_gym_owner(p_gym) then raise exception 'Only the gym owner can load demo data'; end if;
  if not gym_is_live(p_gym) then raise exception 'SUBSCRIPTION_EXPIRED: Your FitDesk plan has expired.'; end if;
  if exists (select 1 from members where gym_id = p_gym and is_demo) then raise exception 'Demo data is already loaded. Remove it first.'; end if;
  select array_agg(id order by price) into v_plans from plans where gym_id = p_gym and is_active;
  if v_plans is null then raise exception 'Create at least one plan first'; end if;

  for i in 1..array_length(names, 1) loop
    v_phone := '98' || lpad(((i * 7919 + 1234567) % 100000000)::text, 8, '0');
    insert into members (gym_id, name, phone, gender, dob, joined_on, goal, height_cm, weight_kg, blood_group, is_demo)
      values (p_gym, names[i], v_phone, case when i % 3 = 1 then 'female' else 'male' end,
              case when i in (3, 11) then (v_today - make_interval(years => 24 + i))::date else date '1990-01-01' + (i * 211) end,
              v_today - (20 + i * 7), goals[1 + i % 5], 155 + (i * 7) % 30, 55 + (i * 11) % 40,
              (array['A+','B+','O+','AB+','O-'])[1 + i % 5], true)
      returning id into v_member;
    insert into member_pins (member_id, pin_hash) values (v_member, crypt(right(v_phone, 4), gen_salt('bf')))
      on conflict (member_id) do nothing;

    -- pick a plan, start so that statuses vary (active / expiring / expired)
    select * into v_plan from plans where id = v_plans[1 + i % array_length(v_plans, 1)];
    v_start := case
      when i % 6 = 0 then v_today - (case when v_plan.duration_unit = 'day' then v_plan.duration_value else v_plan.duration_value * 30 end) - 5   -- expired
      when i % 6 = 1 then v_today - (case when v_plan.duration_unit = 'day' then v_plan.duration_value else v_plan.duration_value * 30 end) + 4   -- expiring
      else v_today - (i * 3) % 25 end;
    v_end := case when v_plan.duration_unit = 'day' then v_start + v_plan.duration_value - 1
                  else (v_start + make_interval(months => v_plan.duration_value))::date - 1 end;
    insert into memberships (gym_id, member_id, plan_id, plan_name, start_date, end_date, price, admission_fee, discount)
      values (p_gym, v_member, v_plan.id, v_plan.name, v_start, v_end, v_plan.price, v_plan.admission_fee, case when i % 5 = 0 then 200 else 0 end)
      returning id, total into v_ms, v_total;
    v_paid := case when i % 7 = 3 then round(v_total * 0.5) else v_total end;
    insert into payments (gym_id, member_id, membership_id, amount, mode, note, paid_on)
      values (p_gym, v_member, v_ms, v_paid, (array['upi','cash','upi','card','upi','bank'])[1 + i % 6], case when v_start > (select joined_on from members where id = v_member) + 29 then 'Renewal' else 'New joining' end,
              (v_start::timestamp + interval '10 hours') at time zone 'Asia/Kolkata');

    -- monthly renewals from the joining date up to the current plan (revenue history)
    select joined_on into v_join from members where id = v_member;
    if v_join > v_start then update members set joined_on = v_start where id = v_member; v_join := v_start; end if;
    v_d := v_join;
    while v_d + 30 <= v_start loop
      insert into memberships (gym_id, member_id, plan_id, plan_name, start_date, end_date, price, admission_fee, discount)
        values (p_gym, v_member, v_plans[1], 'Monthly', v_d, v_d + 29, 1200, case when v_d = v_join then 500 else 0 end, 0) returning id, total into v_ms, v_total;
      insert into payments (gym_id, member_id, membership_id, amount, mode, note, paid_on)
        values (p_gym, v_member, v_ms, v_total, (array['upi','cash','upi','card'])[1 + (i + extract(day from v_d)::int) % 4],
                case when v_d = v_join then 'New joining' else 'Renewal' end,
                (v_d::timestamp + interval '18 hours') at time zone 'Asia/Kolkata');
      v_d := v_d + 30;
    end loop;

    -- attendance for the last 30 days (busier for active members)
    for d in 0..89 loop
      if (i * 13 + d * 7) % (case when i % 6 = 0 then 9 else 3 end) = 0 and v_today - d >= (select joined_on from members where id = v_member)
         and (i % 6 <> 0 or v_today - d <= v_end) then
        insert into attendance (gym_id, member_id, check_date, checked_in_at, source)
          values (p_gym, v_member, v_today - d,
                  ((v_today - d)::timestamp + make_interval(hours => (array[6,7,7,8,18,19,19,20])[1 + (i + d) % 8], mins => (i * 7 + d) % 60)) at time zone 'Asia/Kolkata',
                  case when d % 4 = 0 then 'self' else 'staff' end)
          on conflict (member_id, check_date) do nothing;
      end if;
    end loop;

    -- body progress for a few members
    if i <= 6 then
      for d in 0..4 loop
        insert into member_progress (gym_id, member_id, recorded_on, weight_kg, body_fat, waist_cm)
          values (p_gym, v_member, v_today - (4 - d) * 14,
                  (55 + (i * 11) % 40) + case when i % 2 = 0 then -d * 1.2 else d * 0.8 end,
                  24 - d * 0.7, 88 - d * 1.1);
      end loop;
    end if;
    v_count := v_count + 1;
  end loop;

  insert into enquiries (gym_id, name, phone, source, interested_plan, note, follow_up_on, status, is_demo) values
    (p_gym, 'Saurabh Kale',  '9811122233', 'walk_in',   'Quarterly',   'Wants morning batch',        v_today,     'new',       true),
    (p_gym, 'Aarti Lokhande','9822233344', 'instagram', 'Monthly',     'Asked about Zumba',          v_today - 1, 'follow_up', true),
    (p_gym, 'Deepak Yadav',  '9833344455', 'call',      'Yearly',      'Will visit on Sunday',       v_today + 2, 'follow_up', true),
    (p_gym, 'Komal Jain',    '9844455566', 'referral',  'Half Yearly', 'Friend of Priya',            v_today + 4, 'new',       true),
    (p_gym, 'Ganesh Pillai', '9855566677', 'whatsapp',  'Monthly',     'Price too high',             null,        'lost',      true);

  for d in 0..5 loop
    insert into expenses (gym_id, category, amount, spent_on, note, is_demo) values
      (p_gym, 'rent',        9000, (date_trunc('month', v_today) - make_interval(months => d))::date + 1, 'Monthly rent', true),
      (p_gym, 'salary',      7000, (date_trunc('month', v_today) - make_interval(months => d))::date + 2, 'Trainer salary', true),
      (p_gym, 'electricity',  2100 + d * 120, (date_trunc('month', v_today) - make_interval(months => d))::date + 5, 'MSEB bill', true);
  end loop;
  insert into expenses (gym_id, category, amount, spent_on, note, is_demo) values
    (p_gym, 'equipment', 8500, v_today - 40, 'New dumbbell set', true),
    (p_gym, 'marketing',  3000, v_today - 12, 'Instagram ads', true);

  return json_build_object('members', v_count);
end $$;

create or replace function public.clear_demo_data(p_gym uuid)
returns json language plpgsql security definer set search_path = public as $$
declare v_m int; v_e int;
begin
  if not is_gym_owner(p_gym) then raise exception 'Only the gym owner can remove demo data'; end if;
  delete from members where gym_id = p_gym and is_demo;  -- cascades to memberships, payments, attendance, progress, pins
  get diagnostics v_m = row_count;
  delete from enquiries where gym_id = p_gym and is_demo;
  delete from expenses where gym_id = p_gym and is_demo;
  get diagnostics v_e = row_count;
  return json_build_object('members_removed', v_m, 'expenses_removed', v_e);
end $$;

revoke execute on function public.gym_reports(uuid, integer) from public, anon;
revoke execute on function public.seed_demo_data(uuid) from public, anon;
revoke execute on function public.clear_demo_data(uuid) from public, anon;
grant execute on function public.gym_reports(uuid, integer) to authenticated;
grant execute on function public.seed_demo_data(uuid) to authenticated;
grant execute on function public.clear_demo_data(uuid) to authenticated;
grant execute on function public.dashboard_stats(uuid) to authenticated;
grant execute on function public.member_portal(text) to anon, authenticated;
