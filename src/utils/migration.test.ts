import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedState } from '../data/seedData';
import type { EnrichedBatchRecord } from '../types/auth';
import type { WorkspaceState } from '../types/rpk';
import {
  LEGACY_WORKSPACE_STORAGE_KEY,
  buildMigrationPlan,
  readLegacyLocalWorkspace,
} from './migration';
import {
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
} from './rpkCalculator';

function createSampleWorkspace(): WorkspaceState {
  const cfg1 = createSeedState().config;
  cfg1.noBatch = '01';
  cfg1.namaPB = 'Pusat Bertauliah A';
  cfg1.namaProgramNOSS = 'PROGRAM A (NOSS-01)';

  const cfg2 = createSeedState().config;
  cfg2.noBatch = '02';
  cfg2.namaPB = 'Pusat Bertauliah A';
  cfg2.namaProgramNOSS = 'PROGRAM B (NOSS-02)';

  return {
    activeBatchId: 'local-b1',
    batches: [
      {
        id: 'local-b1',
        createdAt: '2026-01-01T00:00:00Z',
        config: cfg1,
        students: [
          {
            id: 'stu-1',
            nama: 'Ali bin Abu',
            noKP: '010101-01-1234',
            cuMarks: {},
            coreAbilities: createEmptyCoreAbilities(),
            latihanIndustri: createEmptyLatihanIndustri(),
          },
          {
            id: 'stu-2',
            nama: 'Siti binti Ahmad',
            noKP: '020202-02-5678',
            cuMarks: {},
            coreAbilities: createEmptyCoreAbilities(),
            latihanIndustri: createEmptyLatihanIndustri(),
          },
        ],
      },
      {
        id: 'local-b2',
        createdAt: '2026-01-02T00:00:00Z',
        config: cfg2,
        students: [
          {
            id: 'stu-3',
            nama: 'Muthu a/l Raju',
            noKP: '030303-03-9999',
            cuMarks: {},
            coreAbilities: createEmptyCoreAbilities(),
            latihanIndustri: createEmptyLatihanIndustri(),
          },
        ],
      },
    ],
  };
}

test('readLegacyLocalWorkspace inspects erpk_jpk_workspace_v4 without mutating storage', () => {
  const sample = createSampleWorkspace();
  const serialized = JSON.stringify(sample);
  const store = new Map<string, string>([
    [LEGACY_WORKSPACE_STORAGE_KEY, serialized],
  ]);

  const { workspace, inspection } = readLegacyLocalWorkspace({
    getItem: (key: string) => store.get(key) ?? null,
  });

  assert.equal(inspection.found, true);
  assert.equal(inspection.batchCount, 2);
  assert.equal(inspection.studentCount, 3);
  assert.ok(workspace);
  // Original localStorage value must remain 100% untouched
  assert.equal(store.get(LEGACY_WORKSPACE_STORAGE_KEY), serialized);
});

test('buildMigrationPlan prevents duplicate batches and students against existing cloud data', () => {
  const localWs = createSampleWorkspace();
  const existingCloudBatch: EnrichedBatchRecord = {
    id: 'cloud-b1',
    namaBatch: 'Batch 01',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-05T00:00:00Z',
    sourceLocalId: 'local-b1',
    trainerIds: ['trainer-a'],
    config: localWs.batches[0].config,
    students: [
      {
        id: 'cloud-stu-1',
        nama: 'Ali bin Abu',
        noKP: '010101011234', // Same No. KP without hyphens
        cuMarks: {},
        coreAbilities: createEmptyCoreAbilities(),
        latihanIndustri: createEmptyLatihanIndustri(),
      },
    ],
  };

  const plan = buildMigrationPlan(localWs, [existingCloudBatch]);

  // Batch 01 already exists in cloud; Batch 02 is new
  assert.equal(plan.existingBatches.length, 1);
  assert.equal(plan.existingBatches[0].cloudBatchId, 'cloud-b1');
  assert.equal(plan.newBatches.length, 1);
  assert.equal(plan.newBatches[0].id, 'local-b2');

  // Ali (stu-1) matches existing cloud student by normalized No. KP
  assert.equal(plan.existingStudents.length, 1);
  assert.equal(plan.existingStudents[0].cloudStudentId, 'cloud-stu-1');

  // Siti (stu-2) mapped to existing cloud-b1, and Muthu (stu-3) mapped to new local-b2
  assert.equal(plan.newStudents.length, 2);
  assert.equal(plan.newStudents[0].batchId, 'cloud-b1');
  assert.equal(plan.newStudents[0].student.id, 'stu-2');
  assert.equal(plan.newStudents[1].batchId, 'local-b2');
  assert.equal(plan.newStudents[1].student.id, 'stu-3');
});
