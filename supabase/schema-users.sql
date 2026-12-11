-- HÉROE DEL HIERRO · Actualización para gestión segura de usuarios
-- Ejecutar UNA VEZ en Supabase > SQL Editor.
-- Antes de ejecutar: crea tu propia cuenta de acceso e inicia sesión al menos una vez.

-- 1. Extender perfiles y roles.
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists is_active boolean not null default true;
alter table public.profiles alter column is_active set default true;
alter table public.profiles drop constraint if exists profiles_role_check;
-- Si se probó una versión anterior con rol padre, lo normalizamos antes de restringir roles.
update public.profiles set role = 'docente' where role not in ('admin','docente','salud');
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin','docente','salud'));

-- 2. Mantener el perfil sincronizado cuando se crea una cuenta desde Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name, is_active)
  values (
    new.id,
    'docente',
    nullif(new.raw_user_meta_data->>'full_name',''),
    true
  )
  on conflict (id) do update
    set full_name = coalesce(excluded.full_name, public.profiles.full_name);
  return new;
end;
$$;

-- 3. Asegurar que las cuentas que ya existían tengan un perfil.
insert into public.profiles (id, role, full_name, is_active)
select u.id, 'docente', nullif(u.raw_user_meta_data->>'full_name',''), true
from auth.users u
on conflict (id) do update
set full_name = coalesce(public.profiles.full_name, excluded.full_name);

-- 4. Políticas de datos por rol.
-- Docentes trabajan con los registros que crean.
-- Administradores y personal de salud pueden consultar el conjunto de registros
-- del proyecto institucional. Las escrituras quedan auditadas por created_by.

drop policy if exists "students owner access" on public.students;
drop policy if exists "students_select_scope" on public.students;
drop policy if exists "students_insert_own" on public.students;
drop policy if exists "students_update_own" on public.students;
drop policy if exists "students_delete_own" on public.students;

create policy "students_select_scope" on public.students for select to authenticated
using (
  created_by = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin','salud') and p.is_active = true
  )
);
create policy "students_insert_own" on public.students for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin','docente','salud') and p.is_active = true
  )
);
create policy "students_update_own" on public.students for update to authenticated
using (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true))
with check (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true));
create policy "students_delete_own" on public.students for delete to authenticated
using (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true));

drop policy if exists "evaluations owner access" on public.evaluations;
drop policy if exists "evaluations_select_scope" on public.evaluations;
drop policy if exists "evaluations_insert_allowed" on public.evaluations;
drop policy if exists "evaluations_update_own" on public.evaluations;
drop policy if exists "evaluations_delete_own" on public.evaluations;

create policy "evaluations_select_scope" on public.evaluations for select to authenticated
using (
  created_by = auth.uid()
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('admin','salud') and p.is_active = true
  )
);
create policy "evaluations_insert_allowed" on public.evaluations for insert to authenticated
with check (
  created_by = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true)
  and exists (select 1 from public.students s where s.id = student_id)
);
create policy "evaluations_update_own" on public.evaluations for update to authenticated
using (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true))
with check (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true) and exists (select 1 from public.students s where s.id = student_id));
create policy "evaluations_delete_own" on public.evaluations for delete to authenticated
using (created_by = auth.uid() and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active = true));

-- 5. Asegurar que los usuarios solo lean su propio perfil desde el navegador.
alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
drop policy if exists "profile read own" on public.profiles;
create policy "profile read own" on public.profiles for select to authenticated
using (id = auth.uid());

-- 6. Convertir TU cuenta actual en administrador.
-- Reemplaza el correo por el correo con el que inicias sesión en la aplicación.
-- Ejecuta esta sentencia por separado después de revisar el correo:
-- update public.profiles p set role='admin'
-- from auth.users u where p.id=u.id and lower(u.email)=lower('TU_CORREO@EJEMPLO.COM');
