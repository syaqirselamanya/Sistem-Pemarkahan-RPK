import {
  AlertTriangle,
  Check,
  KeyRound,
  Pencil,
  Search,
  Shield,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  checkAdminApiStatus,
  createManagedUser,
  updateManagedUser,
} from '../services/cloudApi';
import type {
  BatchTrainerAssignment,
  EnrichedBatchRecord,
  UserProfile,
  UserRole,
} from '../types/auth';
import {
  ROLE_BADGE_CLASSES,
  ROLE_LABELS,
  canModifyTargetUser,
  getBatchesForTrainer,
  getManageableRoles,
} from '../utils/rbac';

interface UserManagementViewProps {
  mode: 'trainers' | 'admins' | 'all';
  currentUser: UserProfile;
  profiles: UserProfile[];
  batches: EnrichedBatchRecord[];
  assignments: BatchTrainerAssignment[];
  onRefresh: () => Promise<void>;
}

export function UserManagementView({
  mode,
  currentUser,
  profiles,
  batches,
  assignments,
  onRefresh,
}: UserManagementViewProps) {
  const manageableRoles = getManageableRoles(currentUser.role);
  const defaultNewRole: Extract<UserRole, 'admin' | 'trainer'> =
    mode === 'admins' && manageableRoles.includes('admin')
      ? 'admin'
      : 'trainer';

  const [adminApiConfigured, setAdminApiConfigured] = useState<boolean | null>(
    null,
  );
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>(
    'all',
  );

  // Create user form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newRole, setNewRole] =
    useState<Extract<UserRole, 'admin' | 'trainer'>>(defaultNewRole);
  const [creating, setCreating] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('trainer');
  const [editPassword, setEditPassword] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setNewRole(defaultNewRole);
  }, [defaultNewRole]);

  useEffect(() => {
    void checkAdminApiStatus().then((s) =>
      setAdminApiConfigured(s.adminApiConfigured),
    );
  }, []);

  const scopedProfiles = useMemo(() => {
    return profiles.filter((p) => {
      if (mode === 'trainers') return p.role === 'trainer';
      if (mode === 'admins') return p.role === 'admin';
      return true;
    });
  }, [profiles, mode]);

  const roleCounts = useMemo(
    () => ({
      all: scopedProfiles.length,
      owner: scopedProfiles.filter((p) => p.role === 'owner').length,
      admin: scopedProfiles.filter((p) => p.role === 'admin').length,
      trainer: scopedProfiles.filter((p) => p.role === 'trainer').length,
    }),
    [scopedProfiles],
  );

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedProfiles.filter((p) => {
      if (mode === 'all' && roleFilter !== 'all' && p.role !== roleFilter) {
        return false;
      }
      if (statusFilter === 'active' && !p.is_active) return false;
      if (statusFilter === 'inactive' && p.is_active) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        ROLE_LABELS[p.role].toLowerCase().includes(q)
      );
    });
  }, [scopedProfiles, mode, roleFilter, search, statusFilter]);

  const headerMeta =
    mode === 'trainers'
      ? {
          title: 'Pengurusan Akaun Trainer',
          subtitle:
            'Cipta, kemas kini, atau nyahaktifkan akaun Trainer yang menjalankan penilaian e-RPK bagi batch yang ditugaskan.',
          createLabel: 'Tambah Akaun Trainer Baharu',
        }
      : mode === 'admins'
        ? {
            title: 'Pengurusan Akaun Admin',
            subtitle:
              'Urus akaun Pentadbir (Admin) yang dibenarkan mengurus batch, pelajar, CU dan assignment Trainer.',
            createLabel: 'Tambah Akaun Admin Baharu',
          }
        : {
            title: 'Pengurusan Semua Pengguna',
            subtitle:
              'Kawalan penuh terhadap semua akaun Owner, Admin dan Trainer dalam sistem e-RPK.',
            createLabel: 'Tambah Pengguna Baharu',
          };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (fullName.trim().length < 2) {
      setFeedback({
        type: 'error',
        message: 'Sila masukkan nama penuh pengguna (minimum 2 aksara).',
      });
      return;
    }
    if (!email.trim().includes('@')) {
      setFeedback({ type: 'error', message: 'Sila masukkan alamat emel yang sah.' });
      return;
    }
    if (password.length < 8) {
      setFeedback({
        type: 'error',
        message: 'Kata laluan sementara mesti sekurang-kurangnya 8 aksara.',
      });
      return;
    }

    setCreating(true);
    try {
      const created = await createManagedUser({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: mode === 'trainers' ? 'trainer' : mode === 'admins' ? 'admin' : newRole,
      });
      setFullName('');
      setEmail('');
      setPassword('');
      setFeedback({
        type: 'success',
        message: `Akaun ${ROLE_LABELS[created.role]} untuk ${created.full_name} (${created.email}) berjaya diwujudkan.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal mencipta akaun baharu.',
      });
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (user: UserProfile) => {
    setEditingId(user.id);
    setEditName(user.full_name);
    setEditRole(user.role);
    setEditPassword('');
    setFeedback(null);
  };

  const handleSaveEdit = async (user: UserProfile) => {
    setFeedback(null);
    if (editName.trim().length < 2) {
      setFeedback({
        type: 'error',
        message: 'Nama penuh mesti sekurang-kurangnya 2 aksara.',
      });
      return;
    }
    if (editPassword && editPassword.length < 8) {
      setFeedback({
        type: 'error',
        message: 'Kata laluan baharu mesti sekurang-kurangnya 8 aksara.',
      });
      return;
    }

    setSavingId(user.id);
    try {
      await updateManagedUser(user.id, {
        full_name: editName.trim(),
        role:
          currentUser.role === 'owner' && user.role !== 'owner'
            ? editRole
            : undefined,
        password: editPassword || undefined,
      });
      setEditingId(null);
      setEditPassword('');
      setFeedback({
        type: 'success',
        message: `Maklumat akaun ${editName.trim()} telah dikemas kini.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal mengemas kini akaun.',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleActive = async (user: UserProfile) => {
    setFeedback(null);
    setSavingId(user.id);
    try {
      const nextActive = !user.is_active;
      await updateManagedUser(user.id, { is_active: nextActive });
      setFeedback({
        type: 'success',
        message: nextActive
          ? `Akaun ${user.full_name} telah diaktifkan semula.`
          : `Akaun ${user.full_name} telah dinyahaktifkan dan tidak boleh log masuk.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menukar status akaun.',
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <section>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {headerMeta.title}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{headerMeta.subtitle}</p>
      </section>

      {adminApiConfigured === false && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950"
        >
          <AlertTriangle
            className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              Kunci Pelayan <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> Belum Ditetapkan
            </p>
            <p className="mt-0.5 text-amber-900">
              Untuk mencipta akaun pengguna baharu, menukar kata laluan, atau menyahaktifkan akaun daripada antara muka ini, sila tetapkan <code className="font-mono">SUPABASE_URL</code> dan <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> pada pemboleh ubah persekitaran pelayan (bukan frontend).
            </p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-lg border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Create User Form */}
      {manageableRoles.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              {headerMeta.createLabel}
            </h2>
          </div>

          <form
            onSubmit={handleCreateUser}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-3">
              <label
                htmlFor="new-user-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Penuh
              </label>
              <input
                id="new-user-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Ahmad bin Ali"
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="new-user-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Alamat Emel
              </label>
              <input
                id="new-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="trainer@institusi.edu.my"
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div
              className={
                mode === 'all' && currentUser.role === 'owner'
                  ? 'md:col-span-2'
                  : 'md:col-span-3'
              }
            >
              <label
                htmlFor="new-user-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kata Laluan Sementara
              </label>
              <input
                id="new-user-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 aksara"
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            {mode === 'all' && currentUser.role === 'owner' ? (
              <div className="md:col-span-2">
                <label
                  htmlFor="new-user-role"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Peranan
                </label>
                <select
                  id="new-user-role"
                  value={newRole}
                  onChange={(e) =>
                    setNewRole(e.target.value as Extract<UserRole, 'admin' | 'trainer'>)
                  }
                  className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  <option value="trainer">Trainer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            ) : null}

            <div
              className={
                mode === 'all' && currentUser.role === 'owner'
                  ? 'md:col-span-2'
                  : 'md:col-span-3'
              }
            >
              <button
                type="submit"
                disabled={creating}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                {creating ? 'Mencipta...' : 'Cipta Akaun'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* User Directory Table */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Senarai Akaun ({filteredProfiles.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akaun yang dinyahaktifkan disekat serta-merta daripada log masuk dan akses data.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau emel..."
                aria-label="Cari akaun pengguna"
                className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 w-56"
              />
            </div>

            {mode === 'all' && (
              <div
                role="group"
                aria-label="Tapis peranan pengguna"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
              >
                {(
                  [
                    { id: 'all', label: `Semua (${roleCounts.all})` },
                    { id: 'admin', label: `Admin (${roleCounts.admin})` },
                    { id: 'trainer', label: `Trainer (${roleCounts.trainer})` },
                    { id: 'owner', label: `Owner (${roleCounts.owner})` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRoleFilter(opt.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      roleFilter === opt.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <div
              role="group"
              aria-label="Tapis status akaun"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'active', label: 'Aktif' },
                  { id: 'inactive', label: 'Nyahaktif' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    statusFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Nama &amp; Emel</th>
                <th className="py-2.5 px-4">Peranan</th>
                <th className="py-2.5 px-4">Status</th>
                {mode !== 'admins' && <th className="py-2.5 px-4">Batch Diassign</th>}
                <th className="py-2.5 px-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProfiles.length === 0 ? (
                <tr>
                  <td
                    colSpan={mode !== 'admins' ? 5 : 4}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    Tiada akaun pengguna sepadan dengan paparan semasa.
                  </td>
                </tr>
              ) : (
                filteredProfiles.map((user) => {
                  const isEditing = editingId === user.id;
                  const modCheck = canModifyTargetUser(currentUser, user);
                  const assignedBatches =
                    user.role === 'trainer'
                      ? getBatchesForTrainer(user.id, batches, assignments)
                      : [];
                  const isSelf = user.id === currentUser.id;

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <div className="space-y-2 max-w-xs">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              aria-label="Edit nama penuh"
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                            />
                            <div className="relative">
                              <KeyRound
                                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                                aria-hidden="true"
                              />
                              <input
                                type="password"
                                value={editPassword}
                                onChange={(e) => setEditPassword(e.target.value)}
                                placeholder="Kata laluan baharu (pilihan)"
                                aria-label="Tetapkan kata laluan baharu pilihan"
                                className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                              />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                              <span>{user.full_name}</span>
                              {isSelf && (
                                <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {user.email}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {isEditing &&
                        currentUser.role === 'owner' &&
                        user.role !== 'owner' ? (
                          <select
                            value={editRole}
                            onChange={(e) =>
                              setEditRole(e.target.value as UserRole)
                            }
                            aria-label="Edit peranan pengguna"
                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            <option value="trainer">Trainer</option>
                            <option value="admin">Admin</option>
                          </select>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold border rounded-md ${ROLE_BADGE_CLASSES[user.role]}`}
                          >
                            <Shield className="w-3 h-3" aria-hidden="true" />
                            {ROLE_LABELS[user.role]}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {user.is_active ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                            Nyahaktif
                          </span>
                        )}
                      </td>

                      {mode !== 'admins' && (
                        <td className="py-3 px-4">
                          {user.role === 'trainer' ? (
                            assignedBatches.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {assignedBatches.map((b) => (
                                  <span
                                    key={b.id}
                                    className="px-2 py-0.5 text-xs font-mono bg-slate-100 text-slate-700 border border-slate-200 rounded"
                                  >
                                    Batch {b.config.noBatch}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400 italic">
                                Belum diassign
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-slate-500">
                              Semua batch (akses penuh)
                            </span>
                          )}
                        </td>
                      )}

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={savingId === user.id}
                              onClick={() => handleSaveEdit(user)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                              Batal
                            </button>
                          </div>
                        ) : modCheck.allowed ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(user)}
                              aria-label={`Sunting ${user.full_name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={savingId === user.id}
                              onClick={() => handleToggleActive(user)}
                              aria-label={
                                user.is_active
                                  ? `Nyahaktifkan ${user.full_name}`
                                  : `Aktifkan ${user.full_name}`
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border ${
                                user.is_active
                                  ? 'text-red-700 bg-white border-red-200 hover:bg-red-50'
                                  : 'text-emerald-700 bg-white border-emerald-200 hover:bg-emerald-50'
                              }`}
                            >
                              {user.is_active ? (
                                <>
                                  <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                  Nyahaktif
                                </>
                              ) : (
                                <>
                                  <UserCheck
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  Aktifkan
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <span
                            className="text-xs text-slate-400"
                            title={modCheck.reason}
                          >
                            Dilindungi
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
