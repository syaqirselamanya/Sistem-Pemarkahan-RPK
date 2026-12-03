import * as XLSX from 'xlsx';
import type { AppState, CUMarks, Student } from '../types/rpk';
import {
  computeStudentRPK,
  createEmptyCUMarks,
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
  getActiveTugasanCount,
  parseScoreInput,
  roundTo,
  sanitizeSheetName,
} from './rpkCalculator';

function formatCellValue(val: number | null, decimals = 2): string | number {
  if (val === null || !Number.isFinite(val)) return '-';
  return roundTo(val, decimals);
}

/**
 * Generates a multi-sheet Excel (.xlsx) workbook with:
 * - Sheet 1: "RINGKASAN KELAS" (class overview across all CUs)
 * - Sheet 2..N+1: One sheet per trainee following the exact JPK/RPK2023/T123 layout
 *   so it can be uploaded directly to Google Sheets or printed from Excel.
 */
export function buildRPKWorkbook(state: AppState): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Class Summary
  const summaryHeaders = [
    'BIL',
    'NAMA PELATIH',
    'NO KAD PENGENALAN',
    ...state.config.cus.map((cu) => `${cu.kodCU} (%)`),
    'PURATA KESELURUHAN (%)',
    'CU LENGKAP',
    'STATUS',
  ];

  const summaryRows: Array<Array<string | number>> = [
    ['RINGKASAN REKOD PENILAIAN KREDIT (RPK) — JPK/RPK2023/T123'],
    [`NAMA PB: ${state.config.namaPB}`, '', `NO. BATCH: ${state.config.noBatch}`, `PROGRAM: ${state.config.namaProgramNOSS}`],
    [],
    summaryHeaders,
  ];

  state.students.forEach((student, idx) => {
    const computed = computeStudentRPK(student, state.config);
    const statusLabel =
      computed.overallStatus === 'terampil'
        ? 'TERAMPIL'
        : computed.overallStatus === 'belum-terampil'
          ? 'BELUM TERAMPIL'
          : 'BELUM LENGKAP';

    summaryRows.push([
      idx + 1,
      student.nama,
      student.noKP,
      ...computed.rows.map((r) => (r.hasAnyMark ? roundTo(r.peratusKeseluruhan, 2) : '-')),
      computed.averageOverall > 0 ? roundTo(computed.averageOverall, 2) : '-',
      `${computed.completedCUCount}/${state.config.cus.length}`,
      statusLabel,
    ]);
  });

  const summaryWs = XLSX.utils.aoa_to_sheet(summaryRows);
  summaryWs['!cols'] = [
    { wch: 5 },
    { wch: 42 },
    { wch: 18 },
    ...state.config.cus.map(() => ({ wch: 22 })),
    { wch: 22 },
    { wch: 14 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, summaryWs, 'RINGKASAN KELAS');

  // Individual Sheet per Student (1 sheet = 1 student, matching Google Sheets structure)
  const usedNames = new Set<string>(['RINGKASAN KELAS']);

  state.students.forEach((student, index) => {
    const computed = computeStudentRPK(student, state.config);

    let sheetName = sanitizeSheetName(student.nama, index + 1);
    if (usedNames.has(sheetName)) {
      const suffix = ` ${index + 1}`;
      sheetName = `${sheetName.slice(0, 31 - suffix.length)}${suffix}`;
    }
    usedNames.add(sheetName);

    const aoa: Array<Array<string | number>> = [
      Array(32).fill('').map((_, i) => (i === 31 ? 'JPK/RPK2023/T123' : '')),
      Array(32).fill('').map((_, i) => (i === 12 ? 'REKOD PENILAIAN KREDIT (RPK)' : '')),
      Array(32).fill('').map((_, i) => (i === 11 ? 'PENILAIAN KERJA KURSUS & PENILAIAN AKHIR - T1/T2/T3' : '')),
      [],
      [
        `NAMA PB : ${state.config.namaPB}`,
        '',
        '',
        '',
        '',
        `NAMA PELATIH : ${student.nama}`,
        ...Array(26).fill(''),
      ],
      [
        '',
        '',
        '',
        '',
        '',
        `NO KAD PENGENALAN : ${student.noKP}`,
        ...Array(26).fill(''),
      ],
      [
        `NO. BATCH: ${state.config.noBatch}`,
        '',
        '',
        '',
        '',
        'PENILAIAN KERJA KURSUS - PKK (70%)',
        ...Array(20).fill(''),
        'PENILAIAN AKHIR - PA (30%)',
        '',
        '',
        '',
        '',
        'PERATUS KESELURUHAN',
      ],
      [
        `NAMA / KOD PROGRAM NOSS: ${state.config.namaProgramNOSS}`,
        '',
        '',
        '',
        '',
        'PENGETAHUAN 21%',
        ...Array(16).fill(''),
        'PRESTASI 49%',
        '',
        '',
        '',
        'PENGETAHUAN 9%',
        '',
        'PRESTASI 21%',
        '',
        'Peratusan PA (30%)',
        '',
      ],
      [
        'BIL',
        'KOD CU',
        'NAMA CU',
        'CU DOMINAN',
        'KEHADIRAN',
        'T1',
        'T2',
        'T3',
        'T4',
        'T5',
        'T6',
        'T7',
        'T8',
        'Jumlah',
        'Purata',
        'Peratusan',
        'UT',
        'KZ',
        'LT',
        'Jumlah',
        'Purata',
        'Peratusan',
        'Jumlah Peratusan Pengetahuan (100%) - MySpike',
        'Peratusan Pengetahuan (21%)',
        'Ujian Amali (49%)',
        'Jumlah Peratusan Prestasi (100%) - MySpike',
        'Peratusan Prestasi (49%)',
        'Peratusan PKK (70%)',
        'PA Pengetahuan (100%) - MySpike',
        'Peratusan 9%',
        'PA Prestasi (100%) - MySpike',
        'Peratusan 21%',
        'Peratusan PA (30%)',
        'PERATUS KESELURUHAN',
      ],
    ];

    computed.rows.forEach((row, rowIndex) => {
      const raw = student.cuMarks[row.cuId] ?? createEmptyCUMarks();
      const cuConfig = state.config.cus[rowIndex];
      const activeCount = cuConfig ? getActiveTugasanCount(cuConfig) : 8;
      aoa.push([
        row.bil,
        row.kodCU,
        row.namaCU,
        row.cuDominan ? 'YA' : 'TIDAK',
        formatCellValue(row.kehadiran, 0),
        ...raw.tugasan.map((t, idx) =>
          idx < activeCount ? formatCellValue(t, 0) : '-',
        ),
        row.tugasanFilledCount > 0 ? row.tugasanJumlah : '-',
        row.tugasanFilledCount > 0 ? row.tugasanPurata : '-',
        row.tugasanFilledCount > 0 ? row.tugasanPeratusan : '-',
        formatCellValue(raw.ut, 0),
        formatCellValue(raw.kz, 0),
        formatCellValue(raw.lt, 0),
        row.teoriFilledCount > 0 ? row.teoriJumlah : '-',
        row.teoriFilledCount > 0 ? row.teoriPurata : '-',
        row.teoriFilledCount > 0 ? row.teoriPeratusan : '-',
        row.hasAnyMark ? row.mySpikePengetahuan100 : '-',
        row.hasAnyMark ? row.peratusanPengetahuan21 : '-',
        formatCellValue(raw.ujianAmali, 2),
        row.ujianAmali !== null ? row.mySpikePrestasi100 : '-',
        row.ujianAmali !== null ? row.peratusanPrestasi49 : '-',
        row.hasAnyMark ? row.peratusanPKK70 : '-',
        formatCellValue(raw.paPengetahuan, 2),
        row.paPengetahuan100 !== null ? row.peratusanPA9 : '-',
        formatCellValue(raw.paPrestasi, 2),
        row.paPrestasi100 !== null ? row.peratusanPA21 : '-',
        row.hasAnyMark ? row.peratusanPA30 : '-',
        row.hasAnyMark ? row.peratusKeseluruhan : '-',
      ]);
    });

    aoa.push([]);
    aoa.push([
      '',
      'CORE ABILITIES (CA) - T1/T2/T3',
      '',
      '',
      '',
      '',
      'LATIHAN INDUSTRI - T3 SAHAJA',
    ]);
    aoa.push([
      '',
      'TAHAP',
      'PENGETAHUAN 30%',
      'PRESTASI 70%',
      'JUMLAH MARKAH (100%) - MySpike',
      '',
      'KEHADIRAN > 80%',
      student.latihanIndustri.kehadiranMelebihi80 || 'YA / TIDAK',
    ]);
    aoa.push([
      '',
      'TAHAP 1',
      formatCellValue(student.coreAbilities.tahap1.pengetahuan, 2),
      formatCellValue(student.coreAbilities.tahap1.prestasi, 2),
      computed.coreAbilities.tahap1Jumlah,
      '',
      'PENYELIA (30%)',
      formatCellValue(student.latihanIndustri.penyelia, 2),
    ]);
    aoa.push([
      '',
      'TAHAP 2',
      formatCellValue(student.coreAbilities.tahap2.pengetahuan, 2),
      formatCellValue(student.coreAbilities.tahap2.prestasi, 2),
      computed.coreAbilities.tahap2Jumlah,
      '',
      'BUKU LOG (35%)',
      formatCellValue(student.latihanIndustri.bukuLog, 2),
    ]);
    aoa.push([
      '',
      'TAHAP 3',
      formatCellValue(student.coreAbilities.tahap3.pengetahuan, 2),
      formatCellValue(student.coreAbilities.tahap3.prestasi, 2),
      computed.coreAbilities.tahap3Jumlah,
      '',
      'LAPORAN LI (35%)',
      formatCellValue(student.latihanIndustri.laporanLI, 2),
    ]);
    aoa.push([
      '',
      '',
      '',
      '',
      '',
      '',
      'JUMLAH MARKAH (100%) - MySpike',
      computed.latihanIndustriJumlah,
    ]);
    aoa.push([]);
    aoa.push([
      `Disediakan oleh PP: ${state.config.namaPP}`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `Disemak oleh PPD: ${state.config.namaPPD}`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `Disahkan oleh PPL: ${state.config.namaPPL}`,
    ]);
    aoa.push([
      `TARIKH: ${state.config.tarikhPP}`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `TARIKH: ${state.config.tarikhPPD}`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      `TARIKH: ${state.config.tarikhPPL}`,
    ]);
    aoa.push([
      'NOTA: Nilai markah pada ruangan yang berwarna biru sahaja perlu dimasukkan ke dalam MySPIKE.',
    ]);

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 5 },
      { wch: 22 },
      { wch: 30 },
      { wch: 11 },
      { wch: 10 },
      ...Array(8).fill({ wch: 6 }),
      { wch: 8 },
      { wch: 8 },
      { wch: 10 },
      { wch: 6 },
      { wch: 6 },
      { wch: 6 },
      { wch: 8 },
      { wch: 8 },
      { wch: 10 },
      { wch: 14 },
      { wch: 12 },
      { wch: 11 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 14 },
      { wch: 11 },
      { wch: 14 },
      { wch: 11 },
      { wch: 12 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  return wb;
}

export function downloadRPKExcel(state: AppState): void {
  const wb = buildRPKWorkbook(state);
  const safeBatch = state.config.noBatch.replace(/[^a-zA-Z0-9_-]/g, '') || '1';
  const filename = `RPK_Batch_${safeBatch}_${state.students.length}_Pelatih.xlsx`;
  XLSX.writeFile(wb, filename);
}

export function downloadJSONBackup(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `e-RPK_Backup_Batch_${state.config.noBatch || '1'}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadWorkspaceJSONBackup(workspace: unknown, batchCount: number): void {
  const blob = new Blob([JSON.stringify(workspace, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `e-RPK_Backup_${batchCount}_Batch.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Imports students from an existing multi-sheet RPK Excel file (such as the user's Google Sheet export)
 * or a simple 2-column Nama/NoKP Excel file.
 */
export async function importRPKExcelFile(
  file: File,
  currentState: AppState,
): Promise<{ importedCount: number; students: Student[] }> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const importedStudents: Student[] = [];

  for (const sheetName of wb.SheetNames) {
    const upper = sheetName.toUpperCase();
    if (upper.includes('TEMPLATE') || upper.includes('RINGKASAN')) {
      continue;
    }

    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Array<string | number | undefined>>(ws, {
      header: 1,
      defval: '',
    });

    let nama = sheetName.trim();
    let noKP = '';

    // Scan top 12 rows for NAMA PELATIH and NO KAD PENGENALAN
    for (let r = 0; r < Math.min(12, rows.length); r++) {
      for (const cell of rows[r] ?? []) {
        const text = String(cell ?? '').trim();
        if (text.toUpperCase().startsWith('NAMA PELATIH')) {
          const val = text.split(':').slice(1).join(':').trim();
          if (val) nama = val;
        }
        if (text.toUpperCase().startsWith('NO KAD PENGENALAN')) {
          const val = text.split(':').slice(1).join(':').trim();
          if (val) noKP = val;
        }
      }
    }

    // Attempt to parse CU rows matching current config CU codes
    const cuMarks: Record<string, CUMarks> = {};
    for (const cu of currentState.config.cus) {
      cuMarks[cu.id] = createEmptyCUMarks();
    }

    for (const row of rows) {
      if (!row || row.length < 6) continue;
      const rowStrings = row.map((c) => String(c ?? '').trim());
      const matchedCU = currentState.config.cus.find((cu) =>
        rowStrings.some((cell) => cell.toUpperCase() === cu.kodCU.toUpperCase()),
      );
      if (matchedCU) {
        const kodIdx = rowStrings.findIndex(
          (cell) => cell.toUpperCase() === matchedCU.kodCU.toUpperCase(),
        );
        // Layout: KOD CU (+0), NAMA CU (+1), CU DOMINAN (+2), KEHADIRAN (+3), T1..T8 (+4..+11)
        const kehadiran = parseScoreInput(rowStrings[kodIdx + 3] ?? '');
        const tugasan: CUMarks['tugasan'] = [
          parseScoreInput(rowStrings[kodIdx + 4] ?? ''),
          parseScoreInput(rowStrings[kodIdx + 5] ?? ''),
          parseScoreInput(rowStrings[kodIdx + 6] ?? ''),
          parseScoreInput(rowStrings[kodIdx + 7] ?? ''),
          parseScoreInput(rowStrings[kodIdx + 8] ?? ''),
          parseScoreInput(rowStrings[kodIdx + 9] ?? ''),
          parseScoreInput(rowStrings[kodIdx + 10] ?? ''),
          parseScoreInput(rowStrings[kodIdx + 11] ?? ''),
        ];
        const ut = parseScoreInput(rowStrings[kodIdx + 15] ?? '');
        const kz = parseScoreInput(rowStrings[kodIdx + 16] ?? '');
        const lt = parseScoreInput(rowStrings[kodIdx + 17] ?? '');
        cuMarks[matchedCU.id] = {
          kehadiran,
          tugasan,
          ut,
          kz,
          lt,
          ujianAmali: parseScoreInput(rowStrings[kodIdx + 23] ?? ''),
          paPengetahuan: parseScoreInput(rowStrings[kodIdx + 27] ?? ''),
          paPrestasi: parseScoreInput(rowStrings[kodIdx + 29] ?? ''),
        };
      }
    }

    importedStudents.push({
      id: `pelatih-import-${Date.now()}-${importedStudents.length + 1}`,
      nama,
      noKP: noKP || `070101000${String(importedStudents.length + 1).padStart(3, '0')}`,
      cuMarks,
      coreAbilities: createEmptyCoreAbilities(),
      latihanIndustri: createEmptyLatihanIndustri(),
    });
  }

  return {
    importedCount: importedStudents.length,
    students: importedStudents,
  };
}
