import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const allowedRoles = ['admin', 'docente', 'salud'];
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function temporaryPassword(length = 18) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const publishableKeysRaw = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  const secretKeysRaw = Deno.env.get('SUPABASE_SECRET_KEYS');
  let publishableDefault = '';
  let secretDefault = '';
  try { publishableDefault = publishableKeysRaw ? (JSON.parse(publishableKeysRaw).default || '') : ''; } catch {}
  try { secretDefault = secretKeysRaw ? (JSON.parse(secretKeysRaw).default || '') : ''; } catch {}
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || publishableDefault;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || secretDefault;
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Faltan variables internas de Supabase para ejecutar la administración de usuarios.' }, 500);
  }
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return json({ error: 'Debes iniciar sesión.' }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return json({ error: 'Sesión inválida o vencida. Vuelve a ingresar.' }, 401);

  const { data: callerProfile, error: profileError } = await adminClient
    .from('profiles').select('role,is_active').eq('id', authData.user.id).single();
  if (profileError || callerProfile?.role !== 'admin' || !callerProfile?.is_active) {
    return json({ error: 'No tienes permisos de administrador para realizar esta acción.' }, 403);
  }

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'La solicitud no contiene JSON válido.' }, 400); }
  const action = String(body.action || '');

  if (action === 'list') {
    const { data: authUsers, error: listError } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listError) return json({ error: listError.message }, 400);
    const { data: profiles, error: profilesError } = await adminClient.from('profiles').select('id,role,full_name,is_active,created_at');
    if (profilesError) return json({ error: profilesError.message }, 400);
    const byId = new Map((profiles || []).map((p) => [p.id, p]));
    const users = (authUsers?.users || []).map((u) => {
      const p = byId.get(u.id);
      return {
        id: u.id,
        email: u.email || '',
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
        full_name: p?.full_name || u.user_metadata?.full_name || '',
        role: p?.role || 'docente',
        is_active: p?.is_active ?? true,
      };
    });
    return json({ users });
  }

  if (action === 'create') {
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.full_name || '').trim();
    const role = String(body.role || 'docente');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Ingresa un correo electrónico válido.' }, 400);
    if (!fullName || fullName.length > 100) return json({ error: 'Ingresa un nombre válido (máximo 100 caracteres).' }, 400);
    if (!allowedRoles.includes(role)) return json({ error: 'El rol seleccionado no es válido.' }, 400);

    const password = temporaryPassword();
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, must_change_password: true },
    });
    if (error || !data.user) return json({ error: error?.message || 'No se pudo crear la cuenta.' }, 400);

    const { error: upsertError } = await adminClient.from('profiles').upsert({
      id: data.user.id, full_name: fullName, role, is_active: true,
    });
    if (upsertError) {
      await adminClient.auth.admin.deleteUser(data.user.id);
      return json({ error: `No se pudo guardar el perfil: ${upsertError.message}` }, 500);
    }
    return json({ user: { id: data.user.id, email }, temporary_password: password }, 201);
  }

  if (action === 'set_role') {
    const userId = String(body.user_id || '');
    const role = String(body.role || '');
    if (!userId || !allowedRoles.includes(role)) return json({ error: 'Usuario o rol no válido.' }, 400);
    if (userId === authData.user.id) return json({ error: 'No puedes cambiar tu propio rol desde esta pantalla.' }, 400);
    const { error } = await adminClient.from('profiles').update({ role }).eq('id', userId);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (action === 'set_active') {
    const userId = String(body.user_id || '');
    const isActive = body.is_active === true;
    if (!userId) return json({ error: 'Falta el identificador del usuario.' }, 400);
    if (userId === authData.user.id) return json({ error: 'No puedes desactivar tu propia cuenta.' }, 400);
    const { error } = await adminClient.from('profiles').update({ is_active: isActive }).eq('id', userId);
    if (error) return json({ error: error.message }, 400);
    const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(userId, {
      ban_duration: isActive ? 'none' : '876000h',
    });
    if (authUpdateError) {
      await adminClient.from('profiles').update({ is_active: !isActive }).eq('id', userId);
      return json({ error: authUpdateError.message }, 400);
    }
    return json({ ok: true });
  }

  if (action === 'reset_password') {
    const userId = String(body.user_id || '');
    if (!userId) return json({ error: 'Falta el identificador del usuario.' }, 400);
    const { data: target, error: getError } = await adminClient.auth.admin.getUserById(userId);
    if (getError || !target.user) return json({ error: getError?.message || 'No se encontró el usuario.' }, 404);
    const password = temporaryPassword();
    const metadata = { ...(target.user.user_metadata || {}), must_change_password: true };
    const { error } = await adminClient.auth.admin.updateUserById(userId, {
      password,
      user_metadata: metadata,
    });
    if (error) return json({ error: error.message }, 400);
    return json({ email: target.user.email || '', temporary_password: password });
  }

  return json({ error: 'Acción no reconocida.' }, 400);
});
