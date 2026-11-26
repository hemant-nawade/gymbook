-- =====================================================================
-- GymBook — Gym Management SaaS — Supabase schema
-- Run this ONCE in Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- TABLES
-- ---------------------------------------------------------------------

create table if not exists public.gyms (
  id              uuid primary key default gen_random_uuid(),
  owner_id        uuid not null references auth.users(id) on delete cascade,
  name            text not null,
  code            text not null unique,            -- short code members use to log in
  phone           text,
  email           text,
  address         text,
  city            text,
  gst_number      text,
  logo_url        text,
  member_prefix   text not null default 'M',
  member_seq      integer not null default 0,
  open_time       text default '06:00',
  close_time      text default '22:00',
  -- SaaS subscription (what the gym pays us)
  plan            text not null default 'trial' check (plan in ('trial','active','expired','cancelled')),
  tier            text not null default 'diamond' check (tier in ('gold','premium','diamond')),
  trial_ends_at   timestamptz not null default (now() + interval '14 days'),
  plan_expires_at timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists public.gym_staff (
  id         uuid primary key default gen_random_uuid(),
  gym_id     uuid not null references public.gyms(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null default 'owner' check (role in ('owner','manager','trainer')),
  name       text,
  created_at timestamptz not null default now(),
  unique (gym_id, user_id)
);

create table if not exists public.plans (
  id             uuid primary key default gen_random_uuid(),
  gym_id         uuid not null references public.gyms(id) on delete cascade,
  name           text not null,
  duration_value integer not null check (duration_value > 0),
  duration_unit  text not null default 'month' check (duration_unit in ('day','month')),
  price          numeric(10,2) not null default 0 check (price >= 0),
  admission_fee  numeric(10,2) not null default 0 check (admission_fee >= 0),
  description    text,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

create table if not exists public.members (
  id                uuid primary key default gen_random_uuid(),
  gym_id            uuid not null references public.gyms(id) on delete cascade,
  member_code       text not null,
  name              text not null,
  phone             text,
  email             text,
  gender            text check (gender in ('male','female','other')),
  dob               date,
  address           text,
  emergency_contact text,
  blood_group       text,
  height_cm         numeric(5,1),
  weight_kg         numeric(5,1),
  goal              text,
  photo_url         text,
  notes             text,
  joined_on         date not null default current_date,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (gym_id, member_code)
);
create index if not exists members_gym_idx on public.members(gym_id);
create index if not exists members_phone_idx on public.members(gym_id, phone);

-- Portal PINs live in their own table with RLS and NO policies: unreadable via the API
create table if not exists public.member_pins (
  member_id    uuid primary key references public.members(id) on delete cascade,
  pin_hash     text not null,
  fail_count   integer not null default 0,
  locked_until timestamptz
);

create table if not exists public.memberships (
  id            uuid primary key default gen_random_uuid(),
  gym_id        uuid not null references public.gyms(id) on delete cascade,
  member_id     uuid not null references public.members(id) on delete cascade,
  plan_id       uuid references public.plans(id) on delete set null,
  plan_name     text not null,
  start_date    date not null,
  end_date      date not null,
  price         numeric(10,2) not null default 0,
  admission_fee numeric(10,2) not null default 0,
  discount      numeric(10,2) not null default 0,
  total         numeric(10,2) generated always as (greatest(price + admission_fee - discount, 0)) stored,
  amount_paid   numeric(10,2) not null default 0,
  created_at    timestamptz not null default now(),
  check (end_date >= start_date)
);
create index if not exists memberships_member_idx on public.memberships(member_id, end_date desc);
create index if not exists memberships_gym_idx on public.memberships(gym_id, end_date);

create table if not exists public.payments (
  id            uuid primary key default gen_random_uuid(),
  gym_id        uuid not null references public.gyms(id) on delete cascade,
  member_id     uuid not null references public.members(id) on delete cascade,
  membership_id uuid references public.memberships(id) on delete set null,
  amount        numeric(10,2) not null check (amount > 0),
  mode          text not null default 'cash' check (mode in ('cash','upi','card','bank')),
  note          text,
  paid_on       timestamptz not null default now(),
  created_by    uuid default auth.uid()
);
create index if not exists payments_gym_idx on public.payments(gym_id, paid_on desc);

create table if not exists public.attendance (
  id            uuid primary key default gen_random_uuid(),
  gym_id        uuid not null references public.gyms(id) on delete cascade,
  member_id     uuid not null references public.members(id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  check_date    date not null default ((now() at time zone 'Asia/Kolkata')::date),
  source        text not null default 'staff' check (source in ('staff','self')),
  unique (member_id, check_date)
);
create index if not exists attendance_gym_idx on public.attendance(gym_id, check_date desc);

create table if not exists public.member_sessions (
  token      text primary key,
  member_id  uuid not null references public.members(id) on delete cascade,
  gym_id     uuid not null references public.gyms(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '60 days'),
  created_at timestamptz not null default now()
);

-- SaaS payment records (Razorpay) — written only by edge functions (service role)
create table if not exists public.saas_payments (
  id                  uuid primary key default gen_random_uuid(),
  gym_id              uuid not null references public.gyms(id) on delete cascade,
  tier                text not null,
  months              integer not null,
  amount              integer not null,              -- in paise
  razorpay_order_id   text unique,
  razorpay_payment_id text,
  status              text not null default 'created' check (status in ('created','paid','failed')),
  created_at          timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- HELPERS
-- ---------------------------------------------------------------------

create or replace function public.is_gym_staff(p_gym uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from gym_staff where gym_id = p_gym and user_id = auth.uid());
$$;

create or replace function public.is_gym_owner(p_gym uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from gym_staff where gym_id = p_gym and user_id = auth.uid() and role in ('owner','manager'));
$$;

-- Is the gym's subscription usable right now?
create or replace function public.gym_is_live(p_gym uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from gyms g where g.id = p_gym and (
      (g.plan = 'trial'  and g.trial_ends_at > now()) or
      (g.plan = 'active' and coalesce(g.plan_expires_at, now()) > now())
    ));
$$;

create or replace function public.tier_member_limit(p_tier text)
returns integer language sql immutable as $$
  select case p_tier when 'gold' then 150 when 'premium' then 500 else 1000000 end;
$$;

-- ---------------------------------------------------------------------
-- TRIGGERS
-- ---------------------------------------------------------------------

-- Auto member code (e.g. M0001), subscription + tier limit checks
create or replace function public.members_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_gym gyms%rowtype;
  v_count integer;
begin
  select * into v_gym from gyms where id = new.gym_id for update;
  if not found then raise exception 'Gym not found'; end if;
  if not gym_is_live(new.gym_id) then
    raise exception 'SUBSCRIPTION_EXPIRED: Your GymBook plan has expired. Please renew to add members.';
  end if;
  select count(*) into v_count from members where gym_id = new.gym_id and is_active;
  if v_gym.plan = 'active' and v_count >= tier_member_limit(v_gym.tier) then
    raise exception 'LIMIT_REACHED: Your % plan allows % active members. Upgrade to add more.', initcap(v_gym.tier), tier_member_limit(v_gym.tier);
  end if;
  if new.member_code is null or btrim(new.member_code) = '' then
    update gyms set member_seq = member_seq + 1 where id = new.gym_id returning member_seq into v_count;
    new.member_code := v_gym.member_prefix || lpad(v_count::text, 4, '0');
  end if;
  new.member_code := upper(btrim(new.member_code));
  return new;
end $$;

drop trigger if exists trg_members_before_insert on public.members;
create trigger trg_members_before_insert before insert on public.members
  for each row execute function public.members_before_insert();

-- Keep memberships.amount_paid in sync with payments
create or replace function public.sync_membership_paid()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') and old.membership_id is not null then
    update memberships set amount_paid = coalesce((select sum(amount) from payments where membership_id = old.membership_id), 0)
      where id = old.membership_id;
  end if;
  if tg_op in ('INSERT','UPDATE') and new.membership_id is not null then
    update memberships set amount_paid = coalesce((select sum(amount) from payments where membership_id = new.membership_id), 0)
      where id = new.membership_id;
  end if;
  return null;
end $$;

drop trigger if exists trg_sync_membership_paid on public.payments;
create trigger trg_sync_membership_paid after insert or update or delete on public.payments
  for each row execute function public.sync_membership_paid();

-- ---------------------------------------------------------------------
-- VIEW: one row per member with their latest membership + status
-- ---------------------------------------------------------------------

create or replace view public.member_overview with (security_invoker = true) as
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

-- ---------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------

alter table public.gyms            enable row level security;
alter table public.gym_staff       enable row level security;
alter table public.plans           enable row level security;
alter table public.members         enable row level security;
alter table public.memberships     enable row level security;
alter table public.payments        enable row level security;
alter table public.attendance      enable row level security;
alter table public.member_sessions enable row level security;  -- no policies: only RPCs touch it
alter table public.member_pins     enable row level security;  -- no policies: only RPCs touch it
alter table public.saas_payments   enable row level security;

drop policy if exists gyms_select on public.gyms;
create policy gyms_select on public.gyms for select using (is_gym_staff(id));
drop policy if exists gyms_update on public.gyms;
create policy gyms_update on public.gyms for update using (is_gym_owner(id)) with check (is_gym_owner(id));

drop policy if exists staff_select on public.gym_staff;
create policy staff_select on public.gym_staff for select using (is_gym_staff(gym_id));

drop policy if exists saas_payments_select on public.saas_payments;
create policy saas_payments_select on public.saas_payments for select using (is_gym_owner(gym_id));

do $$
declare t text;
begin
  foreach t in array array['plans','members','memberships','payments','attendance'] loop
    execute format('drop policy if exists %1$s_all on public.%1$s', t);
    execute format('create policy %1$s_all on public.%1$s for all using (is_gym_staff(gym_id)) with check (is_gym_staff(gym_id))', t);
  end loop;
end $$;

-- Protect subscription columns: staff can't give themselves a free plan
create or replace function public.gyms_protect_billing()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    new.plan := old.plan; new.tier := old.tier;
    new.trial_ends_at := old.trial_ends_at; new.plan_expires_at := old.plan_expires_at;
    new.owner_id := old.owner_id; new.code := old.code; new.member_seq := old.member_seq;
  end if;
  return new;
end $$;
drop trigger if exists trg_gyms_protect_billing on public.gyms;
create trigger trg_gyms_protect_billing before update on public.gyms
  for each row execute function public.gyms_protect_billing();


-- ---------------------------------------------------------------------
-- RPCs — OWNER SIDE
-- ---------------------------------------------------------------------

create or replace function public.create_gym(p_name text, p_phone text, p_city text, p_address text, p_owner_name text)
returns public.gyms language plpgsql security definer set search_path = public as $$
declare
  v_gym gyms%rowtype;
  v_code text;
  v_prefix text;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  if exists (select 1 from gym_staff where user_id = auth.uid()) then
    raise exception 'You already have a gym registered';
  end if;
  loop
    v_code := upper(substr(regexp_replace(p_name, '[^A-Za-z]', '', 'g') || 'GYM', 1, 3))
              || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from gyms where code = v_code);
  end loop;
  v_prefix := upper(substr(regexp_replace(p_name, '[^A-Za-z]', '', 'g') || 'M', 1, 2));
  insert into gyms (owner_id, name, code, phone, city, address, member_prefix)
    values (auth.uid(), btrim(p_name), v_code, p_phone, p_city, p_address, v_prefix)
    returning * into v_gym;
  insert into gym_staff (gym_id, user_id, role, name) values (v_gym.id, auth.uid(), 'owner', p_owner_name);
  -- starter plans the owner can edit
  insert into plans (gym_id, name, duration_value, duration_unit, price, admission_fee, description) values
    (v_gym.id, 'Monthly',     1,  'month', 1000, 500, 'Gym floor access for 1 month'),
    (v_gym.id, 'Quarterly',   3,  'month', 2700, 500, '3 months — save 10%'),
    (v_gym.id, 'Half Yearly', 6,  'month', 5000, 0,   '6 months — admission free'),
    (v_gym.id, 'Yearly',      12, 'month', 9000, 0,   '12 months — best value');
  return v_gym;
end $$;

-- Create membership + optional first payment in one go
create or replace function public.add_membership(
  p_member uuid, p_plan uuid, p_start date, p_discount numeric, p_include_admission boolean,
  p_paid numeric, p_mode text, p_note text)
returns public.memberships language plpgsql security definer set search_path = public as $$
declare
  v_m members%rowtype;
  v_p plans%rowtype;
  v_ms memberships%rowtype;
  v_end date;
begin
  select * into v_m from members where id = p_member;
  if not found or not is_gym_staff(v_m.gym_id) then raise exception 'Member not found'; end if;
  if not gym_is_live(v_m.gym_id) then
    raise exception 'SUBSCRIPTION_EXPIRED: Your GymBook plan has expired. Please renew.';
  end if;
  select * into v_p from plans where id = p_plan and gym_id = v_m.gym_id;
  if not found then raise exception 'Plan not found'; end if;
  if v_p.duration_unit = 'day' then
    v_end := p_start + (v_p.duration_value - 1);
  else
    v_end := (p_start + make_interval(months => v_p.duration_value))::date - 1;
  end if;
  insert into memberships (gym_id, member_id, plan_id, plan_name, start_date, end_date, price, admission_fee, discount)
    values (v_m.gym_id, v_m.id, v_p.id, v_p.name, p_start, v_end, v_p.price,
            case when p_include_admission then v_p.admission_fee else 0 end, coalesce(p_discount, 0))
    returning * into v_ms;
  if coalesce(p_paid, 0) > 0 then
    insert into payments (gym_id, member_id, membership_id, amount, mode, note)
      values (v_m.gym_id, v_m.id, v_ms.id, p_paid, coalesce(p_mode, 'cash'), p_note);
    select * into v_ms from memberships where id = v_ms.id;
  end if;
  return v_ms;
end $$;

create or replace function public.set_member_pin(p_member uuid, p_pin text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_gym uuid;
begin
  select gym_id into v_gym from members where id = p_member;
  if v_gym is null or not is_gym_staff(v_gym) then raise exception 'Member not found'; end if;
  if p_pin !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4 to 6 digits'; end if;
  insert into member_pins (member_id, pin_hash) values (p_member, crypt(p_pin, gen_salt('bf')))
    on conflict (member_id) do update set pin_hash = excluded.pin_hash, fail_count = 0, locked_until = null;
  delete from member_sessions where member_id = p_member;
end $$;

create or replace function public.member_has_pin(p_member uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from member_pins mp join members m on m.id = mp.member_id
                 where mp.member_id = p_member and is_gym_staff(m.gym_id));
$$;

create or replace function public.check_in_member(p_gym uuid, p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_m member_overview%rowtype;
  v_rows integer := 0;
begin
  if not is_gym_staff(p_gym) then raise exception 'Not allowed'; end if;
  select * into v_m from member_overview
    where gym_id = p_gym and (member_code = upper(btrim(p_code)) or phone = btrim(p_code)) limit 1;
  if not found then raise exception 'No member found with ID or phone "%"', p_code; end if;
  insert into attendance (gym_id, member_id, source) values (p_gym, v_m.id, 'staff')
    on conflict (member_id, check_date) do nothing;
  get diagnostics v_rows = row_count;
  return json_build_object('member_id', v_m.id, 'name', v_m.name, 'member_code', v_m.member_code,
    'status', v_m.status, 'end_date', v_m.end_date, 'due', v_m.total_due, 'photo_url', v_m.photo_url,
    'already', v_rows = 0);
end $$;

create or replace function public.dashboard_stats(p_gym uuid)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_month_start date := date_trunc('month', v_today)::date;
  r json;
begin
  if not is_gym_staff(p_gym) then raise exception 'Not allowed'; end if;
  select json_build_object(
    'total_members',  (select count(*) from member_overview where gym_id = p_gym and is_active),
    'active',         (select count(*) from member_overview where gym_id = p_gym and status in ('active','expiring')),
    'expiring',       (select count(*) from member_overview where gym_id = p_gym and status = 'expiring'),
    'expired',        (select count(*) from member_overview where gym_id = p_gym and status = 'expired'),
    'no_plan',        (select count(*) from member_overview where gym_id = p_gym and status = 'no_plan'),
    'today_checkins', (select count(*) from attendance where gym_id = p_gym and check_date = v_today),
    'month_revenue',  (select coalesce(sum(amount),0) from payments where gym_id = p_gym and (paid_on at time zone 'Asia/Kolkata')::date >= v_month_start),
    'today_revenue',  (select coalesce(sum(amount),0) from payments where gym_id = p_gym and (paid_on at time zone 'Asia/Kolkata')::date = v_today),
    'total_due',      (select coalesce(sum(total - amount_paid),0) from memberships where gym_id = p_gym and total > amount_paid),
    'new_this_month', (select count(*) from members where gym_id = p_gym and joined_on >= v_month_start),
    'revenue_6m', (
      select coalesce(json_agg(json_build_object('month', to_char(mo, 'Mon'), 'amount', amt) order by mo), '[]'::json) from (
        select mo, coalesce((select sum(amount) from payments p where p.gym_id = p_gym
               and date_trunc('month', p.paid_on at time zone 'Asia/Kolkata') = mo), 0) as amt
        from generate_series(date_trunc('month', v_today) - interval '5 months', date_trunc('month', v_today), interval '1 month') mo
      ) s)
  ) into r;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- RPCs — MEMBER PORTAL (no Supabase account needed: gym code + member ID + PIN)
-- ---------------------------------------------------------------------

create or replace function public.member_login(p_gym_code text, p_member_code text, p_pin text)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare
  v_gym gyms%rowtype;
  v_m members%rowtype;
  v_pin member_pins%rowtype;
  v_token text;
begin
  select * into v_gym from gyms where code = upper(btrim(p_gym_code));
  if not found then raise exception 'Gym code not found'; end if;
  select * into v_m from members where gym_id = v_gym.id and member_code = upper(btrim(p_member_code));
  if not found then raise exception 'Member ID or PIN is wrong'; end if;
  if not v_m.is_active then raise exception 'Your account is inactive. Please contact your gym.'; end if;
  select * into v_pin from member_pins where member_id = v_m.id;
  if not found then raise exception 'PIN not set yet. Ask your gym to set your portal PIN.'; end if;
  if v_pin.locked_until is not null and v_pin.locked_until > now() then
    raise exception 'Too many wrong attempts. Try again after 15 minutes.';
  end if;
  if crypt(p_pin, v_pin.pin_hash) <> v_pin.pin_hash then
    update member_pins set fail_count = fail_count + 1,
      locked_until = case when fail_count + 1 >= 5 then now() + interval '15 minutes' else null end
      where member_id = v_m.id;
    return json_build_object('error', 'Member ID or PIN is wrong');
  end if;
  update member_pins set fail_count = 0, locked_until = null where member_id = v_m.id;
  delete from member_sessions where expires_at < now();
  v_token := encode(gen_random_bytes(32), 'hex');
  insert into member_sessions (token, member_id, gym_id) values (v_token, v_m.id, v_gym.id);
  return json_build_object('token', v_token);
end $$;

create or replace function public._member_from_token(p_token text)
returns public.member_sessions language sql stable security definer set search_path = public as $$
  select * from member_sessions where token = p_token and expires_at > now();
$$;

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
    'checked_in_today', exists (select 1 from attendance where member_id = s.member_id
             and check_date = (now() at time zone 'Asia/Kolkata')::date)
  ) into r;
  return r;
end $$;

create or replace function public.member_self_checkin(p_token text)
returns json language plpgsql security definer set search_path = public as $$
declare
  s member_sessions%rowtype;
  v_status text;
begin
  s := _member_from_token(p_token);
  if s.token is null then raise exception 'SESSION_EXPIRED'; end if;
  select status into v_status from member_overview where id = s.member_id;
  if v_status not in ('active','expiring') then
    raise exception 'Your membership is not active. Please renew at the front desk.';
  end if;
  insert into attendance (gym_id, member_id, source) values (s.gym_id, s.member_id, 'self')
    on conflict (member_id, check_date) do nothing;
  return json_build_object('ok', true);
end $$;

create or replace function public.member_change_pin(p_token text, p_old text, p_new text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  s member_sessions%rowtype;
  v_hash text;
begin
  s := _member_from_token(p_token);
  if s.token is null then raise exception 'SESSION_EXPIRED'; end if;
  if p_new !~ '^[0-9]{4,6}$' then raise exception 'PIN must be 4 to 6 digits'; end if;
  select pin_hash into v_hash from member_pins where member_id = s.member_id;
  if v_hash is null or crypt(p_old, v_hash) <> v_hash then raise exception 'Old PIN is wrong'; end if;
  update member_pins set pin_hash = crypt(p_new, gen_salt('bf')) where member_id = s.member_id;
  delete from member_sessions where member_id = s.member_id and token <> p_token;
end $$;

create or replace function public.member_logout(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from member_sessions where token = p_token;
$$;

-- ---------------------------------------------------------------------
-- GRANTS
-- ---------------------------------------------------------------------

revoke execute on function public._member_from_token(text) from public, anon, authenticated;
revoke execute on function public.create_gym(text,text,text,text,text) from public, anon;
revoke execute on function public.add_membership(uuid,uuid,date,numeric,boolean,numeric,text,text) from public, anon;
revoke execute on function public.set_member_pin(uuid,text) from public, anon;
revoke execute on function public.check_in_member(uuid,text) from public, anon;
revoke execute on function public.dashboard_stats(uuid) from public, anon;
grant execute on function public.create_gym(text,text,text,text,text) to authenticated;
grant execute on function public.add_membership(uuid,uuid,date,numeric,boolean,numeric,text,text) to authenticated;
grant execute on function public.set_member_pin(uuid,text) to authenticated;
grant execute on function public.member_has_pin(uuid) to authenticated;
grant execute on function public.check_in_member(uuid,text) to authenticated;
grant execute on function public.dashboard_stats(uuid) to authenticated;
grant execute on function public.member_login(text,text,text) to anon, authenticated;
grant execute on function public.member_portal(text) to anon, authenticated;
grant execute on function public.member_self_checkin(text) to anon, authenticated;
grant execute on function public.member_change_pin(text,text,text) to anon, authenticated;
grant execute on function public.member_logout(text) to anon, authenticated;

-- Newer Supabase projects don't auto-grant table access to API roles
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.gyms, public.gym_staff, public.plans, public.members,
  public.memberships, public.payments, public.attendance, public.saas_payments
to authenticated;
grant select on public.member_overview to authenticated;
grant execute on function
  public.is_gym_staff(uuid), public.is_gym_owner(uuid),
  public.gym_is_live(uuid), public.tier_member_limit(text)
to authenticated, anon;
