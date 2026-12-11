-- Ejecuta este bloque UNA SOLA VEZ después de crear tu primer usuario en Supabase Auth.
-- Reemplaza el correo por el correo exacto de tu cuenta administradora.
update public.profiles p
set role = 'admin',
    full_name = coalesce(nullif(p.full_name, ''), nullif(u.raw_user_meta_data->>'full_name', ''), 'Administrador'),
    is_active = true
from auth.users u
where p.id = u.id
  and lower(u.email) = lower('TU_CORREO_ADMIN@EJEMPLO.COM');

-- Verifica que el cambio se aplicó:
select u.email, p.role, p.full_name, p.is_active
from auth.users u
join public.profiles p on p.id = u.id
where lower(u.email) = lower('TU_CORREO_ADMIN@EJEMPLO.COM');
