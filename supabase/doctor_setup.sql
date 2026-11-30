-- ClinicDesk doctor authorization setup.
-- Run only after doctor@clinicdesk.in exists in Supabase Authentication.
-- This migration does not create or drop application tables.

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
    coalesce(
      nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
      split_part(coalesce(new.email, 'Patient'), '@', 1)
    ),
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

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Demote every existing doctor profile except the authorized account.
do $$
declare
  v_doctor_id uuid;
begin
  select u.id into v_doctor_id
  from auth.users u
  where lower(u.email) = 'doctor@clinicdesk.in'
  limit 1;

  if v_doctor_id is not null then
    update public.profiles
    set role = 'patient'
    where role = 'doctor'
      and id <> v_doctor_id;
  end if;
end;
$$;

-- Enforce at most one doctor profile at the database level.
create unique index if not exists profiles_one_doctor_uidx
  on public.profiles(role)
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
  where role = 'doctor'
    and id <> v_doctor_id;

  insert into public.profiles(id, full_name, phone, role)
  values (
    v_doctor_id,
    btrim(p_full_name),
    null,
    'doctor'
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    role = 'doctor';

  return v_doctor_id;
end;
$$;

revoke all on function public.provision_authorized_doctor(text) from public;
revoke all on function public.provision_authorized_doctor(text) from anon;
revoke all on function public.provision_authorized_doctor(text) from authenticated;

-- Ensure patients can never change their profile role to doctor.
drop policy if exists "profiles_patient_update" on public.profiles;
create policy "profiles_patient_update"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid() and role = 'patient');

-- Keep doctor profile management restricted to is_doctor().
drop policy if exists "profiles_doctor_manage" on public.profiles;
create policy "profiles_doctor_manage"
on public.profiles
for all
to authenticated
using (public.is_doctor())
with check (public.is_doctor());
