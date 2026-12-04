import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProgramConfig, Student } from '../types/rpk';
import {
  DEFAULT_JPK_WEIGHTS,
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
} from './rpkCalculator';
import {
  buildRPKPdfDocument,
  getNormalizedColumnStyles,
  getRPKPdfFilename,
} from './pdfExport';

function createSampleConfig(): ProgramConfig {
  return {
    namaPB: 'PUSAT BERTAULIAH CONTOH',
    noBatch: '1',
    namaProgramNOSS: 'PROGRAM CONTOH (ABC-001-3:2024)',
    passThreshold: 60,
    weights: { ...DEFAULT_JPK_WEIGHTS },
    namaPP: 'Pegawai Penilai A',
    tarikhPP: '01/12/2026',
    namaPPD: 'Pegawai Pengesah Dalaman B',
    tarikhPPD: '01/12/2026',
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
        tugasanCount: 8,
      },
    ],
  };
}

function createSampleStudents(count: number): Student[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `pelatih-${idx + 1}`,
    nama: idx === 0 ? 'Ahmad Bin Ali' : `Pelatih Contoh ${idx + 1}`,
    noKP: `07010101${String(idx + 1).padStart(4, '0')}`,
    cuMarks: {
      cu1: {
        kehadiran: 95,
        tugasan: [80, 82, 85, 78, 84, null, null, null],
        ut: 80,
        kz: null,
        lt: null,
        ujianAmali: 85,
        paPengetahuan: 82,
        paPrestasi: 88,
      },
      cu2: {
        kehadiran: 92,
        tugasan: [75, 78, 80, 82, 84, 86, 88, 90],
        ut: null,
        kz: 78,
        lt: null,
        ujianAmali: 80,
        paPengetahuan: 79,
        paPrestasi: 85,
      },
    },
    coreAbilities: createEmptyCoreAbilities(),
    latihanIndustri: createEmptyLatihanIndustri(),
  }));
}

test('generates valid 1-page centered A3 landscape PDF with non-splitting header cells', () => {
  const config = createSampleConfig();
  const single = createSampleStudents(1);
  const doc = buildRPKPdfDocument(single, config);

  assert.equal(doc.getNumberOfPages(), 1);
  const pageSize = doc.internal.pageSize;
  assert.equal(Math.round(pageSize.getWidth()), 420);
  assert.equal(Math.round(pageSize.getHeight()), 297);

  // Verify every single Malay header word fits inside its column width without breaking mid-word
  const colStyles = getNormalizedColumnStyles(8);
  const padX = 1.6; // 0.8mm left + 0.8mm right header padding
  doc.setFont('helvetica', 'bold');
  const checks: Array<{ col: number; word: string; fontSize: number }> = [
    { col: 3, word: 'DOMINAN', fontSize: 5.8 },
    { col: 4, word: 'KEHADIRAN', fontSize: 5.8 },
    { col: 13, word: 'Jumlah', fontSize: 5.8 },
    { col: 14, word: 'Purata', fontSize: 5.8 },
    { col: 15, word: 'Peratusan', fontSize: 5.8 },
    { col: 19, word: 'Jumlah', fontSize: 5.8 },
    { col: 20, word: 'Purata', fontSize: 5.8 },
    { col: 21, word: 'Peratusan', fontSize: 5.8 },
    { col: 22, word: 'Pengetahuan', fontSize: 5.5 },
    { col: 23, word: 'Pengetahuan', fontSize: 5.5 },
    { col: 24, word: 'Prestasi', fontSize: 5.8 },
    { col: 25, word: 'MARKAH', fontSize: 5.6 },
    { col: 26, word: 'Peratusan', fontSize: 5.5 },
    { col: 27, word: 'Peratusan', fontSize: 5.6 },
    { col: 28, word: 'Peratusan', fontSize: 5.8 },
    { col: 34, word: 'KESELURUHAN', fontSize: 5.8 },
  ];
  for (const { col, word, fontSize } of checks) {
    doc.setFontSize(fontSize);
    const wordWidth = doc.getTextWidth(word);
    const cellWidth = Number(colStyles[col]?.cellWidth ?? 0);
    assert.ok(
      wordWidth + padX <= cellWidth,
      `Header word "${word}" (${(wordWidth + padX).toFixed(2)}mm) exceeds column ${col} width (${cellWidth.toFixed(2)}mm)`,
    );
  }

  const pdfOutput = doc.output();
  assert.equal(pdfOutput.startsWith('%PDF-'), true);
  assert.ok(pdfOutput.length > 2000);

  const filename = getRPKPdfFilename(single, config);
  assert.equal(filename, 'RPK_Batch_1_Ahmad_Bin_Ali.pdf');
});

test('generates valid multi-page A3 landscape PDF for batch export', () => {
  const config = createSampleConfig();
  const students = createSampleStudents(5);
  const doc = buildRPKPdfDocument(students, config);

  assert.equal(doc.getNumberOfPages(), 5);
  const filename = getRPKPdfFilename(students, config);
  assert.equal(filename, 'RPK_Batch_1_Semua_5_Pelatih.pdf');
});

test('generates valid PDF with custom JPK weights, > 8 tugasan columns, and 0 CUs', () => {
  const baseConfig = createSampleConfig();
  const customConfig: ProgramConfig = {
    ...baseConfig,
    weights: {
      tugasan: 15,
      teori: 15,
      amali: 40,
      paPengetahuan: 10,
      paPrestasi: 20,
      caPengetahuan: 40,
      caPrestasi: 60,
      liPenyelia: 20,
      liBukuLog: 40,
      liLaporan: 40,
    },
    cus: baseConfig.cus.map((cu, idx) =>
      idx === 1 ? { ...cu, tugasanCount: 12 } : cu,
    ),
  };

  const single = createSampleStudents(1);
  const doc = buildRPKPdfDocument(single, customConfig);
  assert.equal(doc.getNumberOfPages(), 1);
  assert.equal(doc.output().startsWith('%PDF-'), true);

  // Also verify 0-CU config generates a valid PDF without errors
  const emptyCUConfig: ProgramConfig = { ...baseConfig, cus: [] };
  const docEmptyCU = buildRPKPdfDocument(single, emptyCUConfig);
  assert.equal(docEmptyCU.getNumberOfPages(), 1);
  assert.equal(docEmptyCU.output().startsWith('%PDF-'), true);
});
