create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  phone text,
  role text not null default 'patient' check (role in ('patient', 'doctor')),
  created_at timestamptz not null default now()
);

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  age integer,
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  booking_reference text,
  patient_id uuid references auth.users(id) on delete set null,
  patient_name text,
  patient_phone text,
  patient_email text,
  age integer check (age is null or age between 1 and 120),
  appointment_date date not null,
  appointment_time time not null,
  reason text not null,
  notes text,
  status text not null default 'pending' check (status in ('pending','confirmed','completed','rejected','cancelled')),
  priority text not null default 'normal' check (priority in ('urgent','high','normal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(btrim(reason)) between 2 and 200)
);

alter table public.appointments add column if not exists booking_reference text;
alter table public.appointments add column if not exists patient_name text;
alter table public.appointments add column if not exists patient_phone text;
alter table public.appointments add column if not exists patient_email text;
alter table public.appointments add column if not exists age integer;
alter table public.appointments add column if not exists updated_at timestamptz not null default now();
alter table public.appointments alter column patient_id drop not null;

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'appointments_patient_id_fkey'
      and conrelid = 'public.appointments'::regclass
  ) then
    alter table public.appointments drop constraint appointments_patient_id_fkey;
  end if;
exception when undefined_table then null;
end $$;

alter table public.appointments
  add constraint appointments_patient_id_fkey
  foreign key (patient_id) references auth.users(id) on delete set null;

create unique index if not exists appointments_booking_reference_uidx
  on public.appointments (booking_reference)
  where booking_reference is not null;

create unique index if not exists appointments_slot_uidx
  on public.appointments (appointment_date, appointment_time)
  where status not in ('cancelled', 'rejected');

create index if not exists appointments_patient_idx on public.appointments(patient_id);
create index if not exists appointments_date_idx on public.appointments(appointment_date);
create index if not exists appointments_status_idx on public.appointments(status);
create index if not exists appointments_priority_idx on public.appointments(priority);

create table if not exists public.doctor_availability (
  id uuid primary key default gen_random_uuid(),
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  slot_duration integer not null default 30 check (slot_duration between 5 and 240),
  is_available boolean not null default true,
  unique(day_of_week),
  check (end_time > start_time)
);

create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  reason text,
  created_at timestamptz not null default now()
);

-- Safely support a legacy blocked_dates.blocked_date column, if it exists.
-- blocked_date is never referenced statically outside this dynamic block.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'blocked_dates'
      and column_name = 'blocked_date'
  ) then
    execute 'alter table public.blocked_dates add column if not exists date date';
    execute 'update public.blocked_dates set date = blocked_date where date is null';
    execute 'delete from public.blocked_dates where date is null';
  end if;
end;
$$;

alter table public.blocked_dates alter column date set not null;
create unique index if not exists blocked_dates_date_uidx
  on public.blocked_dates(date);

create table if not exists public.reschedule_requests (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  requested_date date not null,
  requested_time time not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists reschedule_appointment_idx on public.reschedule_requests(appointment_id);
create index if not exists reschedule_status_idx on public.reschedule_requests(status);

create or replace function public.is_doctor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = auth.uid()
      and p.role = 'doctor'
      and lower(u.email) = 'doctor@clinicdesk.in'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, full_name, phone, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(coalesce(new.email, 'Patient'), '@', 1)),
    nullif(new.raw_user_meta_data->>'phone', ''),
    'patient'
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    role = 'patient';
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists appointments_updated_at on public.appointments;
create trigger appointments_updated_at
before update on public.appointments
for each row execute function public.update_updated_at();

alter table public.profiles enable row level security;
alter table public.appointments enable row level security;
alter table public.doctor_availability enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.reschedule_requests enable row level security;

do $$
declare
  policy_name text;
  table_name text;
begin
  for policy_name, table_name in
    values
      ('profiles_patient_select', 'profiles'),
      ('profiles_patient_update', 'profiles'),
      ('profiles_doctor_manage', 'profiles'),
      ('public_availability_read', 'doctor_availability'),
      ('doctor_availability_manage', 'doctor_availability'),
      ('public_blocked_dates_read', 'blocked_dates'),
      ('doctor_blocked_dates_manage', 'blocked_dates'),
      ('patients_read_own_appointments', 'appointments'),
      ('doctor_manage_appointments', 'appointments'),
      ('patients_read_own_reschedule_requests', 'reschedule_requests'),
      ('patients_create_reschedule_requests', 'reschedule_requests'),
      ('doctor_manage_reschedule_requests', 'reschedule_requests')
  loop
    execute format('drop policy if exists %I on public.%I', policy_name, table_name);
  end loop;
end;
$$;

create policy "profiles_patient_select" on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_doctor());

create policy "profiles_patient_update" on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid() and role = 'patient');

create policy "profiles_doctor_manage" on public.profiles
for all to authenticated
using (public.is_doctor())
with check (public.is_doctor());

create policy "public_availability_read" on public.doctor_availability
for select to anon, authenticated using (is_available = true);

create policy "doctor_availability_manage" on public.doctor_availability
for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

create policy "public_blocked_dates_read" on public.blocked_dates
for select to anon, authenticated using (true);

create policy "doctor_blocked_dates_manage" on public.blocked_dates
for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

create policy "patients_read_own_appointments" on public.appointments
for select to authenticated
using (patient_id = auth.uid() or public.is_doctor());

create policy "doctor_manage_appointments" on public.appointments
for all to authenticated
using (public.is_doctor()) with check (public.is_doctor());

create policy "patients_read_own_reschedule_requests" on public.reschedule_requests
for select to authenticated
using (
  exists (
    select 1 from public.appointments a
    where a.id = reschedule_requests.appointment_id
      and (a.patient_id = auth.uid() or public.is_doctor())
  )
);

create policy "patients_create_reschedule_requests" on public.reschedule_requests
for insert to authenticated
with check (
  exists (
    select 1 from public.appointments a
    where a.id = appointment_id and a.patient_id = auth.uid()
  )
);

create policy "doctor_manage_reschedule_requests" on public.reschedule_requests
for all to authenticated
using (public.is_doctor()) with check (public.is_doctor());

create unique index if not exists profiles_one_doctor_uidx
  on public.profiles ((role))
  where role = 'doctor';

create or replace function public.provision_authorized_doctor(p_full_name text default 'Clinic Doctor')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_doctor_id uuid;
begin
  select u.id into v_doctor_id
  from auth.users u
  where lower(u.email) = 'doctor@clinicdesk.in'
  limit 1;

  if v_doctor_id is null then
    raise exception 'Create doctor@clinicdesk.in in Supabase Authentication first';
  end if;

  update public.profiles
  set role = 'patient'
  where role = 'doctor' and id <> v_doctor_id;

  insert into public.profiles(id, full_name, phone, role)
  values (v_doctor_id, btrim(p_full_name), null, 'doctor')
  on conflict (id) do update
  set full_name = excluded.full_name,
      role = 'doctor';

  return v_doctor_id;
end;
$$;

revoke all on function public.provision_authorized_doctor(text) from public;
revoke all on function public.provision_authorized_doctor(text) from anon;
revoke all on function public.provision_authorized_doctor(text) from authenticated;

create or replace function public.book_appointment(
  p_full_name text,
  p_phone text,
  p_email text,
  p_age integer,
  p_appointment_date date,
  p_appointment_time time,
  p_reason text,
  p_notes text default null
)
returns table(id uuid, booking_reference text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reference text;
  v_patient_id uuid;
begin
  if btrim(coalesce(p_full_name, '')) = '' or p_age < 1 or p_age > 120 then
    raise exception 'Invalid patient details';
  end if;
  if coalesce(p_phone, '') !~ '^\+?[0-9]{10,14}$' then
    raise exception 'Invalid phone number';
  end if;
  if p_appointment_date <= current_date then
    raise exception 'Appointment date must be in the future';
  end if;
  if exists (select 1 from public.blocked_dates b where b.date = p_appointment_date) then
    raise exception 'This date is unavailable';
  end if;
  if not exists (
    select 1
    from public.get_available_slots(p_appointment_date) s
    where s.slot_time = p_appointment_time
  ) then
    raise exception 'This time is unavailable';
  end if;

  v_patient_id := auth.uid();
  v_reference := 'CD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  begin
    insert into public.appointments(
      booking_reference, patient_id, patient_name, patient_phone, patient_email,
      age, appointment_date, appointment_time, reason, notes,
      status, priority
    ) values (
      v_reference, v_patient_id, btrim(p_full_name), regexp_replace(p_phone, '\s', '', 'g'),
      nullif(btrim(coalesce(p_email, '')), ''), p_age,
      p_appointment_date, p_appointment_time, btrim(p_reason), nullif(btrim(coalesce(p_notes, '')), ''),
      'pending', 'normal'
    )
    returning public.appointments.id, public.appointments.booking_reference into id, booking_reference;
  exception when unique_violation then
    raise exception 'That appointment time was just booked';
  end;

  return next;
end;
$$;

revoke all on function public.book_appointment(text,text,text,integer,date,time,text,text) from public;
grant execute on function public.book_appointment(text,text,text,integer,date,time,text,text) to anon, authenticated;

create or replace function public.lookup_appointment(p_reference text, p_phone text)
returns table(
  id uuid,
  full_name text,
  appointment_date date,
  appointment_time time,
  reason text,
  status text,
  priority text,
  booking_reference text
)
language sql
security definer
set search_path = public
as $$
  select a.id, a.patient_name, a.appointment_date, a.appointment_time,
         a.reason, a.status, a.priority, a.booking_reference
  from public.appointments a
  where upper(a.booking_reference) = upper(btrim(p_reference))
    and regexp_replace(a.patient_phone, '\s', '', 'g') = regexp_replace(btrim(p_phone), '\s', '', 'g')
  limit 1;
$$;

revoke all on function public.lookup_appointment(text,text) from public;
grant execute on function public.lookup_appointment(text,text) to anon, authenticated;

create or replace function public.request_appointment_cancellation(p_appointment_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.appointments
  set notes = concat_ws(E'\n', nullif(notes, ''), 'Cancellation requested by patient.')
  where id = p_appointment_id and patient_id = auth.uid() and status not in ('cancelled','rejected','completed');
  return found;
end;
$$;

revoke all on function public.request_appointment_cancellation(uuid) from public;
grant execute on function public.request_appointment_cancellation(uuid) to authenticated;

create or replace function public.get_available_slots(p_date date)
returns table(slot_time time)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_availability record;
  v_slot time;
begin
  if p_date <= current_date then
    return;
  end if;

  if exists (
    select 1 from public.blocked_dates b
    where b.date = p_date
  ) then
    return;
  end if;

  for v_availability in
    select d.start_time, d.end_time, d.slot_duration
    from public.doctor_availability d
    where d.day_of_week = extract(dow from p_date)::integer
      and d.is_available = true
  loop
    for v_slot in
      select generated_slot::time
      from generate_series(
        v_availability.start_time::timestamp,
        (v_availability.end_time - make_interval(mins => v_availability.slot_duration))::timestamp,
        make_interval(mins => v_availability.slot_duration)
      ) generated_slot
    loop
      if not exists (
        select 1
        from public.appointments a
        where a.appointment_date = p_date
          and a.appointment_time = v_slot
          and a.status not in ('cancelled', 'rejected')
      ) then
        slot_time := v_slot;
        return next;
      end if;
    end loop;
  end loop;
end;
$$;

revoke all on function public.get_available_slots(date) from public;
grant execute on function public.get_available_slots(date) to anon, authenticated;
