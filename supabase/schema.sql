-- HÉROE DEL HIERRO · Esquema inicial para Supabase
-- Ejecutar en Supabase > SQL Editor. Usar datos ficticios durante la demostración.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'docente' check (role in ('docente','salud','admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, role) values (new.id, 'docente') on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  age int not null check (age between 5 and 10),
  grade text not null,
  school text,
  guardian_name text,
  guardian_phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tired_quickly boolean not null default false,
  sleepy boolean not null default false,
  concentration boolean not null default false,
  rejects_iron_food boolean not null default false,
  marked_pallor boolean not null default false,
  dizziness boolean not null default false,
  frequent_headache boolean not null default false,
  persistent_low_energy boolean not null default false,
  level text not null check (level in ('green','yellow','red')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists students_created_by_idx on public.students(created_by);
create index if not exists evaluations_student_created_idx on public.evaluations(student_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.evaluations enable row level security;

-- Permisos de tabla para usuarios autenticados; RLS limita las filas visibles/modificables.
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.evaluations to authenticated;

drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select to authenticated using (id = auth.uid());
-- El rol no se puede modificar desde el navegador; así un usuario no puede autoasignarse permisos.

drop policy if exists "students owner access" on public.students;
create policy "students owner access" on public.students for all to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists "evaluations owner access" on public.evaluations;
create policy "evaluations owner access" on public.evaluations for all to authenticated
using (created_by = auth.uid() and exists (select 1 from public.students s where s.id = student_id and s.created_by = auth.uid()))
with check (created_by = auth.uid() and exists (select 1 from public.students s where s.id = student_id and s.created_by = auth.uid()));

-- Habilitar Realtime para que el panel reciba cambios sin recargar.
do $$ begin
  alter publication supabase_realtime add table public.students;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.evaluations;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
