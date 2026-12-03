import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addTugasanToCU,
  computeCURow,
  computeCoreAbilities,
  computeLatihanIndustri,
  createEmptyCUMarks,
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
  parseScoreInput,
  removeTugasanFromCU,
  sanitizeSheetName,
  validateStudentForm,
} from './rpkCalculator';
import type { AppState, CUConfig, CUMarks } from '../types/rpk';

const cu1: CUConfig = {
  id: 'cu1',
  kodCU: 'ABC-001-3:2024-CU1',
  namaCU: 'Unit Kompetensi 1',
  cuDominan: false,
  tugasanCount: 8,
};

test('matches official JPK PDF Row 1 calculations exactly', () => {
  const row1Marks: CUMarks = {
    kehadiran: 100,
    tugasan: [90, 0, 94, 0, 97, null, null, null],
    ut: 90,
    kz: null,
    lt: null,
    ujianAmali: 60,
    paPengetahuan: 90,
    paPrestasi: 90,
  };

  const res = computeCURow(cu1, 1, row1Marks, 60);
  assert.equal(res.tugasanJumlah, 281);
  assert.equal(res.tugasanPurata, 56.2);
  assert.equal(res.tugasanPeratusan, 5.62);
  assert.equal(res.teoriJumlah, 90);
  assert.equal(res.teoriPurata, 90);
  assert.equal(res.teoriPeratusan, 9.9);
  assert.equal(res.peratusanPengetahuan21, 15.52);
  assert.equal(res.mySpikePengetahuan100, 73.9);
  assert.equal(res.mySpikePrestasi100, 60);
  assert.equal(res.peratusanPrestasi49, 29.4);
  assert.equal(res.peratusanPKK70, 44.92);
  assert.equal(res.peratusanPA9, 8.1);
  assert.equal(res.peratusanPA21, 18.9);
  assert.equal(res.peratusanPA30, 27);
  assert.equal(res.peratusKeseluruhan, 71.92);
  assert.equal(res.status, 'terampil');
});

test('matches official JPK PDF Row 2 and Row 5 calculations exactly', () => {
  const row2Marks: CUMarks = {
    kehadiran: 100,
    tugasan: [76, 89, 93, 96, 77, null, null, null],
    ut: null,
    kz: 80,
    lt: null,
    ujianAmali: 91,
    paPengetahuan: 83,
    paPrestasi: 97,
  };

  const res2 = computeCURow(cu1, 2, row2Marks, 60);
  assert.equal(res2.tugasanJumlah, 431);
  assert.equal(res2.tugasanPurata, 86.2);
  assert.equal(res2.tugasanPeratusan, 8.62);
  assert.equal(res2.teoriPeratusan, 8.8);
  assert.equal(res2.peratusanPengetahuan21, 17.42);
  assert.equal(res2.mySpikePengetahuan100, 82.95);
  assert.equal(res2.peratusanPrestasi49, 44.59);
  assert.equal(res2.peratusanPKK70, 62.01);
  assert.equal(res2.peratusanPA9, 7.47);
  assert.equal(res2.peratusanPA21, 20.37);
  assert.equal(res2.peratusanPA30, 27.84);
  assert.equal(res2.peratusKeseluruhan, 89.85);

  const row5Marks: CUMarks = {
    kehadiran: 100,
    tugasan: [100, 89, 83, 70, 85, 75, 85, 81],
    ut: 65,
    kz: null,
    lt: null,
    ujianAmali: 71,
    paPengetahuan: 88,
    paPrestasi: 96,
  };
  const res5 = computeCURow(cu1, 5, row5Marks, 60);
  assert.equal(res5.tugasanJumlah, 668);
  assert.equal(res5.tugasanPurata, 83.5);
  assert.equal(res5.tugasanPeratusan, 8.35);
  assert.equal(res5.teoriPeratusan, 7.15);
  assert.equal(res5.peratusanPengetahuan21, 15.5);
  assert.equal(res5.mySpikePengetahuan100, 73.81);
  assert.equal(res5.peratusanPKK70, 50.29);
  assert.equal(res5.peratusanPA30, 28.08);
  assert.equal(res5.peratusKeseluruhan, 78.37);
});

test('matches row 1 tugasan and kuiz weighted calculation', () => {
  const sampleCU1: CUMarks = {
    kehadiran: 100,
    tugasan: [80, 60, 80, 70, 69, null, null, null],
    ut: null,
    kz: 63,
    lt: null,
    ujianAmali: 82,
    paPengetahuan: 78,
    paPrestasi: 88,
  };
  const res = computeCURow(cu1, 1, sampleCU1, 60);
  assert.equal(res.tugasanJumlah, 359);
  assert.equal(res.tugasanPurata, 71.8);
  assert.equal(res.tugasanPeratusan, 7.18);
  assert.equal(res.teoriJumlah, 63);
  assert.equal(res.teoriPurata, 63);
  assert.equal(res.teoriPeratusan, 6.93);
});

test('flags belum-terampil when attendance is below 80% or marks below threshold', () => {
  const lowAttendance: CUMarks = {
    kehadiran: 75,
    tugasan: [80, 85, 80, null, null, null, null, null],
    ut: 80,
    kz: null,
    lt: null,
    ujianAmali: 85,
    paPengetahuan: 80,
    paPrestasi: 85,
  };
  const res = computeCURow(cu1, 1, lowAttendance, 60);
  assert.equal(res.isComplete, true);
  assert.equal(res.status, 'belum-terampil');
});

test('computes Core Abilities and Latihan Industri accurately', () => {
  const ca = computeCoreAbilities({
    tahap1: { pengetahuan: 80, prestasi: 90 },
    tahap2: { pengetahuan: 70, prestasi: 80 },
    tahap3: { pengetahuan: null, prestasi: null },
  });
  assert.equal(ca.tahap1Jumlah, 87);
  assert.equal(ca.tahap2Jumlah, 77);
  assert.equal(ca.tahap3Jumlah, 0);

  const li = computeLatihanIndustri({
    kehadiranMelebihi80: 'YA',
    penyelia: 90,
    bukuLog: 80,
    laporanLI: 86,
  });
  // 90*0.3 + 80*0.35 + 86*0.35 = 27 + 28 + 30.1 = 85.1
  assert.equal(li, 85.1);
});

test('validates student inputs, score clamping, and Excel sheet name limits', () => {
  assert.equal(parseScoreInput(''), null);
  assert.equal(parseScoreInput('-'), null);
  assert.equal(parseScoreInput('105'), 100);
  assert.equal(parseScoreInput('-5'), 0);
  assert.equal(parseScoreInput('84.5'), 84.5);

  assert.equal(validateStudentForm('', '').valid, false);
  assert.equal(validateStudentForm('Ahmad Bin Ali', '070101010001').valid, true);

  const longName = 'Pelatih Dengan Nama Yang Sangat Panjang Melebihi Had Helaian';
  assert.equal(sanitizeSheetName(longName, 1).length, 31);
});

test('adds and removes tugasan per CU while shifting student scores cleanly', () => {
  const cuA: CUConfig = {
    id: 'cu1',
    kodCU: 'ABC-001-3:2024-CU1',
    namaCU: 'CU 1',
    cuDominan: false,
    tugasanCount: 4,
  };
  const baseState: AppState = {
    config: {
      namaPB: 'PB',
      noBatch: '1',
      namaProgramNOSS: 'NOSS',
      passThreshold: 60,
      namaPP: '',
      tarikhPP: '',
      namaPPD: '',
      tarikhPPD: '',
      namaPPL: '',
      tarikhPPL: '',
      tarikhKemaskini: '19 OKTOBER 2023',
      cus: [cuA],
    },
    students: [
      {
        id: 's1',
        nama: 'Pelatih 1',
        noKP: '070722060296',
        cuMarks: {
          cu1: {
            ...createEmptyCUMarks(),
            kehadiran: null, // Manual attendance starts blank
            tugasan: [80, 70, 60, 90, null, null, null, null],
            kz: 80,
            ujianAmali: 80,
            paPengetahuan: 80,
            paPrestasi: 80,
          },
        },
        coreAbilities: createEmptyCoreAbilities(),
        latihanIndustri: createEmptyLatihanIndustri(),
      },
    ],
  };

  // Add tugasan: 4 -> 5
  const added = addTugasanToCU(baseState, 'cu1');
  assert.equal(added.config.cus[0].tugasanCount, 5);

  // Remove index 1 (T2 = 70): remaining marks should shift to [80, 60, 90, null, ...] and count 5 -> 4
  const removed = removeTugasanFromCU(added, 'cu1', 1);
  assert.equal(removed.config.cus[0].tugasanCount, 4);
  assert.deepEqual(
    removed.students[0].cuMarks.cu1.tugasan.slice(0, 4),
    [80, 60, 90, null],
  );

  // Manual blank attendance does not break calculation or falsely fail
  const row = computeCURow(
    removed.config.cus[0],
    1,
    removed.students[0].cuMarks.cu1,
    60,
  );
  assert.equal(row.kehadiran, null);
  assert.equal(row.tugasanFilledCount, 3);
  assert.equal(row.tugasanJumlah, 230);
  assert.equal(row.status, 'terampil');
});

test('supports unlimited tugasan beyond T8 and expands sheet column count dynamically', () => {
  const cuUnlimited: CUConfig = {
    id: 'cu1',
    kodCU: 'ABC-001-3:2024-CU1',
    namaCU: 'CU Unlimited',
    cuDominan: false,
    tugasanCount: 8,
  };
  let state: AppState = {
    config: {
      namaPB: 'PB',
      noBatch: '1',
      namaProgramNOSS: 'NOSS',
      passThreshold: 60,
      namaPP: '',
      tarikhPP: '',
      namaPPD: '',
      tarikhPPD: '',
      namaPPL: '',
      tarikhPPL: '',
      tarikhKemaskini: '19 OKTOBER 2023',
      cus: [cuUnlimited],
    },
    students: [
      {
        id: 's1',
        nama: 'Pelatih 1',
        noKP: '070722060296',
        cuMarks: {
          cu1: {
            ...createEmptyCUMarks(8),
            tugasan: [80, 80, 80, 80, 80, 80, 80, 80],
            ut: 80,
            ujianAmali: 80,
            paPengetahuan: 80,
            paPrestasi: 80,
          },
        },
        coreAbilities: createEmptyCoreAbilities(),
        latihanIndustri: createEmptyLatihanIndustri(),
      },
    ],
  };

  // Add 4 more tugasan: 8 -> 12
  for (let i = 0; i < 4; i++) {
    state = addTugasanToCU(state, 'cu1');
  }
  assert.equal(state.config.cus[0].tugasanCount, 12);
  assert.equal(state.students[0].cuMarks.cu1.tugasan.length, 12);

  // Fill T9..T12 with 100
  state.students[0].cuMarks.cu1.tugasan[8] = 100;
  state.students[0].cuMarks.cu1.tugasan[9] = 100;
  state.students[0].cuMarks.cu1.tugasan[10] = 100;
  state.students[0].cuMarks.cu1.tugasan[11] = 100;

  const row = computeCURow(
    state.config.cus[0],
    1,
    state.students[0].cuMarks.cu1,
    60,
  );
  // 8 * 80 + 4 * 100 = 1040, avg = 86.67, 10% = 8.67
  assert.equal(row.tugasanFilledCount, 12);
  assert.equal(row.tugasanJumlah, 1040);
  assert.equal(row.tugasanPurata, 86.67);
  assert.equal(row.tugasanPeratusan, 8.67);

  // Removing T10 (index 9) shrinks count to 11 cleanly without clamping to 8
  const afterRemove = removeTugasanFromCU(state, 'cu1', 9);
  assert.equal(afterRemove.config.cus[0].tugasanCount, 11);
  assert.equal(afterRemove.students[0].cuMarks.cu1.tugasan.length, 11);
});

test('recalculates CU, Core Abilities, and Latihan Industri using custom JPK weights', () => {
  const customWeights = {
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
  };
  const marks: CUMarks = {
    kehadiran: 100,
    tugasan: [80, 80, null, null, null, null, null, null],
    ut: 90,
    kz: null,
    lt: null,
    ujianAmali: 85,
    paPengetahuan: 70,
    paPrestasi: 95,
  };

  const res = computeCURow(cu1, 1, marks, 60, customWeights);
  // tugasan: 80 * 15% = 12
  // teori: 90 * 15% = 13.5
  // pengetahuan (30%): 25.5 -> MySPIKE = (25.5 / 30) * 100 = 85
  // amali (40%): 85 * 40% = 34
  // PKK (70%): 25.5 + 34 = 59.5
  // PA peng (10%): 70 * 10% = 7
  // PA pres (20%): 95 * 20% = 19
  // PA (30%): 26
  // Overall: 59.5 + 26 = 85.5
  assert.equal(res.tugasanPeratusan, 12);
  assert.equal(res.teoriPeratusan, 13.5);
  assert.equal(res.peratusanPengetahuan21, 25.5);
  assert.equal(res.mySpikePengetahuan100, 85);
  assert.equal(res.peratusanPrestasi49, 34);
  assert.equal(res.peratusanPKK70, 59.5);
  assert.equal(res.peratusanPA9, 7);
  assert.equal(res.peratusanPA21, 19);
  assert.equal(res.peratusanPA30, 26);
  assert.equal(res.peratusKeseluruhan, 85.5);

  const ca = computeCoreAbilities(
    {
      tahap1: { pengetahuan: 80, prestasi: 90 },
      tahap2: { pengetahuan: null, prestasi: null },
      tahap3: { pengetahuan: null, prestasi: null },
    },
    customWeights,
  );
  // 80 * 40% + 90 * 60% = 32 + 54 = 86
  assert.equal(ca.tahap1Jumlah, 86);

  const li = computeLatihanIndustri(
    {
      kehadiranMelebihi80: 'YA',
      penyelia: 80,
      bukuLog: 90,
      laporanLI: 100,
    },
    customWeights,
  );
  // 80 * 20% + 90 * 40% + 100 * 40% = 16 + 36 + 40 = 92
  assert.equal(li, 92);
});

