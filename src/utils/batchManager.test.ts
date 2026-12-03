import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedState } from '../data/seedData';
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

test('migrates legacy single-batch AppState into WorkspaceState cleanly', () => {
  const legacy = createSeedState();
  const migrated = normalizeWorkspaceState(legacy);
  assert.ok(migrated);
  assert.equal(migrated.batches.length, 1);
  assert.equal(migrated.activeBatchId, migrated.batches[0].id);
  assert.equal(migrated.batches[0].students.length, 25);
  assert.equal(migrated.batches[0].config.noBatch, '1');
});

test('creates, switches, isolates edits, duplicates, and deletes batches safely', () => {
  const seed = createSeedState();
  let ws = createWorkspaceFromSeed(seed);
  assert.equal(suggestNextBatchNumber(ws.batches), '2');

  const batch2 = createBatchRecord({
    noBatch: '2',
    namaPB: 'TODAK ACADEMY SDN BHD',
    namaProgramNOSS: 'PEMERINTAHAN MISI DRON (H512-001-3:2019)',
    templateConfig: ws.batches[0].config,
    copyCUs: true,
    id: 'batch-2',
  });

  ws = addBatchToWorkspace(ws, batch2);
  assert.equal(ws.batches.length, 2);
  assert.equal(ws.activeBatchId, 'batch-2');
  assert.equal(getActiveBatch(ws).students.length, 0);
  assert.equal(getActiveBatch(ws).config.cus.length, 5);
  assert.equal(suggestNextBatchNumber(ws.batches), '3');

  // Edit active batch (Batch 2) and verify Batch 1 remains untouched
  ws = updateActiveBatch(ws, (b) => ({
    ...b,
    config: { ...b.config, namaProgramNOSS: 'PROGRAM DRON KOHORT 2' },
  }));
  assert.equal(ws.batches[1].config.namaProgramNOSS, 'PROGRAM DRON KOHORT 2');
  assert.equal(
    ws.batches[0].config.namaProgramNOSS,
    'PEMERINTAHAN MISI DRON (H512-001-3:2019)',
  );

  // Switch back to Batch 1
  ws = switchActiveBatch(ws, 'batch-1');
  assert.equal(getActiveBatch(ws).config.noBatch, '1');
  assert.equal(getActiveBatch(ws).students.length, 25);

  // Duplicate Batch 1 structure -> creates Batch 3 with 0 students and 5 CUs
  ws = duplicateBatchStructure(ws, 'batch-1');
  assert.equal(ws.batches.length, 3);
  assert.equal(getActiveBatch(ws).config.noBatch, '3');
  assert.equal(getActiveBatch(ws).students.length, 0);
  assert.equal(getActiveBatch(ws).config.cus.length, 5);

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
  const ws = createWorkspaceFromSeed(createSeedState());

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
      namaPB: 'TODAK ACADEMY SDN BHD',
      namaProgramNOSS: 'PEMERINTAHAN MISI DRON (H512-001-3:2019)',
    },
    ws.batches,
  );
  assert.equal(dupRes.valid, false);
  assert.ok(dupRes.errors.noBatch);

  const validSameBatchDiffProgram = validateNewBatchForm(
    {
      noBatch: '1',
      namaPB: 'TODAK ACADEMY SDN BHD',
      namaProgramNOSS: 'SISTEM KOMPUTER (IT-020-3:2013)',
    },
    ws.batches,
  );
  assert.equal(validSameBatchDiffProgram.valid, true);
});
