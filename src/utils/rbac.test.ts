import assert from 'node:assert/strict';
import test from 'node:test';
import type { BatchTrainerAssignment, UserProfile } from '../types/auth';
import {
  canAccessTab,
  canCreateOrDeleteBatch,
  canModifyTargetUser,
  canUserAccessBatch,
  computeAssignmentDiff,
  filterBatchesForUser,
  getManageableRoles,
  getNavigationItemsForRole,
  resolveAllowedTab,
} from './rbac';

const ownerUser: UserProfile = {
  id: 'owner-1',
  full_name: 'Pemilik Utama',
  email: 'owner@erpk.local',
  role: 'owner',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const adminUser: UserProfile = {
  id: 'admin-1',
  full_name: 'Pentadbir Sistem',
  email: 'admin@erpk.local',
  role: 'admin',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const trainerA: UserProfile = {
  id: 'trainer-a',
  full_name: 'Trainer A',
  email: 'trainera@erpk.local',
  role: 'trainer',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const trainerB: UserProfile = {
  id: 'trainer-b',
  full_name: 'Trainer B',
  email: 'trainerb@erpk.local',
  role: 'trainer',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const batches = [
  { id: 'batch-01', nama: 'Batch 01' },
  { id: 'batch-02', nama: 'Batch 02' },
  { id: 'batch-03', nama: 'Batch 03' },
];

const assignments: BatchTrainerAssignment[] = [
  {
    id: 'asg-1',
    batch_id: 'batch-01',
    trainer_id: 'trainer-a',
    assigned_by: 'admin-1',
    assigned_at: '2026-01-02T00:00:00Z',
  },
  {
    id: 'asg-2',
    batch_id: 'batch-02',
    trainer_id: 'trainer-b',
    assigned_by: 'admin-1',
    assigned_at: '2026-01-02T00:00:00Z',
  },
  // Batch 03 assigned to BOTH Trainer A and Trainer B (many-to-many)
  {
    id: 'asg-3',
    batch_id: 'batch-03',
    trainer_id: 'trainer-a',
    assigned_by: 'owner-1',
    assigned_at: '2026-01-03T00:00:00Z',
  },
  {
    id: 'asg-4',
    batch_id: 'batch-03',
    trainer_id: 'trainer-b',
    assigned_by: 'owner-1',
    assigned_at: '2026-01-03T00:00:00Z',
  },
];

test('role navigation menus expose only authorized sections per role', () => {
  const ownerMenus = getNavigationItemsForRole('owner').map((m) => m.id);
  const adminMenus = getNavigationItemsForRole('admin').map((m) => m.id);
  const trainerMenus = getNavigationItemsForRole('trainer').map((m) => m.id);

  assert.ok(ownerMenus.includes('users'));
  assert.ok(ownerMenus.includes('settings'));
  assert.equal(ownerMenus.includes('admins'), false);
  assert.equal(ownerMenus.includes('trainers'), false);

  assert.ok(adminMenus.includes('trainers'));
  assert.ok(adminMenus.includes('settings'));
  assert.equal(adminMenus.includes('admins'), false);
  assert.equal(adminMenus.includes('users'), false);
  assert.equal(adminMenus.includes('assignments'), false);

  assert.equal(trainerMenus.includes('trainers'), false);
  assert.equal(trainerMenus.includes('admins'), false);
  assert.equal(trainerMenus.includes('users'), false);
  assert.equal(trainerMenus.includes('assignments'), false);
  assert.equal(trainerMenus.includes('settings'), false);

  assert.equal(canAccessTab('trainer', 'users'), false);
  assert.equal(resolveAllowedTab('trainer', 'users'), 'dashboard');
  assert.equal(canCreateOrDeleteBatch('trainer'), false);
  assert.equal(canCreateOrDeleteBatch('admin'), true);
  assert.equal(canCreateOrDeleteBatch('owner'), true);
});

test('batch filtering enforces many-to-many trainer isolation while Owner & Admin see all', () => {
  assert.equal(filterBatchesForUser(ownerUser, batches, assignments).length, 3);
  assert.equal(filterBatchesForUser(adminUser, batches, assignments).length, 3);

  const trainerABatches = filterBatchesForUser(
    trainerA,
    batches,
    assignments,
  ).map((b) => b.id);
  assert.deepEqual(trainerABatches, ['batch-01', 'batch-03']);
  assert.equal(canUserAccessBatch(trainerA, 'batch-02', assignments), false);

  const trainerBBatches = filterBatchesForUser(
    trainerB,
    batches,
    assignments,
  ).map((b) => b.id);
  assert.deepEqual(trainerBBatches, ['batch-02', 'batch-03']);
  assert.equal(canUserAccessBatch(trainerB, 'batch-01', assignments), false);

  // Deactivated user sees zero batches
  const inactiveTrainer = { ...trainerA, is_active: false };
  assert.equal(
    filterBatchesForUser(inactiveTrainer, batches, assignments).length,
    0,
  );
  assert.equal(
    canUserAccessBatch(inactiveTrainer, 'batch-01', assignments),
    false,
  );
});

test('privilege escalation protection blocks Admin from modifying Owner or promoting roles', () => {
  assert.deepEqual(getManageableRoles('owner'), ['admin', 'trainer']);
  assert.deepEqual(getManageableRoles('admin'), ['trainer']);
  assert.deepEqual(getManageableRoles('trainer'), []);

  // Admin CANNOT modify Owner or Admin
  assert.equal(canModifyTargetUser(adminUser, ownerUser).allowed, false);
  assert.equal(canModifyTargetUser(adminUser, adminUser).allowed, false);
  // Admin CAN modify Trainer, but CANNOT promote Trainer to Admin/Owner
  assert.equal(
    canModifyTargetUser(adminUser, trainerA, 'trainer').allowed,
    true,
  );
  assert.equal(
    canModifyTargetUser(adminUser, trainerA, 'admin').allowed,
    false,
  );
  assert.equal(
    canModifyTargetUser(adminUser, trainerA, 'owner').allowed,
    false,
  );

  // Trainer CANNOT modify anyone
  assert.equal(canModifyTargetUser(trainerA, trainerB).allowed, false);

  // Owner CAN modify Admin & Trainer, but cannot deactivate self or promote another Owner via UI
  assert.equal(canModifyTargetUser(ownerUser, adminUser).allowed, true);
  assert.equal(
    canModifyTargetUser(ownerUser, trainerA, 'admin').allowed,
    true,
  );
  assert.equal(
    canModifyTargetUser(ownerUser, adminUser, 'owner').allowed,
    false,
  );
  assert.equal(canModifyTargetUser(ownerUser, ownerUser).allowed, false);
});

test('computeAssignmentDiff accurately calculates additions and removals for many-to-many sync', () => {
  const diff = computeAssignmentDiff(
    ['trainer-a', 'trainer-b'],
    ['trainer-b', 'trainer-c'],
  );
  assert.deepEqual(diff.toAdd, ['trainer-c']);
  assert.deepEqual(diff.toRemove, ['trainer-a']);
});
