-- HÉROE DEL HIERRO · Historial de evaluaciones e inclusión de eliminación de estudiantes
-- Ejecutar UNA SOLA VEZ en Supabase > SQL Editor, después de schema.sql y schema-users.sql.
-- No elimina ni reemplaza estudiantes ni evaluaciones existentes.

-- 1. Guardar las indicaciones y la fotografía/nombre de las recetas sugeridas en cada evaluación.
alter table public.evaluations
  add column if not exists indications text;

alter table public.evaluations
  add column if not exists recommended_recipes jsonb not null default '[]'::jsonb;

-- Completar registros antiguos para que también puedan consultarse en el historial.
update public.evaluations
set indications = case level
  when 'green' then 'Continuar con el seguimiento habitual, reforzar hábitos saludables y mantener la observación escolar.'
  when 'yellow' then 'Registrar las observaciones durante la semana, informar al apoderado y sugerir una evaluación preventiva en el establecimiento de salud.'
  when 'red' then 'Contactar al apoderado el mismo día y priorizar la evaluación en un establecimiento de salud. No retrasar la atención por probar recetas o cambios alimentarios.'
  else 'Mantener el seguimiento correspondiente.'
end
where indications is null;

update public.evaluations
set recommended_recipes = case level
  when 'yellow' then jsonb_build_array(
    jsonb_build_object('name','Guiso de lentejas con verduras','image','assets/recipes/Guiso de lentejas con verduras.jpeg','desc','Lentejas cocidas con zanahoria, tomate y verduras de temporada.'),
    jsonb_build_object('name','Tortilla de sangrecita','image','assets/recipes/Tortilla de sangrecita.jpeg','desc','Preparación bien cocida con sangrecita, huevo y verduras picadas.'),
    jsonb_build_object('name','Ensalada tibia de frejoles','image','assets/recipes/Ensalada tibia de frejoles.jpeg','desc','Frejoles cocidos con tomate, pimiento y limón.')
  )
  when 'green' then jsonb_build_array(
    jsonb_build_object('name','Quinua con carne y verduras','image','assets/recipes/Quinua con carne y verduras.jpeg','desc','Quinua cocida acompañada de carne bien cocida y verduras de temporada.'),
    jsonb_build_object('name','Guiso de lentejas con verduras','image','assets/recipes/Guiso de lentejas con verduras.jpeg','desc','Lentejas cocidas con zanahoria, tomate y verduras de temporada.'),
    jsonb_build_object('name','Picante suave de sangrecita','image','assets/recipes/Picante suave de sangrecita.jpeg','desc','Sangrecita bien cocida con papa y verduras.')
  )
  else '[]'::jsonb
end
where recommended_recipes = '[]'::jsonb;

-- 2. Permitir que cada usuario elimine los estudiantes que registró.
-- El administrador activo también puede eliminar cualquier estudiante.
-- La eliminación de un estudiante elimina automáticamente sus evaluaciones asociadas
-- por la regla ON DELETE CASCADE ya definida en la tabla evaluations.
drop policy if exists "students_delete_own" on public.students;
drop policy if exists "students_delete_owner_or_admin" on public.students;

grant delete on public.students to authenticated;

create policy "students_delete_owner_or_admin" on public.students
for delete to authenticated
using (
  (
    created_by = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_active = true
    )
  )
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.is_active = true
  )
);

-- 3. Verificación rápida de la actualización.
select
  count(*) as total_evaluaciones,
  count(*) filter (where indications is not null) as evaluaciones_con_indicaciones,
  count(*) filter (where jsonb_array_length(recommended_recipes) > 0) as evaluaciones_con_recetas
from public.evaluations;
