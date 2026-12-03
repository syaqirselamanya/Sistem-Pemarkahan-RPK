import type { AppState, CUMarks, ProgramConfig, Student } from '../types/rpk';
import {
  createEmptyCUMarks,
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
} from '../utils/rpkCalculator';

export const DEFAULT_CONFIG: ProgramConfig = {
  namaPB: 'TODAK ACADEMY SDN BHD',
  noBatch: '1',
  namaProgramNOSS: 'PEMERINTAHAN MISI DRON (H512-001-3:2019)',
  passThreshold: 60,
  namaPP: 'Muhammad Syakir Bin Azman',
  tarikhPP: '30/11/2026',
  namaPPD: 'Nurul Huda Binti Kamaluddin',
  tarikhPPD: '30/11/2026',
  namaPPL: '',
  tarikhPPL: '',
  tarikhKemaskini: '19 OKTOBER 2023',
  cus: [
    {
      id: 'cu1',
      kodCU: 'J582-001-3:2019-CU1',
      namaCU: 'Operasi Asas & Keselamatan Penerbangan Dron',
      cuDominan: false,
      tugasanCount: 5,
    },
    {
      id: 'cu2',
      kodCU: 'J582-001-3:2019-CU2',
      namaCU: 'Perancangan Misi & Pemetaan Laluan',
      cuDominan: false,
      tugasanCount: 5,
    },
    {
      id: 'cu3',
      kodCU: 'J582-001-3:2019-CU3',
      namaCU: 'Pelaksanaan Pemerintahan Misi Dron',
      cuDominan: true,
      tugasanCount: 6,
    },
    {
      id: 'cu4',
      kodCU: 'J582-001-3:2019-CU4',
      namaCU: 'Penyelenggaraan & Pemeriksaan Pra-Terbang',
      cuDominan: false,
      tugasanCount: 4,
    },
    {
      id: 'cu5',
      kodCU: 'J582-001-3:2019-CU5',
      namaCU: 'Pemprosesan Data & Laporan Misi',
      cuDominan: false,
      tugasanCount: 8,
    },
  ],
};

interface RosterEntry {
  nama: string;
  noKP: string;
  seedOffset: number;
  profile: 'strong' | 'solid' | 'attention' | 'in-progress';
}

const ROSTER_25: RosterEntry[] = [
  { nama: 'Damia Insyirah Binti Abdullah', noKP: '070722060296', seedOffset: 0, profile: 'solid' },
  { nama: 'Mohd Adli Bin Khairuddin', noKP: '060418101425', seedOffset: 1, profile: 'strong' },
  { nama: 'Rania Iman Binti Ahmad Zaki', noKP: '070915140882', seedOffset: 2, profile: 'strong' },
  { nama: 'Muhammad Darius Afiq Bin Muhammad Saiful Nizam', noKP: '061103080519', seedOffset: 3, profile: 'solid' },
  { nama: 'Muhammad Shah Daniel Bin Mohd Shafie', noKP: '070228011247', seedOffset: 4, profile: 'solid' },
  { nama: 'Nur Aina Sofea Binti Roslan', noKP: '070512030644', seedOffset: 5, profile: 'strong' },
  { nama: 'Ahmad Harith Danial Bin Azhar', noKP: '060824100931', seedOffset: 6, profile: 'solid' },
  { nama: 'Siti Nur Batrisyia Binti Mohd Fauzi', noKP: '070309060418', seedOffset: 7, profile: 'strong' },
  { nama: 'Muhammad Amirul Hakim Bin Razak', noKP: '061214050773', seedOffset: 8, profile: 'attention' },
  { nama: 'Puteri Balqis Binti Zainal Abidin', noKP: '070601140236', seedOffset: 9, profile: 'solid' },
  { nama: 'Irfan Zikri Bin Norazman', noKP: '060930010855', seedOffset: 10, profile: 'solid' },
  { nama: 'Nurul Izzati Binti Shamsuddin', noKP: '070117080390', seedOffset: 11, profile: 'strong' },
  { nama: 'Muhammad Faris Haiqal Bin Ismail', noKP: '060711101109', seedOffset: 12, profile: 'in-progress' },
  { nama: 'Aisyah Humaira Binti Mohd Ridzuan', noKP: '070829020512', seedOffset: 13, profile: 'solid' },
  { nama: 'Danial Iskandar Bin Khairul Anuar', noKP: '060506040327', seedOffset: 14, profile: 'solid' },
  { nama: 'Nur Syafiqah Binti Abd Rahman', noKP: '070421070688', seedOffset: 15, profile: 'strong' },
  { nama: 'Muhammad Haziq Aiman Bin Hasbullah', noKP: '061019090441', seedOffset: 16, profile: 'solid' },
  { nama: 'Alia Natasha Binti Mohd Nizam', noKP: '070204110194', seedOffset: 17, profile: 'in-progress' },
  { nama: 'Wan Muhammad Luqman Bin Wan Yusof', noKP: '060327030765', seedOffset: 18, profile: 'solid' },
  { nama: 'Intan Suraya Binti Kamarulzaman', noKP: '070708100826', seedOffset: 19, profile: 'strong' },
  { nama: 'Muhammad Aqil Rayyan Bin Mohd Hafiz', noKP: '061125010539', seedOffset: 20, profile: 'attention' },
  { nama: 'Nurin Qistina Binti Mohd Nazri', noKP: '070902060172', seedOffset: 21, profile: 'solid' },
  { nama: 'Fakhrul Razi Bin Sulaiman', noKP: '060615080903', seedOffset: 22, profile: 'solid' },
  { nama: 'Sofea Adriana Binti Azmi', noKP: '070319140458', seedOffset: 23, profile: 'strong' },
  { nama: 'Muhammad Syahmi Bin Mohd Tarmizi', noKP: '060808050611', seedOffset: 24, profile: 'in-progress' },
];

function deterministicScore(seed: number, min: number, max: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  const frac = x - Math.floor(x);
  return Math.round(min + frac * (max - min));
}

function generateCUForStudent(
  studentIdx: number,
  cuIdx: number,
  profile: RosterEntry['profile'],
): CUMarks {
  // Exact screenshot tugasan & kuiz marks for Damia Insyirah Binti Abdullah (attendance manual = null)
  if (studentIdx === 0) {
    const damiaPreset: CUMarks[] = [
      {
        kehadiran: null,
        tugasan: [80, 60, 80, 70, 69, null, null, null],
        ut: null,
        kz: 63,
        lt: null,
        ujianAmali: 84,
        paPengetahuan: 82,
        paPrestasi: 90,
      },
      {
        kehadiran: null,
        tugasan: [68, 81, 63, 60, 63, null, null, null],
        ut: null,
        kz: null,
        lt: 65,
        ujianAmali: 86,
        paPengetahuan: 79,
        paPrestasi: 91,
      },
      {
        kehadiran: null,
        tugasan: [93, 85, 62, 72, 85, 60, null, null],
        ut: null,
        kz: 60,
        lt: null,
        ujianAmali: 78,
        paPengetahuan: 75,
        paPrestasi: 88,
      },
      {
        kehadiran: null,
        tugasan: [80, 85, 78, 65, null, null, null, null],
        ut: null,
        kz: 70,
        lt: null,
        ujianAmali: 88,
        paPengetahuan: 85,
        paPrestasi: 92,
      },
      {
        kehadiran: null,
        tugasan: [85, 74, 78, 70, 70, 63, 60, 88],
        ut: null,
        kz: 70,
        lt: null,
        ujianAmali: 80,
        paPengetahuan: 81,
        paPrestasi: 89,
      },
    ];
    return damiaPreset[cuIdx];
  }

  const taskCounts = [5, 5, 6, 4, 8];
  const count = taskCounts[cuIdx] ?? 5;
  const baseSeed = (studentIdx + 1) * 37 + (cuIdx + 1) * 19;

  // In-progress students have CU5 incomplete (simulating class currently finishing CU5)
  if (profile === 'in-progress' && cuIdx === 4) {
    const empty = createEmptyCUMarks();
    empty.kehadiran = null;
    empty.tugasan = [
      deterministicScore(baseSeed + 1, 72, 88),
      deterministicScore(baseSeed + 2, 70, 86),
      deterministicScore(baseSeed + 3, 74, 90),
      null,
      null,
      null,
      null,
      null,
    ];
    empty.kz = deterministicScore(baseSeed + 10, 68, 84);
    empty.ujianAmali = deterministicScore(baseSeed + 12, 72, 88);
    // PA not yet keyed in
    return empty;
  }

  const range =
    profile === 'strong'
      ? { min: 78, max: 97 }
      : profile === 'attention' && cuIdx === 2
        ? { min: 45, max: 58 }
        : { min: 65, max: 89 };

  const tugasan: CUMarks['tugasan'] = [null, null, null, null, null, null, null, null];
  for (let i = 0; i < count; i++) {
    tugasan[i] = deterministicScore(baseSeed + i * 3, range.min, range.max);
  }

  const teoriScore = deterministicScore(baseSeed + 25, range.min, range.max);
  const useLT = cuIdx === 1;
  const useUT = cuIdx === 0 && studentIdx % 2 === 1;

  return {
    kehadiran: null,
    tugasan,
    ut: useUT ? teoriScore : null,
    kz: !useUT && !useLT ? teoriScore : null,
    lt: useLT ? teoriScore : null,
    ujianAmali: deterministicScore(baseSeed + 41, range.min, Math.min(98, range.max + 2)),
    paPengetahuan: deterministicScore(baseSeed + 52, range.min, range.max),
    paPrestasi: deterministicScore(baseSeed + 63, range.min + 2, Math.min(99, range.max + 4)),
  };
}

export function createSeedState(): AppState {
  const students: Student[] = ROSTER_25.map((entry, idx) => {
    const cuMarks: Record<string, CUMarks> = {};
    DEFAULT_CONFIG.cus.forEach((cu, cuIdx) => {
      cuMarks[cu.id] = generateCUForStudent(idx, cuIdx, entry.profile);
    });

    const coreAbilities = createEmptyCoreAbilities();
    const latihanIndustri = createEmptyLatihanIndustri();

    return {
      id: `pelatih-${idx + 1}`,
      nama: entry.nama,
      noKP: entry.noKP,
      cuMarks,
      coreAbilities,
      latihanIndustri,
    };
  });

  return {
    config: DEFAULT_CONFIG,
    students,
  };
}
