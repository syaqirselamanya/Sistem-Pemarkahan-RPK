import type {
  AppState,
  CUConfig,
  CUMarks,
  CompetencyStatus,
  ComputedCURow,
  ComputedCoreAbilities,
  ComputedStudentRPK,
  CoreAbilitiesMarks,
  LatihanIndustriMarks,
  NullableScore,
  ProgramConfig,
  Student,
} from '../types/rpk';

export function createEmptyCUMarks(): CUMarks {
  return {
    kehadiran: null,
    tugasan: [null, null, null, null, null, null, null, null],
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
 * Computes one Competency Unit (CU) row according to official JPK/RPK2023/T123 rules:
 * - Kertas Tugasan (10%): Average of filled T1..T8 scores * 10%
 * - Ujian Teori / Kuiz / Laporan Tugasan (11%): Average of filled UT/KZ/LT scores * 11%
 * - Peratusan Pengetahuan (21%) = Tugasan (10%) + Teori (11%)
 * - Jumlah Peratusan Pengetahuan (100%) - MySPIKE = (Peratusan Pengetahuan 21% / 21) * 100
 * - Prestasi (49%): Ujian Amali * 49%; MySPIKE Prestasi (100%) = Ujian Amali
 * - Peratusan PKK (70%) = Peratusan Pengetahuan (21%) + Peratusan Prestasi (49%)
 * - PA Pengetahuan (9%) = PA Pengetahuan (100%) * 9%
 * - PA Prestasi (21%) = PA Prestasi (100%) * 21%
 * - Peratusan PA (30%) = PA Pengetahuan (9%) + PA Prestasi (21%)
 * - Peratus Keseluruhan = Peratusan PKK (70%) + Peratusan PA (30%)
 */
export const MIN_TUGASAN = 1;
export const MAX_TUGASAN = 8;

export function getActiveTugasanCount(cu: Pick<CUConfig, 'tugasanCount'>): number {
  const count = Number.isFinite(cu.tugasanCount) ? Math.floor(cu.tugasanCount) : 5;
  return Math.max(MIN_TUGASAN, Math.min(MAX_TUGASAN, count));
}

export function computeCURow(
  cu: CUConfig,
  bil: number,
  marksInput: CUMarks | undefined,
  passThreshold = 60,
): ComputedCURow {
  const marks = marksInput ?? createEmptyCUMarks();
  const activeCount = getActiveTugasanCount(cu);

  const filledTugasan = marks.tugasan
    .slice(0, activeCount)
    .filter((score): score is number => score !== null && Number.isFinite(score));
  const tugasanFilledCount = filledTugasan.length;
  const tugasanJumlah = filledTugasan.reduce((sum, score) => sum + score, 0);
  const tugasanPurata = tugasanFilledCount > 0 ? tugasanJumlah / tugasanFilledCount : 0;
  const tugasanPeratusan = tugasanPurata * 0.1;

  const teoriInputs = [marks.ut, marks.kz, marks.lt].filter(
    (score): score is number => score !== null && Number.isFinite(score),
  );
  const teoriFilledCount = teoriInputs.length;
  const teoriJumlah = teoriInputs.reduce((sum, score) => sum + score, 0);
  const teoriPurata = teoriFilledCount > 0 ? teoriJumlah / teoriFilledCount : 0;
  const teoriPeratusan = teoriPurata * 0.11;

  const peratusanPengetahuan21 = tugasanPeratusan + teoriPeratusan;
  const mySpikePengetahuan100 =
    peratusanPengetahuan21 > 0 ? (peratusanPengetahuan21 / 21) * 100 : 0;

  const ujianAmaliVal = marks.ujianAmali ?? 0;
  const prestasiJumlahMarkah = ujianAmaliVal;
  const mySpikePrestasi100 = ujianAmaliVal;
  const peratusanPrestasi49 = ujianAmaliVal * 0.49;

  const peratusanPKK70 = peratusanPengetahuan21 + peratusanPrestasi49;

  const paPengetahuanVal = marks.paPengetahuan ?? 0;
  const peratusanPA9 = paPengetahuanVal * 0.09;

  const paPrestasiVal = marks.paPrestasi ?? 0;
  const peratusanPA21 = paPrestasiVal * 0.21;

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

export function computeCoreAbilities(ca: CoreAbilitiesMarks): ComputedCoreAbilities {
  const calc = (pengetahuan: NullableScore, prestasi: NullableScore): number => {
    if (pengetahuan === null && prestasi === null) return 0;
    const p = pengetahuan ?? 0;
    const pr = prestasi ?? 0;
    return roundTo(p * 0.3 + pr * 0.7, 2);
  };

  return {
    tahap1Jumlah: calc(ca.tahap1.pengetahuan, ca.tahap1.prestasi),
    tahap2Jumlah: calc(ca.tahap2.pengetahuan, ca.tahap2.prestasi),
    tahap3Jumlah: calc(ca.tahap3.pengetahuan, ca.tahap3.prestasi),
  };
}

export function computeLatihanIndustri(li: LatihanIndustriMarks): number {
  if (li.penyelia === null && li.bukuLog === null && li.laporanLI === null) {
    return 0;
  }
  const penyelia = li.penyelia ?? 0;
  const bukuLog = li.bukuLog ?? 0;
  const laporanLI = li.laporanLI ?? 0;
  return roundTo(penyelia * 0.3 + bukuLog * 0.35 + laporanLI * 0.35, 2);
}

export function computeStudentRPK(
  student: Student,
  config: ProgramConfig,
): ComputedStudentRPK {
  const rows = config.cus.map((cu, index) =>
    computeCURow(cu, index + 1, student.cuMarks[cu.id], config.passThreshold),
  );
  const coreAbilities = computeCoreAbilities(student.coreAbilities);
  const latihanIndustriJumlah = computeLatihanIndustri(student.latihanIndustri);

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
    errors.noKP = 'No. Kad Pengenalan mesti mengandungi 6–14 digit (contoh: 070722060296).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function addTugasanToCU(state: AppState, cuId: string): AppState {
  const targetCU = state.config.cus.find((c) => c.id === cuId);
  if (!targetCU) return state;
  const currentCount = getActiveTugasanCount(targetCU);
  if (currentCount >= MAX_TUGASAN) return state;

  return {
    ...state,
    config: {
      ...state.config,
      cus: state.config.cus.map((cu) =>
        cu.id === cuId ? { ...cu, tugasanCount: currentCount + 1 } : cu,
      ),
    },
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

  return {
    config: {
      ...state.config,
      cus: state.config.cus.map((cu) =>
        cu.id === cuId ? { ...cu, tugasanCount: currentCount - 1 } : cu,
      ),
    },
    students: state.students.map((student) => {
      const existing = student.cuMarks[cuId] ?? createEmptyCUMarks();
      const nextTugasan: NullableScore[] = [...existing.tugasan];
      nextTugasan.splice(tugasanIndex, 1);
      while (nextTugasan.length < MAX_TUGASAN) {
        nextTugasan.push(null);
      }
      return {
        ...student,
        cuMarks: {
          ...student.cuMarks,
          [cuId]: {
            ...existing,
            tugasan: nextTugasan.slice(0, MAX_TUGASAN) as CUMarks['tugasan'],
          },
        },
      };
    }),
  };
}
