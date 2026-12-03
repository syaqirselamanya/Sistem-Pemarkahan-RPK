import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserProfile } from '../../src/types/auth';

export interface PagesEnv {
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

export interface PagesContext {
  request: Request;
  env: PagesEnv;
  params: Record<string, string | string[]>;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function getAdminClientFromEnv(env: PagesEnv): SupabaseClient | null {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function authenticateAdminOrOwner(
  request: Request,
  env: PagesEnv,
): Promise<
  | { ok: true; adminClient: SupabaseClient; caller: UserProfile }
  | { ok: false; response: Response }
> {
  const adminClient = getAdminClientFromEnv(env);
  if (!adminClient) {
    return {
      ok: false,
      response: jsonResponse(
        {
          error:
            'Kunci pelayan SUPABASE_SERVICE_ROLE_KEY belum ditetapkan pada persekitaran pelayan.',
        },
        503,
      ),
    };
  }

  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!token) {
    return {
      ok: false,
      response: jsonResponse({ error: 'Token pengesahan diperlukan.' }, 401),
    };
  }

  const { data: userData, error: userErr } =
    await adminClient.auth.getUser(token);
  if (userErr || !userData.user) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Sesi tidak sah atau telah tamat tempoh.' },
        401,
      ),
    };
  }

  const { data: profile, error: profileErr } = await adminClient
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single();

  if (profileErr || !profile) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Profil pengguna tidak ditemui.' },
        403,
      ),
    };
  }

  const caller = profile as UserProfile;
  if (!caller.is_active) {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Akaun anda telah dinyahaktifkan.' },
        403,
      ),
    };
  }

  if (caller.role !== 'owner' && caller.role !== 'admin') {
    return {
      ok: false,
      response: jsonResponse(
        { error: 'Akses ditolak. Hanya Owner atau Admin dibenarkan.' },
        403,
      ),
    };
  }

  return { ok: true, adminClient, caller };
}
