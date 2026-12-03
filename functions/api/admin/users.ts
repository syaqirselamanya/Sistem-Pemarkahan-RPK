import type { UserRole } from '../../../src/types/auth';
import { getManageableRoles } from '../../../src/utils/rbac';
import {
  authenticateAdminOrOwner,
  jsonResponse,
  type PagesContext,
} from '../_supabaseAdmin';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const auth = await authenticateAdminOrOwner(context.request, context.env);
  if (!auth.ok) return auth.response;

  const { adminClient, caller } = auth;
  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Format JSON permintaan tidak sah.' }, 400);
  }

  const full_name =
    typeof body.full_name === 'string' ? body.full_name.trim() : '';
  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = body.role as UserRole;

  if (full_name.length < 2 || full_name.length > 120) {
    return jsonResponse(
      { error: 'Nama penuh mesti mengandungi antara 2 hingga 120 aksara.' },
      400,
    );
  }

  if (!EMAIL_REGEX.test(email)) {
    return jsonResponse({ error: 'Format alamat emel tidak sah.' }, 400);
  }

  if (password.length < 8) {
    return jsonResponse(
      { error: 'Kata laluan sementara mesti sekurang-kurangnya 8 aksara.' },
      400,
    );
  }

  const allowedRoles = getManageableRoles(caller.role);
  if (!allowedRoles.includes(role)) {
    return jsonResponse(
      {
        error:
          caller.role === 'admin'
            ? 'Admin hanya dibenarkan mencipta akaun Trainer.'
            : 'Peranan pengguna yang dipilih tidak dibenarkan.',
      },
      403,
    );
  }

  const { data: createdAuth, error: createAuthErr } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name,
        role,
      },
    });

  if (createAuthErr || !createdAuth.user) {
    return jsonResponse(
      {
        error:
          createAuthErr?.message ||
          'Gagal mencipta akaun pengesahan pengguna.',
      },
      400,
    );
  }

  const { data: createdProfile, error: profileInsertErr } = await adminClient
    .from('profiles')
    .insert({
      id: createdAuth.user.id,
      full_name,
      email,
      role,
      is_active: true,
    })
    .select('*')
    .single();

  if (profileInsertErr || !createdProfile) {
    await adminClient.auth.admin.deleteUser(createdAuth.user.id);
    return jsonResponse(
      {
        error:
          profileInsertErr?.message ||
          'Gagal menyimpan profil pengguna ke pangkalan data.',
      },
      500,
    );
  }

  return jsonResponse({ user: createdProfile }, 201);
}
