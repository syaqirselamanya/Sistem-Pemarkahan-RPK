import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedState } from '../data/seedData';
import type { AppState } from '../types/rpk';
import {
  DEFAULT_JPK_WEIGHTS,
  createEmptyCUMarks,
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
} from './rpkCalculator';
import {
  addBatchToWorkspace,
  createBatchRecord,
  createWorkspaceFromSeed,
  deleteBatchFromWorkspace,
  duplicateBatchStructure,
  getActiveBatch,
  normalizeWorkspaceState,
  suggestNextBatchNumber,
  switchActiveBatch,
  updateActiveBatch,
  validateNewBatchForm,
} from './batchManager';

function createFixtureAppState(): AppState {
  return {
    config: {
      namaPB: 'PUSAT BERTAULIAH CONTOH',
      noBatch: '1',
      namaProgramNOSS: 'PROGRAM CONTOH (ABC-001-3:2024)',
      passThreshold: 60,
      weights: { ...DEFAULT_JPK_WEIGHTS },
      namaPP: '',
      tarikhPP: '',
      namaPPD: '',
      tarikhPPD: '',
      namaPPL: '',
      tarikhPPL: '',
      tarikhKemaskini: '19 OKTOBER 2023',
      cus: [
        {
          id: 'cu1',
          kodCU: 'ABC-001-3:2024-CU1',
          namaCU: 'Unit Kompetensi 1',
          cuDominan: false,
          tugasanCount: 5,
        },
        {
          id: 'cu2',
          kodCU: 'ABC-001-3:2024-CU2',
          namaCU: 'Unit Kompetensi 2',
          cuDominan: true,
          tugasanCount: 6,
        },
      ],
    },
    students: [
      {
        id: 'pelatih-1',
        nama: 'Ahmad Bin Ali',
        noKP: '070101010001',
        cuMarks: {
          cu1: createEmptyCUMarks(5),
          cu2: createEmptyCUMarks(6),
        },
        coreAbilities: createEmptyCoreAbilities(),
        latihanIndustri: createEmptyLatihanIndustri(),
      },
      {
        id: 'pelatih-2',
        nama: 'Siti Binti Abu',
        noKP: '070202020002',
        cuMarks: {
          cu1: createEmptyCUMarks(5),
          cu2: createEmptyCUMarks(6),
        },
        coreAbilities: createEmptyCoreAbilities(),
        latihanIndustri: createEmptyLatihanIndustri(),
      },
    ],
  };
}

test('starts with a clean publish-ready seed state (0 students, 0 CUs)', () => {
  const seed = createSeedState();
  assert.equal(seed.students.length, 0);
  assert.equal(seed.config.cus.length, 0);
  assert.equal(seed.config.namaPB, '');
  assert.equal(seed.config.namaProgramNOSS, '');

  const ws = createWorkspaceFromSeed(seed);
  assert.equal(ws.batches.length, 1);
  assert.equal(ws.batches[0].students.length, 0);
  assert.equal(ws.batches[0].config.cus.length, 0);
});

test('migrates legacy single-batch AppState into WorkspaceState cleanly', () => {
  const legacy = createFixtureAppState();
  const migrated = normalizeWorkspaceState(legacy);
  assert.ok(migrated);
  assert.equal(migrated.batches.length, 1);
  assert.equal(migrated.activeBatchId, migrated.batches[0].id);
  assert.equal(migrated.batches[0].students.length, 2);
  assert.equal(migrated.batches[0].config.cus.length, 2);
  assert.equal(migrated.batches[0].config.noBatch, '1');
});

test('creates, switches, isolates edits, duplicates, and deletes batches safely', () => {
  const fixture = createFixtureAppState();
  let ws = createWorkspaceFromSeed(fixture);
  assert.equal(suggestNextBatchNumber(ws.batches), '2');

  const batch2 = createBatchRecord({
    noBatch: '2',
    namaPB: 'PUSAT BERTAULIAH CONTOH',
    namaProgramNOSS: 'PROGRAM CONTOH (ABC-001-3:2024)',
    templateConfig: ws.batches[0].config,
    copyCUs: true,
    id: 'batch-2',
  });

  ws = addBatchToWorkspace(ws, batch2);
  assert.equal(ws.batches.length, 2);
  assert.equal(ws.activeBatchId, 'batch-2');
  assert.equal(getActiveBatch(ws).students.length, 0);
  assert.equal(getActiveBatch(ws).config.cus.length, 2);
  assert.equal(suggestNextBatchNumber(ws.batches), '3');

  // Edit active batch (Batch 2) and verify Batch 1 remains untouched
  ws = updateActiveBatch(ws, (b) => ({
    ...b,
    config: { ...b.config, namaProgramNOSS: 'PROGRAM CONTOH KOHORT 2' },
  }));
  assert.equal(ws.batches[1].config.namaProgramNOSS, 'PROGRAM CONTOH KOHORT 2');
  assert.equal(
    ws.batches[0].config.namaProgramNOSS,
    'PROGRAM CONTOH (ABC-001-3:2024)',
  );

  // Switch back to Batch 1
  ws = switchActiveBatch(ws, 'batch-1');
  assert.equal(getActiveBatch(ws).config.noBatch, '1');
  assert.equal(getActiveBatch(ws).students.length, 2);

  // Duplicate Batch 1 structure -> creates Batch 3 with 0 students and 2 CUs
  ws = duplicateBatchStructure(ws, 'batch-1');
  assert.equal(ws.batches.length, 3);
  assert.equal(getActiveBatch(ws).config.noBatch, '3');
  assert.equal(getActiveBatch(ws).students.length, 0);
  assert.equal(getActiveBatch(ws).config.cus.length, 2);

  // Delete active Batch 3 -> falls back cleanly to Batch 1
  const activeId = ws.activeBatchId;
  ws = deleteBatchFromWorkspace(ws, activeId);
  assert.equal(ws.batches.length, 2);
  assert.equal(ws.activeBatchId, 'batch-1');

  // Cannot delete the final remaining batch
  ws = deleteBatchFromWorkspace(ws, 'batch-2');
  assert.equal(ws.batches.length, 1);
  ws = deleteBatchFromWorkspace(ws, 'batch-1');
  assert.equal(ws.batches.length, 1);
});

test('validates new batch form and rejects empty or duplicate batch+program entries', () => {
  const ws = createWorkspaceFromSeed(createFixtureAppState());

  const emptyRes = validateNewBatchForm(
    { noBatch: ' ', namaPB: '', namaProgramNOSS: '' },
    ws.batches,
  );
  assert.equal(emptyRes.valid, false);
  assert.ok(emptyRes.errors.noBatch);
  assert.ok(emptyRes.errors.namaPB);
  assert.ok(emptyRes.errors.namaProgramNOSS);

  const dupRes = validateNewBatchForm(
    {
      noBatch: '1',
      namaPB: 'PUSAT BERTAULIAH CONTOH',
      namaProgramNOSS: 'PROGRAM CONTOH (ABC-001-3:2024)',
    },
    ws.batches,
  );
  assert.equal(dupRes.valid, false);
  assert.ok(dupRes.errors.noBatch);

  const validSameBatchDiffProgram = validateNewBatchForm(
    {
      noBatch: '1',
      namaPB: 'PUSAT BERTAULIAH CONTOH',
      namaProgramNOSS: 'SISTEM KOMPUTER (IT-020-3:2013)',
    },
    ws.batches,
  );
  assert.equal(validSameBatchDiffProgram.valid, true);
});
