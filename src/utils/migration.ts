import type {
  EnrichedBatchRecord,
  LocalWorkspaceInspection,
  MigrationPlan,
} from '../types/auth';
import type { BatchRecord, Student, WorkspaceState } from '../types/rpk';
import { normalizeWorkspaceState } from './batchManager';

export const LEGACY_WORKSPACE_STORAGE_KEY = 'erpk_jpk_workspace_v4';

function normalizeKey(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeNoKP(noKP: string | null | undefined): string {
  return (noKP ?? '').replace(/[^0-9a-z]/gi, '').toLowerCase();
}

/**
 * Safely reads the localStorage workspace without mutating or deleting it.
 */
export function readLegacyLocalWorkspace(
  storage?: Pick<Storage, 'getItem'>,
): { workspace: WorkspaceState | null; inspection: LocalWorkspaceInspection } {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);

  if (!targetStorage) {
    return {
      workspace: null,
      inspection: {
        found: false,
        storageKey: LEGACY_WORKSPACE_STORAGE_KEY,
        batchCount: 0,
        studentCount: 0,
        cuCount: 0,
        batches: [],
      },
    };
  }

  try {
    const raw = targetStorage.getItem(LEGACY_WORKSPACE_STORAGE_KEY);
    if (!raw) {
      return {
        workspace: null,
        inspection: {
          found: false,
          storageKey: LEGACY_WORKSPACE_STORAGE_KEY,
          batchCount: 0,
          studentCount: 0,
          cuCount: 0,
          batches: [],
        },
      };
    }

    const parsed = JSON.parse(raw) as unknown;
    const normalized = normalizeWorkspaceState(parsed);
    if (!normalized) {
      return {
        workspace: null,
        inspection: {
          found: false,
          storageKey: LEGACY_WORKSPACE_STORAGE_KEY,
          batchCount: 0,
          studentCount: 0,
          cuCount: 0,
          batches: [],
          rawError: 'Format data tempatan tidak dikenali atau rosak.',
        },
      };
    }

    const totalStudents = normalized.batches.reduce(
      (sum, b) => sum + b.students.length,
      0,
    );
    const totalCUs = normalized.batches.reduce(
      (sum, b) => sum + b.config.cus.length,
      0,
    );

    return {
      workspace: normalized,
      inspection: {
        found: true,
        storageKey: LEGACY_WORKSPACE_STORAGE_KEY,
        batchCount: normalized.batches.length,
        studentCount: totalStudents,
        cuCount: totalCUs,
        batches: normalized.batches.map((b) => ({
          id: b.id,
          noBatch: b.config.noBatch,
          namaPB: b.config.namaPB,
          namaProgramNOSS: b.config.namaProgramNOSS,
          studentCount: b.students.length,
          cuCount: b.config.cus.length,
        })),
      },
    };
  } catch {
    return {
      workspace: null,
      inspection: {
        found: false,
        storageKey: LEGACY_WORKSPACE_STORAGE_KEY,
        batchCount: 0,
        studentCount: 0,
        cuCount: 0,
        batches: [],
        rawError: 'Gagal membaca data daripada localStorage.',
      },
    };
  }
}

function findMatchingCloudBatch(
  localBatch: BatchRecord,
  cloudBatches: EnrichedBatchRecord[],
): EnrichedBatchRecord | undefined {
  // 1. Exact ID or sourceLocalId match
  const byId = cloudBatches.find(
    (cb) => cb.id === localBatch.id || cb.sourceLocalId === localBatch.id,
  );
  if (byId) return byId;

  // 2. Same normalized No. Batch + Program NOSS (prevents duplicates across imports)
  const localNo = normalizeKey(localBatch.config.noBatch);
  const localProgram = normalizeKey(localBatch.config.namaProgramNOSS);
  return cloudBatches.find((cb) => {
    const cloudNo = normalizeKey(cb.config.noBatch);
    const cloudProgram = normalizeKey(cb.config.namaProgramNOSS);
    if (!localNo || cloudNo !== localNo) return false;
    if (!localProgram && !cloudProgram) return true;
    return cloudProgram === localProgram;
  });
}

function findMatchingCloudStudent(
  localStudent: Student,
  cloudStudents: Student[],
): Student | undefined {
  // 1. Exact ID match
  const byId = cloudStudents.find((cs) => cs.id === localStudent.id);
  if (byId) return byId;

  // 2. Match by normalized No. KP if present
  const localKP = normalizeNoKP(localStudent.noKP);
  if (localKP.length > 0) {
    const byKP = cloudStudents.find(
      (cs) => normalizeNoKP(cs.noKP) === localKP,
    );
    if (byKP) return byKP;
  }

  // 3. Fallback match by normalized exact full name when No. KP is blank
  const localName = normalizeKey(localStudent.nama);
  if (localName.length > 0) {
    return cloudStudents.find(
      (cs) =>
        normalizeKey(cs.nama) === localName &&
        normalizeNoKP(cs.noKP) === localKP,
    );
  }

  return undefined;
}

/**
 * Pure dry-run planner that compares a local workspace against existing cloud batches
 * to prevent duplicate batches and students, and flag any records that would overwrite cloud data.
 */
export function buildMigrationPlan(
  localWorkspace: WorkspaceState,
  cloudBatches: EnrichedBatchRecord[],
): MigrationPlan {
  const newBatches: BatchRecord[] = [];
  const existingBatches: MigrationPlan['existingBatches'] = [];
  const newStudents: MigrationPlan['newStudents'] = [];
  const existingStudents: MigrationPlan['existingStudents'] = [];

  for (const localBatch of localWorkspace.batches) {
    const matchedCloudBatch = findMatchingCloudBatch(localBatch, cloudBatches);
    const targetBatchId = matchedCloudBatch ? matchedCloudBatch.id : localBatch.id;

    if (matchedCloudBatch) {
      existingBatches.push({
        localBatch,
        cloudBatchId: matchedCloudBatch.id,
      });
    } else {
      newBatches.push(localBatch);
    }

    const existingCloudStudents = matchedCloudBatch?.students ?? [];
    const seenStudentKeys = new Set<string>();

    for (const localStudent of localBatch.students) {
      const dedupeKey =
        normalizeNoKP(localStudent.noKP) ||
        `${normalizeKey(localStudent.nama)}::${localStudent.id}`;
      if (seenStudentKeys.has(dedupeKey)) {
        continue;
      }
      seenStudentKeys.add(dedupeKey);

      const matchedCloudStudent = findMatchingCloudStudent(
        localStudent,
        existingCloudStudents,
      );

      if (matchedCloudStudent) {
        existingStudents.push({
          batchId: targetBatchId,
          localBatchNo: localBatch.config.noBatch,
          localStudent,
          cloudStudentId: matchedCloudStudent.id,
        });
      } else {
        newStudents.push({
          batchId: targetBatchId,
          localBatchNo: localBatch.config.noBatch,
          student: localStudent,
        });
      }
    }
  }

  return {
    newBatches,
    existingBatches,
    newStudents,
    existingStudents,
  };
}
