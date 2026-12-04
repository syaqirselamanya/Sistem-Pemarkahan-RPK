import { jsPDF } from 'jspdf';
import autoTable, { type CellInput, type Styles } from 'jspdf-autotable';
import type { ProgramConfig, Student } from '../types/rpk';
import {
  computeStudentRPK,
  createEmptyCUMarks,
  formatCompactNumber,
  formatScore,
  getActiveTugasanCount,
  getDerivedWeightTotals,
  getSheetTugasanColumnCount,
  resolveJPKWeights,
} from './rpkCalculator';

// A3 Landscape dimensions (420mm x 297mm) with symmetric centered margins
const PAGE_WIDTH_MM = 420;
const PAGE_HEIGHT_MM = 297;
const MARGIN_X_MM = 10;
const USABLE_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_X_MM * 2; // 400mm
const MIN_MARGIN_Y_MM = 10;

const COLOR_YELLOW: [number, number, number] = [255, 255, 0];
const COLOR_PEACH: [number, number, number] = [244, 176, 132];
const COLOR_PEACH_SOFT: [number, number, number] = [252, 228, 214];
const COLOR_BLUE: [number, number, number] = [0, 176, 240];
const COLOR_GRAY: [number, number, number] = [242, 242, 242];
const COLOR_WHITE: [number, number, number] = [255, 255, 255];
const COLOR_BLACK: [number, number, number] = [0, 0, 0];

/**
 * Column weights engineered so every Malay header word ("Jumlah", "Purata",
 * "Peratusan", "KEHADIRAN", "DOMINAN", "Pengetahuan", "KESELURUHAN") fits
 * cleanly without mid-word character splits, matching the HTML Report Preview.
 */
export function getRPKColumnWeights(sheetTugasanCols: number): number[] {
  const tugasanWeight = 46.0 / sheetTugasanCols;
  return [
    6.5, // 0: BIL
    19.0, // 1: KOD CU
    29.0, // 2: NAMA CU
    13.5, // 3: CU DOMINAN
    15.0, // 4: KEHADIRAN
    ...Array.from({ length: sheetTugasanCols }, () => tugasanWeight),
    11.5, 11.0, 13.5, // Tugasan: Jumlah, Purata, Peratusan
    6.5, 6.5, 6.5, // UT, KZ, LT
    11.5, 11.0, 13.5, // Teori: Jumlah, Purata, Peratusan
    16.0, 15.5, // MySpike Peng (100%), Peratusan Peng
    12.5, 12.5, 14.5, 14.0, // Ujian Amali, Jumlah Markah, MySpike Pres, Peratusan Pres
    13.5, // Peratusan PKK
    13.5, 13.5, // PA Peng 100%, Peratusan
    13.5, 13.5, // PA Pres 100%, Peratusan
    13.5, // Peratusan PA
    18.5, // PERATUS KESELURUHAN
  ];
}

export function getNormalizedColumnStyles(
  sheetTugasanCols: number,
): Record<number, Partial<Styles>> {
  const colWeights = getRPKColumnWeights(sheetTugasanCols);
  const total = colWeights.reduce((sum, w) => sum + w, 0);
  const styles: Record<number, Partial<Styles>> = {};
  colWeights.forEach((w, idx) => {
    styles[idx] = {
      cellWidth: (w / total) * USABLE_WIDTH_MM,
      halign: idx === 2 ? 'left' : 'center',
    };
  });
  return styles;
}

function sanitizeFileSegment(text: string): string {
  return (
    text
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'RPK'
  );
}

/**
 * Renders the full RPK sheet onto `doc` starting at `originY` and returns the
 * bottom Y coordinate (mm) so callers can compute exact vertical centering.
 */
function drawStudentSheetAtY(
  doc: jsPDF,
  student: Student,
  config: ProgramConfig,
  originY: number,
): number {
  const computed = computeStudentRPK(student, config);
  const weights = resolveJPKWeights(config.weights);
  const weightTotals = getDerivedWeightTotals(weights);
  const sheetTugasanCols = getSheetTugasanColumnCount(config.cus);

  const wTugasan = formatCompactNumber(weights.tugasan);
  const wTeori = formatCompactNumber(weights.teori);
  const wPengetahuan = formatCompactNumber(weightTotals.pengetahuan);
  const wAmali = formatCompactNumber(weights.amali);
  const wPKK = formatCompactNumber(weightTotals.pkk);
  const wPAPeng = formatCompactNumber(weights.paPengetahuan);
  const wPAPres = formatCompactNumber(weights.paPrestasi);
  const wPA = formatCompactNumber(weightTotals.pa);
  const wCAPeng = formatCompactNumber(weights.caPengetahuan);
  const wCAPres = formatCompactNumber(weights.caPrestasi);
  const wLIPenyelia = formatCompactNumber(weights.liPenyelia);
  const wLIBukuLog = formatCompactNumber(weights.liBukuLog);
  const wLILaporan = formatCompactNumber(weights.liLaporan);

  // Top-right official form code
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(0, 0, 0);
  doc.text('JPK/RPK2023/T123', PAGE_WIDTH_MM - MARGIN_X_MM, originY + 3.5, {
    align: 'right',
  });

  // Main official centered title
  doc.setFontSize(13.5);
  doc.text('REKOD PENILAIAN KREDIT (RPK)', PAGE_WIDTH_MM / 2, originY + 8, {
    align: 'center',
  });
  doc.setFontSize(10.5);
  doc.text(
    'PENILAIAN KERJA KURSUS & PENILAIAN AKHIR - T1/T2/T3',
    PAGE_WIDTH_MM / 2,
    originY + 13,
    { align: 'center' },
  );

  const head: CellInput[][] = [
    // Row 1: NAMA PB & NAMA PELATIH
    [
      {
        content: `NAMA PB : ${config.namaPB.toUpperCase()}`,
        colSpan: 5,
        rowSpan: 2,
        styles: {
          halign: 'left',
          valign: 'top',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 7.8,
        },
      },
      {
        content: `NAMA PELATIH : ${student.nama}`,
        colSpan: sheetTugasanCols + 22,
        styles: {
          halign: 'left',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 8.2,
        },
      },
    ],
    // Row 2: NO KAD PENGENALAN
    [
      {
        content: `NO KAD PENGENALAN : ${student.noKP}`,
        colSpan: sheetTugasanCols + 22,
        styles: {
          halign: 'left',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 8.2,
        },
      },
    ],
    // Row 3: NO. BATCH | PKK | PA | PERATUS KESELURUHAN
    [
      {
        content: `NO. BATCH: ${config.noBatch}`,
        colSpan: 5,
        rowSpan: 2,
        styles: {
          halign: 'left',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 7.8,
        },
      },
      {
        content: `PENILAIAN KERJA KURSUS - PKK (${wPKK}%)`,
        colSpan: sheetTugasanCols + 16,
        styles: {
          halign: 'center',
          fillColor: COLOR_GRAY,
          fontStyle: 'bold',
          fontSize: 7.5,
        },
      },
      {
        content: `PENILAIAN AKHIR - PA (${wPA}%)`,
        colSpan: 5,
        styles: {
          halign: 'center',
          fillColor: COLOR_GRAY,
          fontStyle: 'bold',
          fontSize: 7.5,
        },
      },
      {
        content: 'PERATUS\nKESELURUHAN',
        rowSpan: 4,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.8,
        },
      },
    ],
    // Row 4: PENGETAHUAN | PRESTASI | PKK | PA PENGETAHUAN | PA PRESTASI | PA
    [
      {
        content: `PENGETAHUAN ${wPengetahuan}%`,
        colSpan: sheetTugasanCols + 11,
        styles: {
          halign: 'center',
          fillColor: COLOR_YELLOW,
          fontStyle: 'bold',
          fontSize: 7.2,
        },
      },
      {
        content: `PRESTASI ${wAmali}%`,
        colSpan: 4,
        styles: {
          halign: 'center',
          fillColor: COLOR_YELLOW,
          fontStyle: 'bold',
          fontSize: 7.2,
        },
      },
      {
        content: `Peratusan\nPKK\n(${wPKK}%)`,
        rowSpan: 3,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.8,
        },
      },
      {
        content: `PENGETAHUAN\n${wPAPeng}%`,
        colSpan: 2,
        styles: {
          halign: 'center',
          fillColor: COLOR_YELLOW,
          fontStyle: 'bold',
          fontSize: 6.4,
        },
      },
      {
        content: `PRESTASI\n${wPAPres}%`,
        colSpan: 2,
        styles: {
          halign: 'center',
          fillColor: COLOR_YELLOW,
          fontStyle: 'bold',
          fontSize: 6.4,
        },
      },
      {
        content: `Peratusan\nPA\n(${wPA}%)`,
        rowSpan: 3,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.8,
        },
      },
    ],
    // Row 5: Program NOSS | Kertas Tugasan | Teori | MySpike | ...
    [
      {
        content: `NAMA / KOD PROGRAM NOSS: ${config.namaProgramNOSS.toUpperCase()}`,
        colSpan: 5,
        styles: {
          halign: 'left',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 6.8,
        },
      },
      {
        content: `KERTAS TUGASAN (${wTugasan}%)`,
        colSpan: sheetTugasanCols + 3,
        styles: {
          halign: 'center',
          fillColor: COLOR_PEACH,
          fontStyle: 'bold',
          fontSize: 6.8,
        },
      },
      {
        content: `Ujian Teori / Kuiz / Laporan Tugasan (${wTeori}%)`,
        colSpan: 6,
        styles: {
          halign: 'center',
          fillColor: COLOR_PEACH,
          fontStyle: 'bold',
          fontSize: 6.5,
        },
      },
      {
        content: 'Jumlah\nPeratusan\nPengetahuan\n(100%) -\nMySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 5.5,
        },
      },
      {
        content: `Peratusan\nPengetahuan\n(${wPengetahuan}%)`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.5,
        },
      },
      {
        content: `Ujian Amali\n(${wAmali}%)`,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_PEACH,
          fontStyle: 'bold',
          fontSize: 5.8,
        },
      },
      {
        content: 'JUMLAH\nMARKAH',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.6,
        },
      },
      {
        content: 'Jumlah\nPeratusan\nPrestasi\n(100%) -\nMySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 5.5,
        },
      },
      {
        content: `Peratusan\nPrestasi\n(${wAmali}%)`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.6,
        },
      },
      {
        content: 'JUMLAH\nMARKAH\n(100%) -\nMySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 5.5,
        },
      },
      {
        content: `Peratusan\n${wPAPeng}%`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.6,
        },
      },
      {
        content: 'JUMLAH\nMARKAH\n(100%) -\nMySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 5.5,
        },
      },
      {
        content: `Peratusan\n${wPAPres}%`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 5.6,
        },
      },
    ],
    // Row 6: Column Labels
    [
      'BIL',
      'KOD CU',
      'NAMA CU',
      'CU\nDOMINAN',
      'KEHADIRAN',
      ...Array.from({ length: sheetTugasanCols }, (_, i) => `T${i + 1}`),
      { content: 'Jumlah', styles: { fillColor: COLOR_YELLOW } },
      { content: 'Purata', styles: { fillColor: COLOR_YELLOW } },
      { content: 'Peratusan', styles: { fillColor: COLOR_PEACH_SOFT } },
      'UT',
      'KZ',
      'LT',
      { content: 'Jumlah', styles: { fillColor: COLOR_YELLOW } },
      { content: 'Purata', styles: { fillColor: COLOR_YELLOW } },
      { content: 'Peratusan', styles: { fillColor: COLOR_PEACH_SOFT } },
      'PKK\nPrestasi',
    ],
  ];

  const body: CellInput[][] = computed.rows.map((row, rowIndex) => {
    const raw = student.cuMarks[row.cuId] ?? createEmptyCUMarks(sheetTugasanCols);
    const cuConfig = config.cus[rowIndex];
    const activeCount = cuConfig ? getActiveTugasanCount(cuConfig) : sheetTugasanCols;

    return [
      String(row.bil),
      row.kodCU,
      row.namaCU,
      {
        content: row.cuDominan ? 'YA' : 'TIDAK',
        styles: { fontStyle: row.cuDominan ? 'bold' : 'normal' },
      },
      row.kehadiran !== null ? formatCompactNumber(row.kehadiran, 0) : '',
      ...Array.from({ length: sheetTugasanCols }, (_, idx) => {
        const t = raw.tugasan[idx] ?? null;
        return idx < activeCount && t !== null ? formatCompactNumber(t, 0) : '-';
      }),
      row.tugasanFilledCount > 0 ? formatCompactNumber(row.tugasanJumlah, 1) : '-',
      row.tugasanFilledCount > 0 ? formatCompactNumber(row.tugasanPurata, 1) : '-',
      row.tugasanFilledCount > 0 ? formatScore(row.tugasanPeratusan, 2) : '-',
      raw.ut !== null ? formatCompactNumber(raw.ut, 0) : '',
      raw.kz !== null ? formatCompactNumber(raw.kz, 0) : '',
      raw.lt !== null ? formatCompactNumber(raw.lt, 0) : '',
      row.teoriFilledCount > 0 ? formatCompactNumber(row.teoriJumlah, 1) : '-',
      row.teoriFilledCount > 0 ? formatScore(row.teoriPurata, 2) : '-',
      row.teoriFilledCount > 0 ? formatScore(row.teoriPeratusan, 2) : '-',
      {
        content: row.hasAnyMark ? formatScore(row.mySpikePengetahuan100, 2) : '0.00',
        styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
      },
      row.hasAnyMark ? formatScore(row.peratusanPengetahuan21, 2) : '0.00',
      raw.ujianAmali !== null ? formatScore(raw.ujianAmali, 2) : '-',
      raw.ujianAmali !== null ? formatScore(row.prestasiJumlahMarkah, 2) : '-',
      {
        content: raw.ujianAmali !== null ? formatScore(row.mySpikePrestasi100, 2) : '0.00',
        styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
      },
      raw.ujianAmali !== null ? formatScore(row.peratusanPrestasi49, 2) : '0.00',
      row.hasAnyMark ? formatScore(row.peratusanPKK70, 2) : '0.00',
      {
        content: raw.paPengetahuan !== null ? formatScore(raw.paPengetahuan, 2) : '0.00',
        styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
      },
      raw.paPengetahuan !== null ? formatScore(row.peratusanPA9, 2) : '0.00',
      {
        content: raw.paPrestasi !== null ? formatScore(raw.paPrestasi, 2) : '0.00',
        styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
      },
      raw.paPrestasi !== null ? formatScore(row.peratusanPA21, 2) : '0.00',
      row.hasAnyMark ? formatScore(row.peratusanPA30, 2) : '0.00',
      {
        content: row.hasAnyMark ? formatScore(row.peratusKeseluruhan, 2) : '0.00',
        styles: { fontStyle: 'bold' },
      },
    ];
  });

  const tableBody: CellInput[][] =
    body.length > 0
      ? body
      : [
          [
            {
              content: 'Tiada Unit Kompetensi (CU) direkodkan',
              colSpan: sheetTugasanCols + 27,
              styles: { halign: 'center', fontStyle: 'italic' },
            },
          ],
        ];

  autoTable(doc, {
    startY: originY + 17,
    margin: { left: MARGIN_X_MM, right: MARGIN_X_MM },
    tableWidth: USABLE_WIDTH_MM,
    head,
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 6.8,
      textColor: COLOR_BLACK,
      lineColor: COLOR_BLACK,
      lineWidth: 0.22,
      cellPadding: { top: 1.2, right: 0.9, bottom: 1.2, left: 0.9 },
      valign: 'middle',
      halign: 'center',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: COLOR_WHITE,
      textColor: COLOR_BLACK,
      fontStyle: 'bold',
      fontSize: 5.8,
      lineColor: COLOR_BLACK,
      lineWidth: 0.22,
      cellPadding: { top: 1.1, right: 0.8, bottom: 1.1, left: 0.8 },
    },
    columnStyles: getNormalizedColumnStyles(sheetTugasanCols),
  });

  const mainTableEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? originY + 115;
  const subTableStartY = mainTableEndY + 7;

  // Lower Left: CORE ABILITIES (CA)
  const caWidth = 108;
  autoTable(doc, {
    startY: subTableStartY,
    margin: { left: MARGIN_X_MM, right: PAGE_WIDTH_MM - MARGIN_X_MM - caWidth },
    tableWidth: caWidth,
    theme: 'grid',
    head: [
      [
        {
          content: 'CORE ABILITIES (CA) - T1/T2/T3',
          colSpan: 4,
          styles: { fillColor: COLOR_YELLOW, halign: 'center', fontStyle: 'bold' },
        },
      ],
      [
        'TAHAP',
        `PENGETAHUAN\n${wCAPeng}%`,
        `PRESTASI\n${wCAPres}%`,
        {
          content: 'JUMLAH MARKAH\n(100%) - MySpike',
          styles: { fillColor: COLOR_BLUE },
        },
      ],
    ],
    body: [
      [
        'TAHAP 1',
        student.coreAbilities.tahap1.pengetahuan !== null
          ? formatScore(student.coreAbilities.tahap1.pengetahuan, 2)
          : '',
        student.coreAbilities.tahap1.prestasi !== null
          ? formatScore(student.coreAbilities.tahap1.prestasi, 2)
          : '',
        {
          content: formatScore(computed.coreAbilities.tahap1Jumlah, 2),
          styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
        },
      ],
      [
        'TAHAP 2',
        student.coreAbilities.tahap2.pengetahuan !== null
          ? formatScore(student.coreAbilities.tahap2.pengetahuan, 2)
          : '',
        student.coreAbilities.tahap2.prestasi !== null
          ? formatScore(student.coreAbilities.tahap2.prestasi, 2)
          : '',
        {
          content: formatScore(computed.coreAbilities.tahap2Jumlah, 2),
          styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
        },
      ],
      [
        'TAHAP 3',
        student.coreAbilities.tahap3.pengetahuan !== null
          ? formatScore(student.coreAbilities.tahap3.pengetahuan, 2)
          : '',
        student.coreAbilities.tahap3.prestasi !== null
          ? formatScore(student.coreAbilities.tahap3.prestasi, 2)
          : '',
        {
          content: formatScore(computed.coreAbilities.tahap3Jumlah, 2),
          styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
        },
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.4,
      textColor: COLOR_BLACK,
      lineColor: COLOR_BLACK,
      lineWidth: 0.22,
      cellPadding: 1.6,
      halign: 'center',
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_WHITE,
      textColor: COLOR_BLACK,
      fontStyle: 'bold',
      fontSize: 7.0,
      lineColor: COLOR_BLACK,
      lineWidth: 0.22,
    },
    columnStyles: {
      0: { cellWidth: 23 },
      1: { cellWidth: 28 },
      2: { cellWidth: 25 },
      3: { cellWidth: 32 },
    },
  });

  const caEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? subTableStartY + 38;

  // Lower Right: LATIHAN INDUSTRI
  const liWidth = 86;
  const liLeftX = MARGIN_X_MM + caWidth + 14;
  autoTable(doc, {
    startY: subTableStartY,
    margin: { left: liLeftX, right: PAGE_WIDTH_MM - liLeftX - liWidth },
    tableWidth: liWidth,
    theme: 'grid',
    head: [
      [
        {
          content: 'LATIHAN INDUSTRI - T3 SAHAJA',
          colSpan: 2,
          styles: { fillColor: COLOR_YELLOW, halign: 'center', fontStyle: 'bold' },
        },
      ],
    ],
    body: [
      [
        { content: 'KEHADIRAN > 80%', styles: { halign: 'left', fontStyle: 'bold' } },
        {
          content: student.latihanIndustri.kehadiranMelebihi80 || 'YA / TIDAK',
          styles: { fontStyle: 'bold' },
        },
      ],
      [
        { content: `PENYELIA (${wLIPenyelia}%)`, styles: { halign: 'left', fontStyle: 'bold' } },
        student.latihanIndustri.penyelia !== null
          ? formatScore(student.latihanIndustri.penyelia, 2)
          : '',
      ],
      [
        { content: `BUKU LOG (${wLIBukuLog}%)`, styles: { halign: 'left', fontStyle: 'bold' } },
        student.latihanIndustri.bukuLog !== null
          ? formatScore(student.latihanIndustri.bukuLog, 2)
          : '',
      ],
      [
        { content: `LAPORAN LI (${wLILaporan}%)`, styles: { halign: 'left', fontStyle: 'bold' } },
        student.latihanIndustri.laporanLI !== null
          ? formatScore(student.latihanIndustri.laporanLI, 2)
          : '',
      ],
      [
        {
          content: 'JUMLAH MARKAH (100%)\n- MySpike',
          styles: { fillColor: COLOR_BLUE, fontStyle: 'bold', halign: 'center' },
        },
        {
          content: formatScore(computed.latihanIndustriJumlah, 2),
          styles: { fillColor: COLOR_BLUE, fontStyle: 'bold' },
        },
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.4,
      textColor: COLOR_BLACK,
      lineColor: COLOR_BLACK,
      lineWidth: 0.22,
      cellPadding: 1.6,
      halign: 'center',
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_YELLOW,
      textColor: COLOR_BLACK,
      fontStyle: 'bold',
      fontSize: 7.2,
      lineColor: COLOR_BLACK,
      lineWidth: 0.22,
    },
    columnStyles: {
      0: { cellWidth: 52 },
      1: { cellWidth: 34 },
    },
  });

  const liEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? subTableStartY + 40;

  // Official Sign-Off Boxes (PP / PPD / PPL)
  const signY = Math.max(caEndY, liEndY) + 8;
  const boxHeight = 35;
  const colW = USABLE_WIDTH_MM / 3;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.28);
  doc.rect(MARGIN_X_MM, signY, USABLE_WIDTH_MM, boxHeight);
  doc.line(MARGIN_X_MM + colW, signY, MARGIN_X_MM + colW, signY + boxHeight);
  doc.line(
    MARGIN_X_MM + colW * 2,
    signY,
    MARGIN_X_MM + colW * 2,
    signY + boxHeight,
  );

  // PP
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('Disediakan oleh PP:', MARGIN_X_MM + 3.5, signY + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.text('..........................................................', MARGIN_X_MM + 3.5, signY + 22);
  doc.setFont('helvetica', 'bold');
  doc.text('NAMA PP :', MARGIN_X_MM + 3.5, signY + 27);
  doc.setFont('helvetica', 'normal');
  doc.text(config.namaPP || '', MARGIN_X_MM + 21, signY + 27);
  doc.setFont('helvetica', 'bold');
  doc.text('TARIKH :', MARGIN_X_MM + 3.5, signY + 31.5);
  doc.setFont('helvetica', 'normal');
  doc.text(config.tarikhPP || '', MARGIN_X_MM + 21, signY + 31.5);

  // PPD
  const ppdX = MARGIN_X_MM + colW;
  doc.setFont('helvetica', 'bold');
  doc.text('Disemak oleh PPD:', ppdX + 3.5, signY + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.text('..........................................................', ppdX + 3.5, signY + 22);
  doc.setFont('helvetica', 'bold');
  doc.text('NAMA PPD:', ppdX + 3.5, signY + 27);
  doc.setFont('helvetica', 'normal');
  doc.text(config.namaPPD || '', ppdX + 22, signY + 27);
  doc.setFont('helvetica', 'bold');
  doc.text('TARIKH :', ppdX + 3.5, signY + 31.5);
  doc.setFont('helvetica', 'normal');
  doc.text(config.tarikhPPD || '', ppdX + 22, signY + 31.5);

  // PPL
  const pplX = MARGIN_X_MM + colW * 2;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.8);
  doc.text(
    '*Dengan ini saya mengesahkan bahawa markah yang dikemukakan ini sepadan dengan bukti keterampilan dan markah dalam sistem MySPIKE',
    pplX + 3.5,
    signY + 5,
    { maxWidth: colW - 7 },
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('Disahkan oleh PPL', pplX + 3.5, signY + 13);
  doc.setFont('helvetica', 'normal');
  doc.text('..........................................................', pplX + 3.5, signY + 22);
  doc.setFont('helvetica', 'bold');
  doc.text('NAMA PPL:', pplX + 3.5, signY + 27);
  doc.setFont('helvetica', 'normal');
  doc.text(config.namaPPL || '', pplX + 22, signY + 27);
  doc.setFont('helvetica', 'bold');
  doc.text('TARIKH :', pplX + 3.5, signY + 31.5);
  doc.setFont('helvetica', 'normal');
  doc.text(config.tarikhPPL || '', pplX + 22, signY + 31.5);

  // Bottom NOTA & KEMASKINI footer
  const footerY = signY + boxHeight + 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.text('NOTA:', MARGIN_X_MM, footerY);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'Nilai markah pada ruangan yang berwarna biru sahaja perlu dimasukkan ke dalam MySPIKE.',
    MARGIN_X_MM,
    footerY + 3.8,
  );
  doc.setFont('helvetica', 'bold');
  doc.text(
    `KEMASKINI: ${(config.tarikhKemaskini || '19 OKTOBER 2023').toUpperCase()}`,
    PAGE_WIDTH_MM - MARGIN_X_MM,
    footerY + 3.8,
    { align: 'right' },
  );

  return footerY + 5;
}

function renderStudentPage(
  doc: jsPDF,
  student: Student,
  config: ProgramConfig,
  isFirstPage: boolean,
): void {
  if (!isFirstPage) {
    doc.addPage('a3', 'landscape');
  }

  // Pass 1: Measure exact rendered content height on a scratch document
  const scratch = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a3',
  });
  const measuredBottomY = drawStudentSheetAtY(scratch, student, config, 0);
  const centeredOriginY = Math.max(
    MIN_MARGIN_Y_MM,
    (PAGE_HEIGHT_MM - measuredBottomY) / 2,
  );

  // Pass 2: Render centered both horizontally and vertically onto the real PDF page
  drawStudentSheetAtY(doc, student, config, centeredOriginY);
}

export function buildRPKPdfDocument(
  students: Student[],
  config: ProgramConfig,
): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a3',
    compress: true,
  });

  students.forEach((student, idx) => {
    renderStudentPage(doc, student, config, idx === 0);
  });

  return doc;
}

export function getRPKPdfFilename(
  students: Student[],
  config: ProgramConfig,
): string {
  const safeBatch = sanitizeFileSegment(config.noBatch || '1');
  if (students.length === 1) {
    const safeName = sanitizeFileSegment(students[0].nama);
    return `RPK_Batch_${safeBatch}_${safeName}.pdf`;
  }
  return `RPK_Batch_${safeBatch}_Semua_${students.length}_Pelatih.pdf`;
}

export function downloadRPKPdf(
  students: Student[],
  config: ProgramConfig,
): string {
  if (students.length === 0) return '';
  const doc = buildRPKPdfDocument(students, config);
  const filename = getRPKPdfFilename(students, config);
  doc.save(filename);
  return filename;
}
