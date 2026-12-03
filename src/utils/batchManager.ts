import type {
  AppState,
  BatchRecord,
  CUConfig,
  ProgramConfig,
  Student,
  WorkspaceState,
} from '../types/rpk';
import { getActiveTugasanCount } from './rpkCalculator';

export function normalizeAppState(raw: AppState): AppState {
  const defaultCounts = [5, 5, 6, 4, 8];
  const cus: CUConfig[] =
    Array.isArray(raw.config?.cus) && raw.config.cus.length > 0
      ? raw.config.cus.map((cu, idx) => ({
          ...cu,
          tugasanCount:
            typeof cu.tugasanCount === 'number'
              ? getActiveTugasanCount(cu)
              : (defaultCounts[idx] ?? 5),
        }))
      : [
          {
            id: 'cu1',
            kodCU: 'CU1',
            namaCU: 'Unit Kompetensi 1',
            cuDominan: false,
            tugasanCount: 5,
          },
        ];

  return {
    config: {
      ...raw.config,
      cus,
    },
    students: Array.isArray(raw.students) ? raw.students : [],
  };
}

export function createBatchFromAppState(
  state: AppState,
  id?: string,
  createdAt?: string,
): BatchRecord {
  const normalized = normalizeAppState(state);
  return {
    id: id ?? `batch-${Date.now()}`,
    createdAt: createdAt ?? new Date().toISOString(),
    config: normalized.config,
    students: normalized.students,
  };
}

export function createWorkspaceFromSeed(seedState: AppState): WorkspaceState {
  const firstBatch = createBatchFromAppState(
    seedState,
    'batch-1',
    '2026-01-01T00:00:00.000Z',
  );
  return {
    activeBatchId: firstBatch.id,
    batches: [firstBatch],
  };
}

/**
 * Normalizes either a multi-batch WorkspaceState or a legacy single-batch AppState.
 */
export function normalizeWorkspaceState(raw: unknown): WorkspaceState | null {
  if (!raw || typeof raw !== 'object') return null;

  const candidate = raw as Partial<WorkspaceState> & Partial<AppState>;

  // Multi-batch workspace format
  if (Array.isArray(candidate.batches) && candidate.batches.length > 0) {
    const batches: BatchRecord[] = candidate.batches
      .filter((b): b is BatchRecord => Boolean(b && b.config && Array.isArray(b.students)))
      .map((b, idx) => {
        const normalized = normalizeAppState({
          config: b.config,
          students: b.students,
        });
        return {
          id: typeof b.id === 'string' && b.id.trim() ? b.id : `batch-${idx + 1}`,
          createdAt:
            typeof b.createdAt === 'string' && b.createdAt.trim()
              ? b.createdAt
              : new Date().toISOString(),
          config: normalized.config,
          students: normalized.students,
        };
      });

    if (batches.length === 0) return null;

    const activeValid = batches.some((b) => b.id === candidate.activeBatchId);
    return {
      activeBatchId: activeValid
        ? (candidate.activeBatchId as string)
        : batches[0].id,
      batches,
    };
  }

  // Legacy single-batch AppState format
  if (candidate.config && Array.isArray(candidate.students)) {
    const migrated = createBatchFromAppState(
      { config: candidate.config, students: candidate.students },
      'batch-1',
    );
    return {
      activeBatchId: migrated.id,
      batches: [migrated],
    };
  }

  return null;
}

export function getActiveBatch(workspace: WorkspaceState): BatchRecord {
  return (
    workspace.batches.find((b) => b.id === workspace.activeBatchId) ??
    workspace.batches[0]
  );
}

export function suggestNextBatchNumber(batches: BatchRecord[]): string {
  let maxNum = 0;
  for (const batch of batches) {
    const match = batch.config.noBatch.match(/\d+/);
    if (match) {
      const parsed = Number.parseInt(match[0], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return String(maxNum > 0 ? maxNum + 1 : batches.length + 1);
}

export interface NewBatchFormInput {
  noBatch: string;
  namaPB: string;
  namaProgramNOSS: string;
}

export function validateNewBatchForm(
  input: NewBatchFormInput,
  existingBatches: BatchRecord[],
): {
  valid: boolean;
  errors: { noBatch?: string; namaPB?: string; namaProgramNOSS?: string };
} {
  const errors: { noBatch?: string; namaPB?: string; namaProgramNOSS?: string } =
    {};
  const noBatch = input.noBatch.trim();
  const namaPB = input.namaPB.trim();
  const namaProgramNOSS = input.namaProgramNOSS.trim();

  if (!noBatch) {
    errors.noBatch = 'Sila masukkan nombor atau kod batch (contoh: 2 atau 2/2026).';
  } else {
    const duplicate = existingBatches.some(
      (b) =>
        b.config.noBatch.trim().toLowerCase() === noBatch.toLowerCase() &&
        b.config.namaProgramNOSS.trim().toLowerCase() ===
          namaProgramNOSS.toLowerCase(),
    );
    if (duplicate) {
      errors.noBatch = `Batch "${noBatch}" untuk program ini sudah wujud.`;
    }
  }

  if (namaPB.length < 2) {
    errors.namaPB = 'Sila masukkan nama Pusat Bertauliah (PB).';
  }

  if (namaProgramNOSS.length < 2) {
    errors.namaProgramNOSS = 'Sila masukkan nama atau kod Program NOSS.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface CreateBatchOptions {
  noBatch: string;
  namaPB: string;
  namaProgramNOSS: string;
  templateConfig: ProgramConfig;
  copyCUs: boolean;
  initialStudents?: Student[];
  id?: string;
}

export function createBatchRecord(options: CreateBatchOptions): BatchRecord {
  const clonedCUs: CUConfig[] = options.copyCUs
    ? options.templateConfig.cus.map((cu) => ({
        ...cu,
        tugasanCount: getActiveTugasanCount(cu),
      }))
    : [
        {
          id: 'cu1',
          kodCU: 'CU1',
          namaCU: 'Unit Kompetensi 1',
          cuDominan: false,
          tugasanCount: 5,
        },
      ];

  const nextConfig: ProgramConfig = {
    ...options.templateConfig,
    noBatch: options.noBatch.trim(),
    namaPB: options.namaPB.trim(),
    namaProgramNOSS: options.namaProgramNOSS.trim(),
    cus: clonedCUs,
  };

  return {
    id: options.id ?? `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    config: nextConfig,
    students: options.initialStudents
      ? JSON.parse(JSON.stringify(options.initialStudents))
      : [],
  };
}

export function addBatchToWorkspace(
  workspace: WorkspaceState,
  batch: BatchRecord,
): WorkspaceState {
  return {
    activeBatchId: batch.id,
    batches: [...workspace.batches, batch],
  };
}

export function switchActiveBatch(
  workspace: WorkspaceState,
  batchId: string,
): WorkspaceState {
  if (!workspace.batches.some((b) => b.id === batchId)) {
    return workspace;
  }
  return {
    ...workspace,
    activeBatchId: batchId,
  };
}

export function updateActiveBatch(
  workspace: WorkspaceState,
  updater: (batch: BatchRecord) => BatchRecord,
): WorkspaceState {
  return {
    ...workspace,
    batches: workspace.batches.map((b) =>
      b.id === workspace.activeBatchId ? updater(b) : b,
    ),
  };
}

export function duplicateBatchStructure(
  workspace: WorkspaceState,
  sourceBatchId: string,
): WorkspaceState {
  const source = workspace.batches.find((b) => b.id === sourceBatchId);
  if (!source) return workspace;

  const nextNoBatch = suggestNextBatchNumber(workspace.batches);
  const duplicated = createBatchRecord({
    noBatch: nextNoBatch,
    namaPB: source.config.namaPB,
    namaProgramNOSS: source.config.namaProgramNOSS,
    templateConfig: source.config,
    copyCUs: true,
    initialStudents: [],
  });

  return addBatchToWorkspace(workspace, duplicated);
}

export function deleteBatchFromWorkspace(
  workspace: WorkspaceState,
  batchId: string,
): WorkspaceState {
  if (workspace.batches.length <= 1) {
    return workspace;
  }
  const remaining = workspace.batches.filter((b) => b.id !== batchId);
  if (remaining.length === workspace.batches.length) {
    return workspace;
  }

  const nextActiveId =
    workspace.activeBatchId === batchId
      ? remaining[0].id
      : workspace.activeBatchId;

  return {
    activeBatchId: nextActiveId,
    batches: remaining,
  };
}
