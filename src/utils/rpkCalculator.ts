import type {
  AppState,
  CUConfig,
  CUMarks,
  CompetencyStatus,
  ComputedCURow,
  ComputedCoreAbilities,
  ComputedStudentRPK,
  CoreAbilitiesMarks,
  JPKWeights,
  LatihanIndustriMarks,
  NullableScore,
  ProgramConfig,
  Student,
} from '../types/rpk';

export const MIN_TUGASAN = 1;
export const MIN_SHEET_TUGASAN_COLS = 8;

export const DEFAULT_JPK_WEIGHTS: JPKWeights = {
  tugasan: 10,
  teori: 11,
  amali: 49,
  paPengetahuan: 9,
  paPrestasi: 21,
  caPengetahuan: 30,
  caPrestasi: 70,
  liPenyelia: 30,
  liBukuLog: 35,
  liLaporan: 35,
};

function sanitizeWeight(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return roundTo(Math.max(0, Math.min(100, num)), 2);
}

export function resolveJPKWeights(
  weights?: Partial<JPKWeights> | null,
): JPKWeights {
  return {
    tugasan: sanitizeWeight(weights?.tugasan, DEFAULT_JPK_WEIGHTS.tugasan),
    teori: sanitizeWeight(weights?.teori, DEFAULT_JPK_WEIGHTS.teori),
    amali: sanitizeWeight(weights?.amali, DEFAULT_JPK_WEIGHTS.amali),
    paPengetahuan: sanitizeWeight(
      weights?.paPengetahuan,
      DEFAULT_JPK_WEIGHTS.paPengetahuan,
    ),
    paPrestasi: sanitizeWeight(
      weights?.paPrestasi,
      DEFAULT_JPK_WEIGHTS.paPrestasi,
    ),
    caPengetahuan: sanitizeWeight(
      weights?.caPengetahuan,
      DEFAULT_JPK_WEIGHTS.caPengetahuan,
    ),
    caPrestasi: sanitizeWeight(
      weights?.caPrestasi,
      DEFAULT_JPK_WEIGHTS.caPrestasi,
    ),
    liPenyelia: sanitizeWeight(
      weights?.liPenyelia,
      DEFAULT_JPK_WEIGHTS.liPenyelia,
    ),
    liBukuLog: sanitizeWeight(
      weights?.liBukuLog,
      DEFAULT_JPK_WEIGHTS.liBukuLog,
    ),
    liLaporan: sanitizeWeight(
      weights?.liLaporan,
      DEFAULT_JPK_WEIGHTS.liLaporan,
    ),
  };
}

export interface DerivedWeightTotals {
  pengetahuan: number;
  pkk: number;
  pa: number;
  totalCU: number;
  totalCA: number;
  totalLI: number;
}

export function getDerivedWeightTotals(
  weightsInput?: Partial<JPKWeights> | null,
): DerivedWeightTotals {
  const w = resolveJPKWeights(weightsInput);
  const pengetahuan = roundTo(w.tugasan + w.teori, 2);
  const pkk = roundTo(pengetahuan + w.amali, 2);
  const pa = roundTo(w.paPengetahuan + w.paPrestasi, 2);
  const totalCU = roundTo(pkk + pa, 2);
  const totalCA = roundTo(w.caPengetahuan + w.caPrestasi, 2);
  const totalLI = roundTo(w.liPenyelia + w.liBukuLog + w.liLaporan, 2);
  return { pengetahuan, pkk, pa, totalCU, totalCA, totalLI };
}

export function createEmptyCUMarks(
  tugasanCount = MIN_SHEET_TUGASAN_COLS,
): CUMarks {
  const len = Math.max(MIN_SHEET_TUGASAN_COLS, Math.floor(tugasanCount));
  return {
    kehadiran: null,
    tugasan: Array.from({ length: len }, () => null),
    ut: null,
    kz: null,
    lt: null,
    ujianAmali: null,
    paPengetahuan: null,
    paPrestasi: null,
  };
}

export function createEmptyCoreAbilities(): CoreAbilitiesMarks {
  return {
    tahap1: { pengetahuan: null, prestasi: null },
    tahap2: { pengetahuan: null, prestasi: null },
    tahap3: { pengetahuan: null, prestasi: null },
  };
}

export function createEmptyLatihanIndustri(): LatihanIndustriMarks {
  return {
    kehadiranMelebihi80: '',
    penyelia: null,
    bukuLog: null,
    laporanLI: null,
  };
}

export function parseScoreInput(raw: string): NullableScore {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-') {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return Math.max(0, Math.min(100, parsed));
}

export function roundTo(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatScore(value: NullableScore, decimals = 2, emptyText = '-'): string {
  if (value === null || !Number.isFinite(value)) {
    return emptyText;
  }
  return value.toFixed(decimals);
}

export function formatCompactNumber(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) {
    return '0';
  }
  const rounded = roundTo(value, maxDecimals);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

/**
 * Computes one Competency Unit (CU) row according to JPK/RPK2023/T123 rules
 * using the configured JPK percentage weights (defaults: 10/11/49/9/21):
 * - Kertas Tugasan (w.tugasan%): Average of filled T1..TN scores * (w.tugasan / 100)
 * - Ujian Teori / Kuiz / Laporan Tugasan (w.teori%): Average of filled UT/KZ/LT scores * (w.teori / 100)
 * - Peratusan Pengetahuan = Tugasan + Teori
 * - Jumlah Peratusan Pengetahuan (100%) - MySPIKE = (Peratusan Pengetahuan / (w.tugasan + w.teori)) * 100
 * - Prestasi (w.amali%): Ujian Amali * (w.amali / 100); MySPIKE Prestasi (100%) = Ujian Amali
 * - Peratusan PKK = Peratusan Pengetahuan + Peratusan Prestasi
 * - PA Pengetahuan (w.paPengetahuan%) = PA Pengetahuan (100%) * (w.paPengetahuan / 100)
 * - PA Prestasi (w.paPrestasi%) = PA Prestasi (100%) * (w.paPrestasi / 100)
 * - Peratusan PA = PA Pengetahuan + PA Prestasi
 * - Peratus Keseluruhan = Peratusan PKK + Peratusan PA
 */
export function getActiveTugasanCount(cu: Pick<CUConfig, 'tugasanCount'>): number {
  const count = Number.isFinite(cu.tugasanCount) ? Math.floor(cu.tugasanCount) : 5;
  return Math.max(MIN_TUGASAN, count);
}

export function getSheetTugasanColumnCount(
  cus: Array<Pick<CUConfig, 'tugasanCount'>>,
): number {
  const maxActive = cus.reduce(
    (max, cu) => Math.max(max, getActiveTugasanCount(cu)),
    MIN_SHEET_TUGASAN_COLS,
  );
  return Math.max(MIN_SHEET_TUGASAN_COLS, maxActive);
}

export function computeCURow(
  cu: CUConfig,
  bil: number,
  marksInput: CUMarks | undefined,
  passThreshold = 60,
  weightsInput?: Partial<JPKWeights> | null,
): ComputedCURow {
  const marks = marksInput ?? createEmptyCUMarks();
  const activeCount = getActiveTugasanCount(cu);
  const weights = resolveJPKWeights(weightsInput);
  const pengetahuanWeight = weights.tugasan + weights.teori;

  const filledTugasan = marks.tugasan
    .slice(0, activeCount)
    .filter((score): score is number => score !== null && Number.isFinite(score));
  const tugasanFilledCount = filledTugasan.length;
  const tugasanJumlah = filledTugasan.reduce((sum, score) => sum + score, 0);
  const tugasanPurata = tugasanFilledCount > 0 ? tugasanJumlah / tugasanFilledCount : 0;
  const tugasanPeratusan = tugasanPurata * (weights.tugasan / 100);

  const teoriInputs = [marks.ut, marks.kz, marks.lt].filter(
    (score): score is number => score !== null && Number.isFinite(score),
  );
  const teoriFilledCount = teoriInputs.length;
  const teoriJumlah = teoriInputs.reduce((sum, score) => sum + score, 0);
  const teoriPurata = teoriFilledCount > 0 ? teoriJumlah / teoriFilledCount : 0;
  const teoriPeratusan = teoriPurata * (weights.teori / 100);

  const peratusanPengetahuan21 = tugasanPeratusan + teoriPeratusan;
  const mySpikePengetahuan100 =
    pengetahuanWeight > 0 && peratusanPengetahuan21 > 0
      ? (peratusanPengetahuan21 / pengetahuanWeight) * 100
      : 0;

  const ujianAmaliVal = marks.ujianAmali ?? 0;
  const prestasiJumlahMarkah = ujianAmaliVal;
  const mySpikePrestasi100 = ujianAmaliVal;
  const peratusanPrestasi49 = ujianAmaliVal * (weights.amali / 100);

  const peratusanPKK70 = peratusanPengetahuan21 + peratusanPrestasi49;

  const paPengetahuanVal = marks.paPengetahuan ?? 0;
  const peratusanPA9 = paPengetahuanVal * (weights.paPengetahuan / 100);

  const paPrestasiVal = marks.paPrestasi ?? 0;
  const peratusanPA21 = paPrestasiVal * (weights.paPrestasi / 100);

  const peratusanPA30 = peratusanPA9 + peratusanPA21;
  const peratusKeseluruhan = peratusanPKK70 + peratusanPA30;

  const hasAnyMark =
    tugasanFilledCount > 0 ||
    teoriFilledCount > 0 ||
    marks.ujianAmali !== null ||
    marks.paPengetahuan !== null ||
    marks.paPrestasi !== null;

  const isComplete =
    tugasanFilledCount > 0 &&
    teoriFilledCount > 0 &&
    marks.ujianAmali !== null &&
    marks.paPengetahuan !== null &&
    marks.paPrestasi !== null;

  let status: CompetencyStatus = 'belum-lengkap';
  if (isComplete) {
    const attendanceOk = marks.kehadiran === null || marks.kehadiran >= 80;
    const scoreOk =
      roundTo(peratusKeseluruhan, 2) >= passThreshold &&
      roundTo(mySpikePengetahuan100, 2) >= passThreshold &&
      roundTo(mySpikePrestasi100, 2) >= passThreshold &&
      roundTo(paPengetahuanVal, 2) >= passThreshold &&
      roundTo(paPrestasiVal, 2) >= passThreshold;
    status = attendanceOk && scoreOk ? 'terampil' : 'belum-terampil';
  }

  return {
    cuId: cu.id,
    bil,
    kodCU: cu.kodCU,
    namaCU: cu.namaCU,
    cuDominan: cu.cuDominan,
    kehadiran: marks.kehadiran,
    tugasanFilledCount,
    tugasanJumlah: roundTo(tugasanJumlah, 2),
    tugasanPurata: roundTo(tugasanPurata, 2),
    tugasanPeratusan: roundTo(tugasanPeratusan, 2),
    teoriFilledCount,
    teoriJumlah: roundTo(teoriJumlah, 2),
    teoriPurata: roundTo(teoriPurata, 2),
    teoriPeratusan: roundTo(teoriPeratusan, 2),
    peratusanPengetahuan21: roundTo(peratusanPengetahuan21, 2),
    mySpikePengetahuan100: roundTo(mySpikePengetahuan100, 2),
    ujianAmali: marks.ujianAmali,
    prestasiJumlahMarkah: roundTo(prestasiJumlahMarkah, 2),
    mySpikePrestasi100: roundTo(mySpikePrestasi100, 2),
    peratusanPrestasi49: roundTo(peratusanPrestasi49, 2),
    peratusanPKK70: roundTo(peratusanPKK70, 2),
    paPengetahuan100: marks.paPengetahuan,
    peratusanPA9: roundTo(peratusanPA9, 2),
    paPrestasi100: marks.paPrestasi,
    peratusanPA21: roundTo(peratusanPA21, 2),
    peratusanPA30: roundTo(peratusanPA30, 2),
    peratusKeseluruhan: roundTo(peratusKeseluruhan, 2),
    hasAnyMark,
    isComplete,
    status,
  };
}

export function computeCoreAbilities(
  ca: CoreAbilitiesMarks,
  weightsInput?: Partial<JPKWeights> | null,
): ComputedCoreAbilities {
  const weights = resolveJPKWeights(weightsInput);
  const calc = (pengetahuan: NullableScore, prestasi: NullableScore): number => {
    if (pengetahuan === null && prestasi === null) return 0;
    const p = pengetahuan ?? 0;
    const pr = prestasi ?? 0;
    return roundTo(
      p * (weights.caPengetahuan / 100) + pr * (weights.caPrestasi / 100),
      2,
    );
  };

  return {
    tahap1Jumlah: calc(ca.tahap1.pengetahuan, ca.tahap1.prestasi),
    tahap2Jumlah: calc(ca.tahap2.pengetahuan, ca.tahap2.prestasi),
    tahap3Jumlah: calc(ca.tahap3.pengetahuan, ca.tahap3.prestasi),
  };
}

export function computeLatihanIndustri(
  li: LatihanIndustriMarks,
  weightsInput?: Partial<JPKWeights> | null,
): number {
  if (li.penyelia === null && li.bukuLog === null && li.laporanLI === null) {
    return 0;
  }
  const weights = resolveJPKWeights(weightsInput);
  const penyelia = li.penyelia ?? 0;
  const bukuLog = li.bukuLog ?? 0;
  const laporanLI = li.laporanLI ?? 0;
  return roundTo(
    penyelia * (weights.liPenyelia / 100) +
      bukuLog * (weights.liBukuLog / 100) +
      laporanLI * (weights.liLaporan / 100),
    2,
  );
}

export function computeStudentRPK(
  student: Student,
  config: ProgramConfig,
): ComputedStudentRPK {
  const weights = resolveJPKWeights(config.weights);
  const rows = config.cus.map((cu, index) =>
    computeCURow(
      cu,
      index + 1,
      student.cuMarks[cu.id],
      config.passThreshold,
      weights,
    ),
  );
  const coreAbilities = computeCoreAbilities(student.coreAbilities, weights);
  const latihanIndustriJumlah = computeLatihanIndustri(
    student.latihanIndustri,
    weights,
  );

  const completedRows = rows.filter((row) => row.isComplete);
  const passedRows = rows.filter((row) => row.status === 'terampil');
  const rowsWithMarks = rows.filter((row) => row.hasAnyMark);

  const averageOverall =
    rowsWithMarks.length > 0
      ? roundTo(
          rowsWithMarks.reduce((acc, row) => acc + row.peratusKeseluruhan, 0) /
            rowsWithMarks.length,
          2,
        )
      : 0;

  let overallStatus: CompetencyStatus = 'belum-lengkap';
  if (rows.length > 0 && completedRows.length === rows.length) {
    overallStatus = passedRows.length === rows.length ? 'terampil' : 'belum-terampil';
  } else if (rows.some((row) => row.status === 'belum-terampil')) {
    overallStatus = 'belum-terampil';
  }

  return {
    student,
    rows,
    coreAbilities,
    latihanIndustriJumlah,
    completedCUCount: completedRows.length,
    passedCUCount: passedRows.length,
    averageOverall,
    overallStatus,
  };
}

export interface ClassSummaryStats {
  totalStudents: number;
  terampilCount: number;
  belumTerampilCount: number;
  belumLengkapCount: number;
  classAverageOverall: number;
  cuCompletionRates: Array<{
    cuId: string;
    kodCU: string;
    completedCount: number;
    passedCount: number;
    averageOverall: number;
  }>;
}

export function computeClassSummary(state: AppState): ClassSummaryStats {
  const computed = state.students.map((student) =>
    computeStudentRPK(student, state.config),
  );

  const totalStudents = computed.length;
  const terampilCount = computed.filter((s) => s.overallStatus === 'terampil').length;
  const belumTerampilCount = computed.filter(
    (s) => s.overallStatus === 'belum-terampil',
  ).length;
  const belumLengkapCount = computed.filter(
    (s) => s.overallStatus === 'belum-lengkap',
  ).length;

  const activeStudents = computed.filter((s) => s.averageOverall > 0);
  const classAverageOverall =
    activeStudents.length > 0
      ? roundTo(
          activeStudents.reduce((sum, s) => sum + s.averageOverall, 0) /
            activeStudents.length,
          2,
        )
      : 0;

  const cuCompletionRates = state.config.cus.map((cu) => {
    const cuRows = computed
      .map((s) => s.rows.find((r) => r.cuId === cu.id))
      .filter((r): r is ComputedCURow => Boolean(r));
    const completedCount = cuRows.filter((r) => r.isComplete).length;
    const passedCount = cuRows.filter((r) => r.status === 'terampil').length;
    const scored = cuRows.filter((r) => r.hasAnyMark);
    const averageOverall =
      scored.length > 0
        ? roundTo(
            scored.reduce((sum, r) => sum + r.peratusKeseluruhan, 0) / scored.length,
            2,
          )
        : 0;

    return {
      cuId: cu.id,
      kodCU: cu.kodCU,
      completedCount,
      passedCount,
      averageOverall,
    };
  });

  return {
    totalStudents,
    terampilCount,
    belumTerampilCount,
    belumLengkapCount,
    classAverageOverall,
    cuCompletionRates,
  };
}

export function sanitizeSheetName(name: string, fallbackIndex: number): string {
  const cleaned = name
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    return `Pelatih ${fallbackIndex}`;
  }
  return cleaned.slice(0, 31);
}

export function validateStudentForm(nama: string, noKP: string): {
  valid: boolean;
  errors: { nama?: string; noKP?: string };
} {
  const errors: { nama?: string; noKP?: string } = {};
  const trimmedName = nama.trim();
  const trimmedIC = noKP.trim();

  if (trimmedName.length < 3) {
    errors.nama = 'Sila masukkan nama penuh pelatih (sekurang-kurangnya 3 aksara).';
  }
  if (!/^[0-9-]{6,14}$/.test(trimmedIC)) {
    errors.noKP = 'No. Kad Pengenalan mesti mengandungi 6–14 digit (contoh: 070101010001).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function addTugasanToCU(state: AppState, cuId: string): AppState {
  const targetCU = state.config.cus.find((c) => c.id === cuId);
  if (!targetCU) return state;
  const nextCount = getActiveTugasanCount(targetCU) + 1;

  return {
    config: {
      ...state.config,
      cus: state.config.cus.map((cu) =>
        cu.id === cuId ? { ...cu, tugasanCount: nextCount } : cu,
      ),
    },
    students: state.students.map((student) => {
      const existing = student.cuMarks[cuId] ?? createEmptyCUMarks(nextCount);
      const nextTugasan: NullableScore[] = [...existing.tugasan];
      while (nextTugasan.length < nextCount) {
        nextTugasan.push(null);
      }
      return {
        ...student,
        cuMarks: {
          ...student.cuMarks,
          [cuId]: {
            ...existing,
            tugasan: nextTugasan,
          },
        },
      };
    }),
  };
}

export function removeTugasanFromCU(
  state: AppState,
  cuId: string,
  tugasanIndex: number,
): AppState {
  const targetCU = state.config.cus.find((c) => c.id === cuId);
  if (!targetCU) return state;
  const currentCount = getActiveTugasanCount(targetCU);
  if (currentCount <= MIN_TUGASAN) return state;
  if (tugasanIndex < 0 || tugasanIndex >= currentCount) return state;

  const nextCount = currentCount - 1;

  return {
    config: {
      ...state.config,
      cus: state.config.cus.map((cu) =>
        cu.id === cuId ? { ...cu, tugasanCount: nextCount } : cu,
      ),
    },
    students: state.students.map((student) => {
      const existing = student.cuMarks[cuId] ?? createEmptyCUMarks(nextCount);
      const nextTugasan: NullableScore[] = [...existing.tugasan];
      while (nextTugasan.length < currentCount) {
        nextTugasan.push(null);
      }
      nextTugasan.splice(tugasanIndex, 1);
      const minLen = Math.max(MIN_SHEET_TUGASAN_COLS, nextCount);
      while (nextTugasan.length < minLen) {
        nextTugasan.push(null);
      }
      return {
        ...student,
        cuMarks: {
          ...student.cuMarks,
          [cuId]: {
            ...existing,
            tugasan: nextTugasan,
          },
        },
      };
    }),
  };
}
