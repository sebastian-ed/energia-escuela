create extension if not exists pgcrypto;

create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level text,
  city text,
  public_contact_email text,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin','carga','consulta')),
  created_at timestamptz not null default now()
);

create table if not exists public.energy_surveys (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  location_type text not null,
  location_detail text,
  survey_date date not null,
  survey_time time not null,
  shift text not null check (shift in ('Mañana','Tarde','Vespertino')),
  total_lights integer not null default 0 check (total_lights >= 0),
  lights_on integer not null default 0 check (lights_on >= 0),
  equipment_in_use text[] not null default '{}',
  equipment_other_text text,
  people_present boolean not null,
  natural_light text not null check (natural_light in ('Suficiente','Insuficiente')),
  observations text,
  suggested_improvements text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint energy_surveys_lights_check check (lights_on <= total_lights),
  constraint energy_surveys_location_check check (location_type in ('Aula','Pasillo','Oficina','Biblioteca','Otro'))
);

create index if not exists idx_profiles_school_id on public.profiles(school_id);
create index if not exists idx_energy_surveys_school_id on public.energy_surveys(school_id);
create index if not exists idx_energy_surveys_survey_date on public.energy_surveys(survey_date desc);
create index if not exists idx_energy_surveys_location_type on public.energy_surveys(location_type);
create index if not exists idx_energy_surveys_shift on public.energy_surveys(shift);

create or replace function public.current_school_id()
returns uuid
language sql
stable
as $$
  select school_id from public.profiles where id = auth.uid()
$$;

create or replace function public.handle_new_user_school()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_school_id uuid;
  school_name text;
begin
  school_name := coalesce(new.raw_user_meta_data->>'school_name', 'Institución sin nombre');

  insert into public.schools (name)
  values (school_name)
  returning id into new_school_id;

  insert into public.profiles (id, school_id, role)
  values (new.id, new_school_id, 'admin');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user_school();

alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.energy_surveys enable row level security;

drop policy if exists "read own school" on public.schools;
create policy "read own school"
on public.schools
for select
using (id = public.current_school_id());

drop policy if exists "update own school admin" on public.schools;
create policy "update own school admin"
on public.schools
for update
using (
  id = public.current_school_id()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  )
)
with check (
  id = public.current_school_id()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  )
);

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile"
on public.profiles
for select
using (id = auth.uid());

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile"
on public.profiles
for update
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "select surveys own school" on public.energy_surveys;
create policy "select surveys own school"
on public.energy_surveys
for select
using (school_id = public.current_school_id());

drop policy if exists "insert surveys own school" on public.energy_surveys;
create policy "insert surveys own school"
on public.energy_surveys
for insert
with check (
  school_id = public.current_school_id()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','carga')
  )
);

drop policy if exists "update surveys own school" on public.energy_surveys;
create policy "update surveys own school"
on public.energy_surveys
for update
using (school_id = public.current_school_id())
with check (school_id = public.current_school_id());

drop policy if exists "delete surveys own school" on public.energy_surveys;
create policy "delete surveys own school"
on public.energy_surveys
for delete
using (
  school_id = public.current_school_id()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin','carga')
  )
);
