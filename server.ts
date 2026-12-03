import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { UserProfile, UserRole } from './src/types/auth';
import { canModifyTargetUser, getManageableRoles } from './src/utils/rbac';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const SUPABASE_URL =
  process.env.SUPABASE_URL?.trim() ||
  process.env.VITE_SUPABASE_URL?.trim() ||
  '';
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

let cachedAdminClient: SupabaseClient | null = null;

function getAdminSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAdminClient;
}

interface AuthedRequest extends Request {
  callerProfile?: UserProfile;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireAdminOrOwner(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  const adminClient = getAdminSupabase();
  if (!adminClient) {
    res.status(503).json({
      error:
        'Kunci pelayan SUPABASE_SERVICE_ROLE_KEY belum ditetapkan pada persekitaran pelayan.',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!token) {
    res.status(401).json({ error: 'Token pengesahan diperlukan.' });
    return;
  }

  const { data: userData, error: userErr } =
    await adminClient.auth.getUser(token);
  if (userErr || !userData.user) {
    res.status(401).json({ error: 'Sesi tidak sah atau telah tamat tempoh.' });
    return;
  }

  const { data: profile, error: profileErr } = await adminClient
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single();

  if (profileErr || !profile) {
    res.status(403).json({ error: 'Profil pengguna tidak ditemui.' });
    return;
  }

  const typedProfile = profile as UserProfile;
  if (!typedProfile.is_active) {
    res.status(403).json({ error: 'Akaun anda telah dinyahaktifkan.' });
    return;
  }

  if (typedProfile.role !== 'owner' && typedProfile.role !== 'admin') {
    res.status(403).json({
      error: 'Akses ditolak. Hanya Owner atau Admin dibenarkan.',
    });
    return;
  }

  req.callerProfile = typedProfile;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Public health & capability status (exposes zero secrets)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      adminApiConfigured: Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY),
    });
  });

  // Create Admin or Trainer account (Owner -> admin/trainer, Admin -> trainer only)
  app.post(
    '/api/admin/users',
    requireAdminOrOwner,
    async (req: AuthedRequest, res: Response) => {
      const adminClient = getAdminSupabase()!;
      const caller = req.callerProfile!;

      const full_name =
        typeof req.body?.full_name === 'string'
          ? req.body.full_name.trim()
          : '';
      const email =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : '';
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';
      const role = req.body?.role as UserRole;

      if (full_name.length < 2 || full_name.length > 120) {
        res.status(400).json({
          error: 'Nama penuh mesti mengandungi antara 2 hingga 120 aksara.',
        });
        return;
      }

      if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Format alamat emel tidak sah.' });
        return;
      }

      if (password.length < 8) {
        res.status(400).json({
          error: 'Kata laluan sementara mesti sekurang-kurangnya 8 aksara.',
        });
        return;
      }

      const allowedRoles = getManageableRoles(caller.role);
      if (!allowedRoles.includes(role)) {
        res.status(403).json({
          error:
            caller.role === 'admin'
              ? 'Admin hanya dibenarkan mencipta akaun Trainer.'
              : 'Peranan pengguna yang dipilih tidak dibenarkan.',
        });
        return;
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
        res.status(400).json({
          error:
            createAuthErr?.message ||
            'Gagal mencipta akaun pengesahan pengguna.',
        });
        return;
      }

      const { data: createdProfile, error: profileInsertErr } =
        await adminClient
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
        // Roll back orphaned auth user on failure
        await adminClient.auth.admin.deleteUser(createdAuth.user.id);
        res.status(500).json({
          error:
            profileInsertErr?.message ||
            'Gagal menyimpan profil pengguna ke pangkalan data.',
        });
        return;
      }

      res.status(201).json({ user: createdProfile });
    },
  );

  // Update user full_name, role, is_active, or temporary password
  app.patch(
    '/api/admin/users/:id',
    requireAdminOrOwner,
    async (req: AuthedRequest, res: Response) => {
      const adminClient = getAdminSupabase()!;
      const caller = req.callerProfile!;
      const targetId = Array.isArray(req.params.id)
        ? req.params.id[0] ?? ''
        : req.params.id ?? '';

      if (!UUID_REGEX.test(targetId)) {
        res.status(400).json({ error: 'ID pengguna tidak sah.' });
        return;
      }

      const { data: targetRow, error: targetErr } = await adminClient
        .from('profiles')
        .select('*')
        .eq('id', targetId)
        .single();

      if (targetErr || !targetRow) {
        res.status(404).json({ error: 'Akaun pengguna tidak ditemui.' });
        return;
      }

      const target = targetRow as UserProfile;
      const nextRole =
        typeof req.body?.role === 'string'
          ? (req.body.role as UserRole)
          : undefined;

      const check = canModifyTargetUser(caller, target, nextRole);
      if (!check.allowed) {
        res.status(403).json({ error: check.reason || 'Akses ditolak.' });
        return;
      }

      const patch: Partial<Pick<UserProfile, 'full_name' | 'role' | 'is_active'>> =
        {};

      if (typeof req.body?.full_name === 'string') {
        const trimmed = req.body.full_name.trim();
        if (trimmed.length < 2 || trimmed.length > 120) {
          res.status(400).json({
            error: 'Nama penuh mesti mengandungi antara 2 hingga 120 aksara.',
          });
          return;
        }
        patch.full_name = trimmed;
      }

      if (nextRole) {
        if (!['owner', 'admin', 'trainer'].includes(nextRole)) {
          res.status(400).json({ error: 'Peranan tidak sah.' });
          return;
        }
        patch.role = nextRole;
      }

      if (typeof req.body?.is_active === 'boolean') {
        if (target.role === 'owner' && !req.body.is_active) {
          res.status(403).json({
            error: 'Akaun Owner tidak boleh dinyahaktifkan.',
          });
          return;
        }
        patch.is_active = req.body.is_active;
      }

      const newPassword =
        typeof req.body?.password === 'string' && req.body.password.length > 0
          ? req.body.password
          : undefined;
      if (newPassword && newPassword.length < 8) {
        res.status(400).json({
          error: 'Kata laluan baharu mesti sekurang-kurangnya 8 aksara.',
        });
        return;
      }

      // Sync auth layer ban state or password change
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
          res.status(500).json({
            error:
              authUpdateErr.message ||
              'Gagal mengemas kini status pengesahan pengguna.',
          });
          return;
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
          res.status(500).json({
            error: updateErr?.message || 'Gagal mengemas kini profil pengguna.',
          });
          return;
        }

        res.json({ user: updated });
        return;
      }

      res.json({ user: target });
    },
  );

  // Mount Vite middleware in development or static dist in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output tidak ditemui. Jalankan npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`e-RPK server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start e-RPK server:', err);
  process.exit(1);
});
