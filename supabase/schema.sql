create extension if not exists pgcrypto;

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{10,14}$'),
  email text check (email is null or email ~* '^[^ ]+@[^ ]+\.[^ ]+$'),
  age integer not null check (age between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete restrict,
  appointment_date date not null,
  appointment_time time not null,
  reason text not null check (char_length(reason) between 2 and 200),
  notes text,
  status text not null default 'pending' check (status in ('pending','confirmed','completed','cancelled','rejected')),
  priority text not null default 'normal' check (priority in ('urgent','high','normal')),
  booking_reference text unique,
  created_at timestamptz not null default now(),
  unique (appointment_date, appointment_time)
);

create table if not exists public.doctor_availability (
  id uuid primary key default gen_random_uuid(),
  day_of_week integer not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  slot_duration integer not null default 30 check (slot_duration between 5 and 240),
  is_available boolean not null default true,
  check (end_time > start_time),
  unique (day_of_week)
);

create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  blocked_date date not null unique,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists appointments_date_time_idx on public.appointments (appointment_date, appointment_time);
create index if not exists appointments_status_idx on public.appointments (status);
create index if not exists appointments_priority_idx on public.appointments (priority);
create index if not exists patients_phone_idx on public.patients (phone);

alter table public.patients enable row level security;
alter table public.appointments enable row level security;
alter table public.doctor_availability enable row level security;
alter table public.blocked_dates enable row level security;

create or replace function public.is_doctor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users where auth.users.id = auth.uid());
$$;

create policy "doctor manages patients" on public.patients for all to authenticated using (public.is_doctor()) with check (public.is_doctor());
create policy "doctor manages appointments" on public.appointments for all to authenticated using (public.is_doctor()) with check (public.is_doctor());
create policy "doctor manages availability" on public.doctor_availability for all to authenticated using (public.is_doctor()) with check (public.is_doctor());
create policy "doctor manages blocked dates" on public.blocked_dates for all to authenticated using (public.is_doctor()) with check (public.is_doctor());
create policy "public reads availability" on public.doctor_availability for select to anon using (is_available = true);
create policy "public reads blocked dates" on public.blocked_dates for select to anon using (true);

create or replace function public.book_appointment(
  p_full_name text, p_phone text, p_email text, p_age integer,
  p_appointment_date date, p_appointment_time time,
  p_reason text, p_notes text default null
) returns table (id uuid, booking_reference text)
language plpgsql security definer set search_path = public as $$
declare v_patient uuid; v_reference text; v_day integer;
begin
  if char_length(trim(p_full_name)) < 2 or p_age < 1 or p_age > 120 then raise exception 'Invalid patient details'; end;
  if p_phone !~ '^\+?[0-9]{10,14}$' then raise exception 'Invalid phone number'; end;
  if p_appointment_date <= current_date then raise exception 'Appointment date must be in the future'; end;
  if exists (select 1 from public.blocked_dates b where b.blocked_date=p_appointment_date) then raise exception 'This date is unavailable'; end;
  v_day := extract(dow from p_appointment_date)::integer;
  if not exists (select 1 from public.doctor_availability d where d.day_of_week=v_day and d.is_available and p_appointment_time >= d.start_time and p_appointment_time < d.end_time) then raise exception 'This time is unavailable'; end;
  insert into public.patients(full_name,phone,email,age)
  values (trim(p_full_name), regexp_replace(p_phone,'\s','','g'), nullif(trim(p_email),''),p_age)
  returning public.patients.id into v_patient;
  v_reference := 'CD-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  begin
    insert into public.appointments(patient_id,appointment_date,appointment_time,reason,notes,booking_reference)
    values(v_patient,p_appointment_date,p_appointment_time,trim(p_reason),nullif(trim(p_notes),''),v_reference)
    returning public.appointments.id,public.appointments.booking_reference into id,booking_reference;
  exception when unique_violation then raise exception 'That appointment time was just booked'; end;
  return next;
end;
$$;

revoke all on function public.book_appointment(text,text,text,integer,date,time,text,text) from public;
grant execute on function public.book_appointment(text,text,text,integer,date,time,text,text) to anon,authenticated;

create or replace function public.lookup_appointment(p_reference text,p_phone text)
returns table(id uuid,full_name text,appointment_date date,appointment_time time,reason text,status text)
language sql security definer set search_path=public as $$
  select a.id,p.full_name,a.appointment_date,a.appointment_time,a.reason,a.status
  from public.appointments a join public.patients p on p.id=a.patient_id
  where upper(a.booking_reference)=upper(trim(p_reference))
    and regexp_replace(p.phone,'\s','','g')=regexp_replace(trim(p_phone),'\s','','g')
  limit 1;
$$;

revoke all on function public.lookup_appointment(text,text) from public;
grant execute on function public.lookup_appointment(text,text) to anon,authenticated;
