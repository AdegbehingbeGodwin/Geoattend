create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key,
  full_name text not null,
  email text not null unique,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  latitude double precision not null,
  longitude double precision not null,
  radius integer not null check (radius > 0),
  active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  location_id uuid not null references public.locations(id),
  latitude double precision not null,
  longitude double precision not null,
  accuracy double precision not null,
  distance_from_location double precision not null,
  status text not null check (status in ('present', 'rejected_accuracy', 'rejected_distance', 'rejected_window', 'duplicate')),
  device_info text,
  created_at timestamptz not null default now()
);

create table if not exists public.attendance_settings (
  id text primary key default 'default',
  start_time text not null default '08:00',
  end_time text not null default '16:00',
  timezone text not null default 'Africa/Lagos',
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.attendance_settings (id, start_time, end_time, timezone, active)
values ('default', '08:00', '16:00', 'Africa/Lagos', true)
on conflict (id) do nothing;

create unique index if not exists attendance_one_present_per_day
  on public.attendance (user_id, location_id, ((created_at at time zone 'UTC')::date))
  where status = 'present';

create or replace view public.attendance_with_details as
select
  attendance.id,
  attendance.user_id,
  profiles.full_name as user_name,
  attendance.location_id,
  locations.name as location_name,
  attendance.latitude,
  attendance.longitude,
  attendance.accuracy,
  attendance.distance_from_location,
  attendance.status,
  attendance.device_info,
  attendance.created_at
from public.attendance
join public.profiles on profiles.id = attendance.user_id
join public.locations on locations.id = attendance.location_id;

alter table public.profiles enable row level security;
alter table public.locations enable row level security;
alter table public.attendance enable row level security;
alter table public.attendance_settings enable row level security;

create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (
    auth.uid() = id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

create policy "locations_select_authenticated"
  on public.locations for select
  using (auth.role() = 'authenticated');

create policy "locations_admin_write"
  on public.locations for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "attendance_select_own_or_admin"
  on public.attendance for select
  using (
    auth.uid() = user_id
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

create policy "attendance_insert_own"
  on public.attendance for insert
  with check (auth.uid() = user_id);

create policy "attendance_settings_select_authenticated"
  on public.attendance_settings for select
  using (auth.role() = 'authenticated');

create policy "attendance_settings_admin_write"
  on public.attendance_settings for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
