import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedState } from '../data/seedData';
import { buildRPKPdfDocument, getRPKPdfFilename } from './pdfExport';

test('generates valid 1-page A4 landscape PDF for a single trainee', () => {
  const seed = createSeedState();
  const single = [seed.students[0]];
  const doc = buildRPKPdfDocument(single, seed.config);

  assert.equal(doc.getNumberOfPages(), 1);
  const pageSize = doc.internal.pageSize;
  assert.equal(Math.round(pageSize.getWidth()), 297);
  assert.equal(Math.round(pageSize.getHeight()), 210);

  const pdfOutput = doc.output();
  assert.equal(pdfOutput.startsWith('%PDF-'), true);
  assert.ok(pdfOutput.length > 2000);

  const filename = getRPKPdfFilename(single, seed.config);
  assert.equal(filename, 'RPK_Batch_1_Damia_Insyirah_Binti_Abdullah.pdf');
});

test('generates valid 25-page A4 landscape PDF for full class batch export', () => {
  const seed = createSeedState();
  const doc = buildRPKPdfDocument(seed.students, seed.config);

  assert.equal(doc.getNumberOfPages(), 25);
  const filename = getRPKPdfFilename(seed.students, seed.config);
  assert.equal(filename, 'RPK_Batch_1_Semua_25_Pelatih.pdf');
});
