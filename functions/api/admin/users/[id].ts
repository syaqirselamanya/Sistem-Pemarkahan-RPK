import type { UserProfile, UserRole } from '../../../../src/types/auth';
import { canModifyTargetUser } from '../../../../src/utils/rbac';
import {
  authenticateAdminOrOwner,
  jsonResponse,
  type PagesContext,
} from '../../_supabaseAdmin';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function onRequestPatch(context: PagesContext): Promise<Response> {
  const auth = await authenticateAdminOrOwner(context.request, context.env);
  if (!auth.ok) return auth.response;

  const { adminClient, caller } = auth;
  const rawId = context.params.id;
  const targetId = Array.isArray(rawId) ? rawId[0] ?? '' : rawId ?? '';

  if (!UUID_REGEX.test(targetId)) {
    return jsonResponse({ error: 'ID pengguna tidak sah.' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Format JSON permintaan tidak sah.' }, 400);
  }

  const { data: targetRow, error: targetErr } = await adminClient
    .from('profiles')
    .select('*')
    .eq('id', targetId)
    .single();

  if (targetErr || !targetRow) {
    return jsonResponse({ error: 'Akaun pengguna tidak ditemui.' }, 404);
  }

  const target = targetRow as UserProfile;
  const nextRole =
    typeof body.role === 'string' ? (body.role as UserRole) : undefined;

  const check = canModifyTargetUser(caller, target, nextRole);
  if (!check.allowed) {
    return jsonResponse({ error: check.reason || 'Akses ditolak.' }, 403);
  }

  const patch: Partial<Pick<UserProfile, 'full_name' | 'role' | 'is_active'>> =
    {};

  if (typeof body.full_name === 'string') {
    const trimmed = body.full_name.trim();
    if (trimmed.length < 2 || trimmed.length > 120) {
      return jsonResponse(
        { error: 'Nama penuh mesti mengandungi antara 2 hingga 120 aksara.' },
        400,
      );
    }
    patch.full_name = trimmed;
  }

  if (nextRole) {
    if (!['owner', 'admin', 'trainer'].includes(nextRole)) {
      return jsonResponse({ error: 'Peranan tidak sah.' }, 400);
    }
    patch.role = nextRole;
  }

  if (typeof body.is_active === 'boolean') {
    if (target.role === 'owner' && !body.is_active) {
      return jsonResponse(
        { error: 'Akaun Owner tidak boleh dinyahaktifkan.' },
        403,
      );
    }
    patch.is_active = body.is_active;
  }

  const newPassword =
    typeof body.password === 'string' && body.password.length > 0
      ? body.password
      : undefined;
  if (newPassword && newPassword.length < 8) {
    return jsonResponse(
      { error: 'Kata laluan baharu mesti sekurang-kurangnya 8 aksara.' },
      400,
    );
  }

  const authUpdate: {
    password?: string;
    ban_duration?: string;
    user_metadata?: Record<string, unknown>;
  } = {};
  if (newPassword) authUpdate.password = newPassword;
  if (typeof patch.is_active === 'boolean') {
    authUpdate.ban_duration = patch.is_active ? 'none' : '876000h';
  }
  if (patch.full_name || patch.role) {
    authUpdate.user_metadata = {
      full_name: patch.full_name ?? target.full_name,
      role: patch.role ?? target.role,
    };
  }

  if (Object.keys(authUpdate).length > 0) {
    const { error: authUpdateErr } =
      await adminClient.auth.admin.updateUserById(targetId, authUpdate);
    if (authUpdateErr) {
      return jsonResponse(
        {
          error:
            authUpdateErr.message ||
            'Gagal mengemas kini status pengesahan pengguna.',
        },
        500,
      );
    }
  }

  if (Object.keys(patch).length > 0) {
    const { data: updated, error: updateErr } = await adminClient
      .from('profiles')
      .update(patch)
      .eq('id', targetId)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return jsonResponse(
        {
          error:
            updateErr?.message || 'Gagal mengemas kini profil pengguna.',
        },
        500,
      );
    }

    return jsonResponse({ user: updated });
  }

  return jsonResponse({ user: target });
}
