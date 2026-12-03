import type {
  BatchTrainerAssignment,
  EnrichedBatchRecord,
  NavigationTab,
  UserProfile,
  UserRole,
} from '../types/auth';

export interface RoleNavItem {
  id: NavigationTab;
  label: string;
  group: 'utama' | 'penilaian' | 'pentadbiran';
}

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  trainer: 'Trainer',
};

export const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  owner: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  admin: 'bg-blue-50 text-blue-800 border-blue-200',
  trainer: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

/**
 * Exact role-based sidebar menu definitions matching Master Prompt Section 6,
 * while preserving access to core e-RPK assessment views.
 */
export function getNavigationItemsForRole(role: UserRole): RoleNavItem[] {
  if (role === 'owner') {
    return [
      { id: 'dashboard', label: 'Dashboard', group: 'utama' },
      { id: 'batches', label: 'Semua Batch', group: 'utama' },
      { id: 'students', label: 'Pelajar', group: 'penilaian' },
      { id: 'cu-management', label: 'CU', group: 'penilaian' },
      { id: 'cu-entry', label: 'Pemarkahan', group: 'penilaian' },
      { id: 'reports', label: 'Laporan', group: 'penilaian' },
      { id: 'trainers', label: 'Pengurusan Trainer', group: 'pentadbiran' },
      { id: 'admins', label: 'Pengurusan Admin', group: 'pentadbiran' },
      { id: 'users', label: 'Pengurusan Pengguna', group: 'pentadbiran' },
      { id: 'settings', label: 'Tetapan', group: 'pentadbiran' },
    ];
  }

  if (role === 'admin') {
    return [
      { id: 'dashboard', label: 'Dashboard', group: 'utama' },
      { id: 'batches', label: 'Semua Batch', group: 'utama' },
      { id: 'trainers', label: 'Pengurusan Trainer', group: 'pentadbiran' },
      { id: 'assignments', label: 'Assignment Trainer', group: 'pentadbiran' },
      { id: 'students', label: 'Pelajar', group: 'penilaian' },
      { id: 'cu-management', label: 'CU', group: 'penilaian' },
      { id: 'cu-entry', label: 'Pemarkahan', group: 'penilaian' },
      { id: 'reports', label: 'Laporan', group: 'penilaian' },
      { id: 'settings', label: 'Tetapan', group: 'pentadbiran' },
    ];
  }

  // Trainer
  return [
    { id: 'dashboard', label: 'Dashboard Saya', group: 'utama' },
    { id: 'batches', label: 'Batch Saya', group: 'utama' },
    { id: 'students', label: 'Pelajar', group: 'penilaian' },
    { id: 'cu-management', label: 'CU', group: 'penilaian' },
    { id: 'cu-entry', label: 'Penilaian', group: 'penilaian' },
    { id: 'reports', label: 'Laporan', group: 'penilaian' },
  ];
}

export function canAccessTab(role: UserRole, tab: NavigationTab): boolean {
  return getNavigationItemsForRole(role).some((item) => item.id === tab);
}

export function resolveAllowedTab(
  role: UserRole,
  requestedTab: NavigationTab,
): NavigationTab {
  return canAccessTab(role, requestedTab) ? requestedTab : 'dashboard';
}

export function canCreateOrDeleteBatch(role: UserRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function canAssignTrainers(role: UserRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function canManageUsers(role: UserRole): boolean {
  return role === 'owner' || role === 'admin';
}

export function canAccessSystemSettings(role: UserRole): boolean {
  return role === 'owner' || role === 'admin';
}

/**
 * Determines which roles a caller is allowed to create or assign.
 * - Owner can create/manage Admin and Trainer (and never loses Owner).
 * - Admin can create/manage Trainer ONLY.
 * - Trainer cannot create or manage any users.
 */
export function getManageableRoles(callerRole: UserRole): UserRole[] {
  if (callerRole === 'owner') return ['admin', 'trainer'];
  if (callerRole === 'admin') return ['trainer'];
  return [];
}

/**
 * Checks whether caller is authorized to edit, deactivate, or reset a target user.
 * Enforces hard protection against privilege escalation and Owner takeover.
 */
export function canModifyTargetUser(
  caller: Pick<UserProfile, 'id' | 'role' | 'is_active'>,
  target: Pick<UserProfile, 'id' | 'role'>,
  nextRole?: UserRole,
): { allowed: boolean; reason?: string } {
  if (!caller.is_active) {
    return { allowed: false, reason: 'Akaun anda tidak aktif.' };
  }

  if (caller.role === 'trainer') {
    return {
      allowed: false,
      reason: 'Trainer tidak dibenarkan mengurus akaun pengguna.',
    };
  }

  if (caller.role === 'admin') {
    if (target.role !== 'trainer') {
      return {
        allowed: false,
        reason: 'Admin tidak dibenarkan mengubah akaun Owner atau Admin lain.',
      };
    }
    if (nextRole && nextRole !== 'trainer') {
      return {
        allowed: false,
        reason: 'Admin hanya dibenarkan menetapkan peranan Trainer.',
      };
    }
    return { allowed: true };
  }

  // Owner
  if (target.role === 'owner' && nextRole && nextRole !== 'owner') {
    return {
      allowed: false,
      reason: 'Pemilikan akaun Owner tidak boleh diturunkan daripada antara muka ini.',
    };
  }

  if (target.id === caller.id && target.role === 'owner') {
    return {
      allowed: false,
      reason: 'Owner tidak boleh menyahaktifkan akaun sendiri.',
    };
  }

  if (nextRole === 'owner' && target.role !== 'owner') {
    return {
      allowed: false,
      reason: 'Peranan Owner baharu hanya boleh ditetapkan melalui tetapan pentadbir pangkalan data.',
    };
  }

  return { allowed: true };
}

/**
 * Filters batches visible to a given user.
 * Note: Supabase RLS already enforces this at the database layer; this client-side
 * helper provides deterministic defense-in-depth and supports pure unit testing.
 */
export function filterBatchesForUser<T extends { id: string }>(
  user: Pick<UserProfile, 'id' | 'role' | 'is_active'>,
  batches: T[],
  assignments: BatchTrainerAssignment[],
): T[] {
  if (!user.is_active) return [];
  if (user.role === 'owner' || user.role === 'admin') {
    return batches;
  }

  const assignedBatchIds = new Set(
    assignments
      .filter((a) => a.trainer_id === user.id)
      .map((a) => a.batch_id),
  );
  return batches.filter((batch) => assignedBatchIds.has(batch.id));
}

export function canUserAccessBatch(
  user: Pick<UserProfile, 'id' | 'role' | 'is_active'>,
  batchId: string,
  assignments: BatchTrainerAssignment[],
): boolean {
  if (!user.is_active) return false;
  if (user.role === 'owner' || user.role === 'admin') return true;
  return assignments.some(
    (a) => a.batch_id === batchId && a.trainer_id === user.id,
  );
}

export function getTrainerIdsForBatch(
  batchId: string,
  assignments: BatchTrainerAssignment[],
): string[] {
  return Array.from(
    new Set(
      assignments
        .filter((a) => a.batch_id === batchId)
        .map((a) => a.trainer_id),
    ),
  );
}

export function getBatchesForTrainer(
  trainerId: string,
  batches: EnrichedBatchRecord[],
  assignments: BatchTrainerAssignment[],
): EnrichedBatchRecord[] {
  const assignedIds = new Set(
    assignments
      .filter((a) => a.trainer_id === trainerId)
      .map((a) => a.batch_id),
  );
  return batches.filter((b) => assignedIds.has(b.id));
}

export function computeAssignmentDiff(
  currentTrainerIds: string[],
  nextTrainerIds: string[],
): { toAdd: string[]; toRemove: string[] } {
  const currentSet = new Set(currentTrainerIds);
  const nextSet = new Set(nextTrainerIds);

  const toAdd = Array.from(nextSet).filter((id) => !currentSet.has(id));
  const toRemove = Array.from(currentSet).filter((id) => !nextSet.has(id));

  return { toAdd, toRemove };
}
