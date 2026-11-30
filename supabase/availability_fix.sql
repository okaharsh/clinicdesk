-- ClinicDesk availability migration
-- Applies public.get_available_slots(p_date date) exactly as called by the frontend.
-- Run in Supabase SQL Editor only; this migration does not execute automatically.

create or replace function public.get_available_slots(p_date date)
returns table(slot_time time)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date;
  v_now time;
  v_availability record;
  v_slot time;
begin
  v_today := ((now() at time zone 'Asia/Kolkata'))::date;
  v_now := ((now() at time zone 'Asia/Kolkata'))::time;

  if p_date is null or p_date < v_today then
    return;
  end if;

  if exists (
    select 1
    from public.blocked_dates b
    where b.date = p_date
  ) then
    return;
  end if;

  for v_availability in
    select d.start_time,
           d.end_time,
           d.slot_duration
    from public.doctor_availability d
    where d.day_of_week = extract(dow from p_date)::integer
      and d.is_available = true
      and d.start_time < d.end_time
      and d.slot_duration between 5 and 240
  loop
    v_slot := v_availability.start_time;

    while v_slot < v_availability.end_time loop
      if v_slot + make_interval(mins => v_availability.slot_duration) <= v_availability.end_time
      then
        if p_date > v_today
           or (p_date = v_today and v_slot > v_now)
        then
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
        end if;
      end if;

      v_slot := v_slot + make_interval(mins => v_availability.slot_duration);
    end loop;
  end loop;

  return;
end;
$$;

revoke all on function public.get_available_slots(date) from public;
revoke all on function public.get_available_slots(date) from anon;
revoke all on function public.get_available_slots(date) from authenticated;
grant execute on function public.get_available_slots(date) to anon, authenticated;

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
set search_path = public, pg_temp
as $$
declare
  v_today date;
  v_now time;
  v_reference text;
  v_patient_id uuid;
begin
  v_today := ((now() at time zone 'Asia/Kolkata'))::date;
  v_now := ((now() at time zone 'Asia/Kolkata'))::time;

  if btrim(coalesce(p_full_name, '')) = '' or p_age < 1 or p_age > 120 then
    raise exception 'Invalid patient details';
  end if;

  if coalesce(p_phone, '') !~ '^\+?[0-9]{10,14}$' then
    raise exception 'Invalid phone number';
  end if;

  if p_appointment_date is null or p_appointment_date < v_today then
    raise exception 'Appointment date must be today or in the future';
  end if;

  if p_appointment_date = v_today and p_appointment_time <= v_now then
    raise exception 'This time has already passed';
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
      booking_reference,
      patient_id,
      patient_name,
      patient_phone,
      patient_email,
      age,
      appointment_date,
      appointment_time,
      reason,
      notes,
      status,
      priority
    ) values (
      v_reference,
      v_patient_id,
      btrim(p_full_name),
      regexp_replace(p_phone, '\s', '', 'g'),
      nullif(btrim(coalesce(p_email, '')), ''),
      p_age,
      p_appointment_date,
      p_appointment_time,
      btrim(p_reason),
      nullif(btrim(coalesce(p_notes, '')), ''),
      'pending',
      'normal'
    )
    returning public.appointments.id,
              public.appointments.booking_reference
      into id, booking_reference;
  exception when unique_violation then
    raise exception 'That appointment time was just booked';
  end;

  return next;
end;
$$;

revoke all on function public.book_appointment(text,text,text,integer,date,time,text,text) from public;
revoke all on function public.book_appointment(text,text,text,integer,date,time,text,text) from anon;
revoke all on function public.book_appointment(text,text,text,integer,date,time,text,text) from authenticated;
grant execute on function public.book_appointment(text,text,text,integer,date,time,text,text) to anon, authenticated;

notify pgrst, 'reload schema';

-- Optional approved schedule configuration.
-- Run this statement separately only after the doctor approves these hours.
-- It does not run automatically as part of the RPC migration above.
--
-- insert into public.doctor_availability (
--   day_of_week,
--   start_time,
--   end_time,
--   slot_duration,
--   is_available
-- ) values
--   (1, '09:00:00', '18:00:00', 30, true),
--   (2, '09:00:00', '18:00:00', 30, true),
--   (3, '09:00:00', '18:00:00', 30, true),
--   (4, '09:00:00', '18:00:00', 30, true),
--   (5, '09:00:00', '18:00:00', 30, true),
--   (6, '09:00:00', '18:00:00', 30, true),
--   (0, '09:00:00', '18:00:00', 30, false)
-- on conflict (day_of_week) do update set
--   start_time = excluded.start_time,
--   end_time = excluded.end_time,
--   slot_duration = excluded.slot_duration,
--   is_available = excluded.is_available;
