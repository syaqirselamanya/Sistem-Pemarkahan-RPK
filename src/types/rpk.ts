export type NullableScore = number | null;

export interface CUConfig {
  id: string;
  kodCU: string;
  namaCU: string;
  cuDominan: boolean;
  tugasanCount: number;
}

export interface JPKWeights {
  tugasan: number;
  teori: number;
  amali: number;
  paPengetahuan: number;
  paPrestasi: number;
  caPengetahuan: number;
  caPrestasi: number;
  liPenyelia: number;
  liBukuLog: number;
  liLaporan: number;
}

export interface ProgramConfig {
  namaPB: string;
  noBatch: string;
  namaProgramNOSS: string;
  passThreshold: number;
  weights?: JPKWeights;
  namaPP: string;
  tarikhPP: string;
  namaPPD: string;
  tarikhPPD: string;
  namaPPL: string;
  tarikhPPL: string;
  tarikhKemaskini: string;
  cus: CUConfig[];
}

export interface CUMarks {
  kehadiran: NullableScore;
  tugasan: NullableScore[];
  ut: NullableScore;
  kz: NullableScore;
  lt: NullableScore;
  ujianAmali: NullableScore;
  paPengetahuan: NullableScore;
  paPrestasi: NullableScore;
}

export interface CoreAbilityRow {
  pengetahuan: NullableScore;
  prestasi: NullableScore;
}

export interface CoreAbilitiesMarks {
  tahap1: CoreAbilityRow;
  tahap2: CoreAbilityRow;
  tahap3: CoreAbilityRow;
}

export interface LatihanIndustriMarks {
  kehadiranMelebihi80: 'YA' | 'TIDAK' | '';
  penyelia: NullableScore;
  bukuLog: NullableScore;
  laporanLI: NullableScore;
}

export interface Student {
  id: string;
  nama: string;
  noKP: string;
  cuMarks: Record<string, CUMarks>;
  coreAbilities: CoreAbilitiesMarks;
  latihanIndustri: LatihanIndustriMarks;
}

export type CompetencyStatus = 'terampil' | 'belum-terampil' | 'belum-lengkap';

export interface ComputedCURow {
  cuId: string;
  bil: number;
  kodCU: string;
  namaCU: string;
  cuDominan: boolean;
  kehadiran: NullableScore;
  tugasanFilledCount: number;
  tugasanJumlah: number;
  tugasanPurata: number;
  tugasanPeratusan: number;
  teoriFilledCount: number;
  teoriJumlah: number;
  teoriPurata: number;
  teoriPeratusan: number;
  peratusanPengetahuan21: number;
  mySpikePengetahuan100: number;
  ujianAmali: NullableScore;
  prestasiJumlahMarkah: number;
  mySpikePrestasi100: number;
  peratusanPrestasi49: number;
  peratusanPKK70: number;
  paPengetahuan100: NullableScore;
  peratusanPA9: number;
  paPrestasi100: NullableScore;
  peratusanPA21: number;
  peratusanPA30: number;
  peratusKeseluruhan: number;
  hasAnyMark: boolean;
  isComplete: boolean;
  status: CompetencyStatus;
}

export interface ComputedCoreAbilities {
  tahap1Jumlah: number;
  tahap2Jumlah: number;
  tahap3Jumlah: number;
}

export interface ComputedStudentRPK {
  student: Student;
  rows: ComputedCURow[];
  coreAbilities: ComputedCoreAbilities;
  latihanIndustriJumlah: number;
  completedCUCount: number;
  passedCUCount: number;
  averageOverall: number;
  overallStatus: CompetencyStatus;
}

export interface AppState {
  config: ProgramConfig;
  students: Student[];
}

export interface BatchRecord extends AppState {
  id: string;
  createdAt: string;
}

export interface WorkspaceState {
  activeBatchId: string;
  batches: BatchRecord[];
}

export type ActiveTab =
  | 'dashboard'
  | 'cu-entry'
  | 'reports'
  | 'students'
  | 'settings';
