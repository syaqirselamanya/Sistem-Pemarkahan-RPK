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

const PAGE_WIDTH_MM = 297;
const MARGIN_X_MM = 6;
const USABLE_WIDTH_MM = PAGE_WIDTH_MM - MARGIN_X_MM * 2; // 285mm

const COLOR_YELLOW: [number, number, number] = [255, 255, 0];
const COLOR_PEACH: [number, number, number] = [244, 176, 132];
const COLOR_PEACH_SOFT: [number, number, number] = [252, 228, 214];
const COLOR_BLUE: [number, number, number] = [0, 176, 240];
const COLOR_GRAY: [number, number, number] = [242, 242, 242];
const COLOR_WHITE: [number, number, number] = [255, 255, 255];
const COLOR_BLACK: [number, number, number] = [0, 0, 0];

function getNormalizedColumnStyles(
  sheetTugasanCols: number,
): Record<number, Partial<Styles>> {
  const tugasanWeight = 14.8 / sheetTugasanCols;
  const colWeights = [
    1.6, // 0: BIL
    6.8, // 1: KOD CU
    7.2, // 2: NAMA CU
    3.2, // 3: CU DOMINAN
    3.5, // 4: KEHADIRAN
    ...Array.from({ length: sheetTugasanCols }, () => tugasanWeight),
    2.5, 2.5, 3.0, // Tugasan Jumlah, Purata, Peratusan
    1.85, 1.85, 1.85, // UT, KZ, LT
    2.5, 2.5, 3.0, // Teori Jumlah, Purata, Peratusan
    3.8, 3.5, // MySpike Peng (100%), Peratusan Peng
    3.0, 3.0, 3.6, 3.3, // Ujian Amali, Jumlah Markah, MySpike Pres, Peratusan Pres
    3.3, // Peratusan PKK
    3.4, 3.0, // PA Peng 100%, Peratusan
    3.4, 3.0, // PA Pres 100%, Peratusan
    3.1, // Peratusan PA
    4.3, // PERATUS KESELURUHAN
  ];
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

function renderStudentPage(
  doc: jsPDF,
  student: Student,
  config: ProgramConfig,
  isFirstPage: boolean,
): void {
  if (!isFirstPage) {
    doc.addPage('a4', 'landscape');
  }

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
  doc.setFontSize(7.5);
  doc.setTextColor(0, 0, 0);
  doc.text('JPK/RPK2023/T123', PAGE_WIDTH_MM - MARGIN_X_MM, 8, { align: 'right' });

  // Main official centered title
  doc.setFontSize(10.5);
  doc.text('REKOD PENILAIAN KREDIT (RPK)', PAGE_WIDTH_MM / 2, 11.5, {
    align: 'center',
  });
  doc.setFontSize(8.2);
  doc.text(
    'PENILAIAN KERJA KURSUS & PENILAIAN AKHIR - T1/T2/T3',
    PAGE_WIDTH_MM / 2,
    15.3,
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
          fontSize: 6.2,
        },
      },
      {
        content: `NAMA PELATIH : ${student.nama}`,
        colSpan: sheetTugasanCols + 22,
        styles: {
          halign: 'left',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 6.5,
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
          fontSize: 6.5,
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
          fontSize: 6.2,
        },
      },
      {
        content: `PENILAIAN KERJA KURSUS - PKK (${wPKK}%)`,
        colSpan: sheetTugasanCols + 16,
        styles: {
          halign: 'center',
          fillColor: COLOR_GRAY,
          fontStyle: 'bold',
          fontSize: 6,
        },
      },
      {
        content: `PENILAIAN AKHIR - PA (${wPA}%)`,
        colSpan: 5,
        styles: {
          halign: 'center',
          fillColor: COLOR_GRAY,
          fontStyle: 'bold',
          fontSize: 6,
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
          fontSize: 4.8,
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
          fontSize: 5.8,
        },
      },
      {
        content: `PRESTASI ${wAmali}%`,
        colSpan: 4,
        styles: {
          halign: 'center',
          fillColor: COLOR_YELLOW,
          fontStyle: 'bold',
          fontSize: 5.8,
        },
      },
      {
        content: `Peratusan\nPKK (${wPKK}%)`,
        rowSpan: 3,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 4.8,
        },
      },
      {
        content: `PENGETAHUAN\n${wPAPeng}%`,
        colSpan: 2,
        styles: {
          halign: 'center',
          fillColor: COLOR_YELLOW,
          fontStyle: 'bold',
          fontSize: 5,
        },
      },
      {
        content: `PRESTASI\n${wPAPres}%`,
        colSpan: 2,
        styles: {
          halign: 'center',
          fillColor: COLOR_YELLOW,
          fontStyle: 'bold',
          fontSize: 5,
        },
      },
      {
        content: `Peratusan\nPA (${wPA}%)`,
        rowSpan: 3,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 4.8,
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
          fontSize: 5.3,
        },
      },
      {
        content: `KERTAS TUGASAN (${wTugasan}%)`,
        colSpan: sheetTugasanCols + 3,
        styles: {
          halign: 'center',
          fillColor: COLOR_PEACH,
          fontStyle: 'bold',
          fontSize: 5.5,
        },
      },
      {
        content: `Ujian Teori / Kuiz / Laporan Tugasan (${wTeori}%)`,
        colSpan: 6,
        styles: {
          halign: 'center',
          fillColor: COLOR_PEACH,
          fontStyle: 'bold',
          fontSize: 5.2,
        },
      },
      {
        content: 'Jumlah Peratusan Pengetahuan (100%) - MySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 4.4,
        },
      },
      {
        content: `Peratusan Pengetahuan (${wPengetahuan}%)`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 4.5,
        },
      },
      {
        content: `Ujian Amali (${wAmali}%)`,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_PEACH,
          fontStyle: 'bold',
          fontSize: 4.6,
        },
      },
      {
        content: 'JUMLAH MARKAH',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 4.5,
        },
      },
      {
        content: 'Jumlah Peratusan Prestasi (100%) - MySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 4.4,
        },
      },
      {
        content: `Peratusan Prestasi (${wAmali}%)`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 4.5,
        },
      },
      {
        content: 'JUMLAH MARKAH (100%) - MySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 4.4,
        },
      },
      {
        content: `Peratusan ${wPAPeng}%`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 4.5,
        },
      },
      {
        content: 'JUMLAH MARKAH (100%) - MySpike',
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_BLUE,
          fontStyle: 'bold',
          fontSize: 4.4,
        },
      },
      {
        content: `Peratusan ${wPAPres}%`,
        rowSpan: 2,
        styles: {
          halign: 'center',
          valign: 'middle',
          fillColor: COLOR_WHITE,
          fontStyle: 'bold',
          fontSize: 4.5,
        },
      },
    ],
    // Row 6: Column Labels
    [
      'BIL',
      'KOD CU',
      'NAMA CU',
      'CU DOMINAN',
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
      'PKK Prestasi',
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
    startY: 18,
    margin: { left: MARGIN_X_MM, right: MARGIN_X_MM },
    tableWidth: USABLE_WIDTH_MM,
    head,
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 5.5,
      textColor: COLOR_BLACK,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      cellPadding: 0.9,
      valign: 'middle',
      halign: 'center',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: COLOR_WHITE,
      textColor: COLOR_BLACK,
      fontStyle: 'bold',
      fontSize: 4.8,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      cellPadding: 0.85,
    },
    columnStyles: getNormalizedColumnStyles(sheetTugasanCols),
  });

  const mainTableEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 95;
  const subTableStartY = mainTableEndY + 5;

  // Lower Left: CORE ABILITIES (CA)
  autoTable(doc, {
    startY: subTableStartY,
    margin: { left: MARGIN_X_MM, right: PAGE_WIDTH_MM - MARGIN_X_MM - 82 },
    tableWidth: 82,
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
        `PENGETAHUAN ${wCAPeng}%`,
        `PRESTASI ${wCAPres}%`,
        {
          content: 'JUMLAH MARKAH (100%) - MySpike',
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
      fontSize: 6,
      textColor: COLOR_BLACK,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      cellPadding: 1.2,
      halign: 'center',
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_WHITE,
      textColor: COLOR_BLACK,
      fontStyle: 'bold',
      fontSize: 5.8,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
    },
  });

  const caEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? subTableStartY + 30;

  // Lower Right: LATIHAN INDUSTRI
  const liLeftX = MARGIN_X_MM + 82 + 12;
  autoTable(doc, {
    startY: subTableStartY,
    margin: { left: liLeftX, right: PAGE_WIDTH_MM - liLeftX - 66 },
    tableWidth: 66,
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
          content: 'JUMLAH MARKAH (100%) - MySpike',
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
      fontSize: 6,
      textColor: COLOR_BLACK,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
      cellPadding: 1.2,
      halign: 'center',
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_YELLOW,
      textColor: COLOR_BLACK,
      fontStyle: 'bold',
      fontSize: 5.8,
      lineColor: COLOR_BLACK,
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 40 },
      1: { cellWidth: 26 },
    },
  });

  const liEndY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? subTableStartY + 32;

  // Official Sign-Off Boxes (PP / PPD / PPL)
  const signY = Math.min(Math.max(caEndY, liEndY) + 6, 168);
  const boxHeight = 28;
  const colW = USABLE_WIDTH_MM / 3;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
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
  doc.setFontSize(6.5);
  doc.text('Disediakan oleh PP:', MARGIN_X_MM + 2.5, signY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.text('.................................................', MARGIN_X_MM + 2.5, signY + 18);
  doc.setFont('helvetica', 'bold');
  doc.text('NAMA PP :', MARGIN_X_MM + 2.5, signY + 22);
  doc.setFont('helvetica', 'normal');
  doc.text(config.namaPP || '', MARGIN_X_MM + 16, signY + 22);
  doc.setFont('helvetica', 'bold');
  doc.text('TARIKH :', MARGIN_X_MM + 2.5, signY + 25.5);
  doc.setFont('helvetica', 'normal');
  doc.text(config.tarikhPP || '', MARGIN_X_MM + 16, signY + 25.5);

  // PPD
  const ppdX = MARGIN_X_MM + colW;
  doc.setFont('helvetica', 'bold');
  doc.text('Disemak oleh PPD:', ppdX + 2.5, signY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.text('.................................................', ppdX + 2.5, signY + 18);
  doc.setFont('helvetica', 'bold');
  doc.text('NAMA PPD:', ppdX + 2.5, signY + 22);
  doc.setFont('helvetica', 'normal');
  doc.text(config.namaPPD || '', ppdX + 16.5, signY + 22);
  doc.setFont('helvetica', 'bold');
  doc.text('TARIKH :', ppdX + 2.5, signY + 25.5);
  doc.setFont('helvetica', 'normal');
  doc.text(config.tarikhPPD || '', ppdX + 16.5, signY + 25.5);

  // PPL
  const pplX = MARGIN_X_MM + colW * 2;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(5.4);
  doc.text(
    '*Dengan ini saya mengesahkan bahawa markah yang dikemukakan ini sepadan dengan bukti keterampilan dan markah dalam sistem MySPIKE',
    pplX + 2.5,
    signY + 4,
    { maxWidth: colW - 5 },
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.text('Disahkan oleh PPL', pplX + 2.5, signY + 10.5);
  doc.setFont('helvetica', 'normal');
  doc.text('.................................................', pplX + 2.5, signY + 18);
  doc.setFont('helvetica', 'bold');
  doc.text('NAMA PPL:', pplX + 2.5, signY + 22);
  doc.setFont('helvetica', 'normal');
  doc.text(config.namaPPL || '', pplX + 16.5, signY + 22);
  doc.setFont('helvetica', 'bold');
  doc.text('TARIKH :', pplX + 2.5, signY + 25.5);
  doc.setFont('helvetica', 'normal');
  doc.text(config.tarikhPPL || '', pplX + 16.5, signY + 25.5);

  // Bottom NOTA & KEMASKINI footer
  const footerY = signY + boxHeight + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.text('NOTA:', MARGIN_X_MM, footerY);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'Nilai markah pada ruangan yang berwarna biru sahaja perlu dimasukkan ke dalam MySPIKE.',
    MARGIN_X_MM,
    footerY + 3,
  );
  doc.setFont('helvetica', 'bold');
  doc.text(
    `KEMASKINI: ${(config.tarikhKemaskini || '19 OKTOBER 2023').toUpperCase()}`,
    PAGE_WIDTH_MM - MARGIN_X_MM,
    footerY + 3,
    { align: 'right' },
  );
}

export function buildRPKPdfDocument(
  students: Student[],
  config: ProgramConfig,
): jsPDF {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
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
