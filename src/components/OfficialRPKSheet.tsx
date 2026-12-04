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
} from '../utils/rpkCalculator';

interface OfficialRPKSheetProps {
  student: Student;
  config: ProgramConfig;
  className?: string;
}

export function OfficialRPKSheet({
  student,
  config,
  className = '',
}: OfficialRPKSheetProps) {
  const computed = computeStudentRPK(student, config);
  const weights = resolveJPKWeights(config.weights);
  const weightTotals = getDerivedWeightTotals(weights);
  const sheetTugasanCols = getSheetTugasanColumnCount(config.cus);
  const tugasanWeight = 46.0 / sheetTugasanCols;
  const colWeights = [
    6.5, // BIL
    19.0, // KOD CU
    29.0, // NAMA CU
    13.5, // CU DOMINAN
    15.0, // KEHADIRAN
    ...Array.from({ length: sheetTugasanCols }, () => tugasanWeight),
    11.5, // Jumlah (Tugasan)
    11.0, // Purata (Tugasan)
    13.5, // Peratusan (Tugasan)
    6.5, // UT
    6.5, // KZ
    6.5, // LT
    11.5, // Jumlah (Teori)
    11.0, // Purata (Teori)
    13.5, // Peratusan (Teori)
    16.0, // MySpike Peng
    15.5, // Peratusan Peng
    12.5, // Ujian Amali
    12.5, // Jumlah Markah
    14.5, // MySpike Pres
    14.0, // Peratusan Pres
    13.5, // Peratusan PKK
    13.5, // PA Peng 100%
    13.5, // PA Peng %
    13.5, // PA Pres 100%
    13.5, // PA Pres %
    13.5, // Peratusan PA
    18.5, // PERATUS KESELURUHAN
  ];
  const totalWeight = colWeights.reduce((sum, w) => sum + w, 0);
  const colPct = (weight: number) => `${((weight / totalWeight) * 100).toFixed(3)}%`;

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

  return (
    <article
      className={`rpk-sheet rpk-print-page bg-white text-black p-5 border border-slate-300 shadow-xs ${className}`}
      aria-label={`Rekod Penilaian Kredit ${student.nama}`}
    >
      {/* Top Form Reference */}
      <div className="flex justify-end mb-1">
        <span className="text-[11px] font-bold tracking-tight">JPK/RPK2023/T123</span>
      </div>

      {/* Main Official Title */}
      <div className="text-center mb-2.5">
        <h2 className="text-[15px] font-bold tracking-tight uppercase leading-tight">
          REKOD PENILAIAN KREDIT (RPK)
        </h2>
        <p className="text-[11.5px] font-bold uppercase leading-tight mt-0.5">
          PENILAIAN KERJA KURSUS &amp; PENILAIAN AKHIR - T1/T2/T3
        </p>
      </div>

      {/* Primary Official RPK Table (Proportional widths matching PDF export cleanly) */}
      <table className="rpk-table text-[8px] tabular-nums">
        <colgroup>
          {colWeights.map((weight, idx) => (
            <col key={idx} style={{ width: colPct(weight) }} />
          ))}
        </colgroup>
        <thead>
          {/* Row 1: NAMA PB & NAMA PELATIH */}
          <tr>
            <th colSpan={5} rowSpan={2} className="text-left font-bold text-[8px] align-top bg-white">
              NAMA PB : <span className="font-bold uppercase">{config.namaPB}</span>
            </th>
            <th colSpan={sheetTugasanCols + 22} className="text-left font-bold text-[8px] bg-white">
              NAMA PELATIH : <span className="font-bold">{student.nama}</span>
            </th>
          </tr>
          {/* Row 2: NO KAD PENGENALAN */}
          <tr>
            <th colSpan={sheetTugasanCols + 22} className="text-left font-bold text-[8px] bg-white">
              NO KAD PENGENALAN : <span className="font-bold">{student.noKP}</span>
            </th>
          </tr>
          {/* Row 3: PKK & PA & PERATUS KESELURUHAN */}
          <tr>
            <th colSpan={5} rowSpan={2} className="text-left font-bold text-[8px] bg-white">
              NO. BATCH: <span className="font-bold">{config.noBatch}</span>
            </th>
            <th colSpan={sheetTugasanCols + 16} className="text-center font-bold text-[7.5px] rpk-bg-gray">
              PENILAIAN KERJA KURSUS - PKK ({wPKK}%)
            </th>
            <th colSpan={5} className="text-center font-bold text-[7.5px] rpk-bg-gray">
              PENILAIAN AKHIR - PA ({wPA}%)
            </th>
            <th rowSpan={4} className="text-center font-bold text-[6.5px] bg-white leading-tight">
              PERATUS KESELURUHAN
            </th>
          </tr>
          {/* Row 4: PENGETAHUAN | PRESTASI | Peratusan PKK | PA PENGETAHUAN | PA PRESTASI | Peratusan PA */}
          <tr>
            <th colSpan={sheetTugasanCols + 11} className="text-center font-bold text-[8px] rpk-bg-yellow">
              PENGETAHUAN {wPengetahuan}%
            </th>
            <th colSpan={4} className="text-center font-bold text-[8px] rpk-bg-yellow">
              PRESTASI {wAmali}%
            </th>
            <th rowSpan={3} className="text-center font-bold text-[6.5px] bg-white">
              Peratusan PKK ({wPKK}%)
            </th>
            <th colSpan={2} className="text-center font-bold text-[7px] rpk-bg-yellow">
              PENGETAHUAN {wPAPeng}%
            </th>
            <th colSpan={2} className="text-center font-bold text-[7px] rpk-bg-yellow">
              PRESTASI {wPAPres}%
            </th>
            <th rowSpan={3} className="text-center font-bold text-[6.5px] bg-white">
              Peratusan PA ({wPA}%)
            </th>
          </tr>
          {/* Row 5: Program NOSS | Kertas Tugasan | Ujian Teori | MySpike | Peratusan | Ujian Amali | ... */}
          <tr>
            <th colSpan={5} className="text-left font-bold text-[7.5px] bg-white leading-snug break-words">
              NAMA / KOD PROGRAM NOSS:{' '}
              <span className="font-bold uppercase">{config.namaProgramNOSS}</span>
            </th>
            <th colSpan={sheetTugasanCols + 3} className="text-center font-bold text-[7.5px] rpk-bg-peach">
              KERTAS TUGASAN ({wTugasan}%)
            </th>
            <th colSpan={6} className="text-center font-bold text-[7.5px] rpk-bg-peach">
              Ujian Teori / Kuiz / Laporan Tugasan ({wTeori}%)
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] rpk-bg-blue">
              Jumlah Peratusan Pengetahuan (100%) - MySpike
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] bg-white">
              Peratusan Pengetahuan ({wPengetahuan}%)
            </th>
            <th className="text-center font-bold text-[6.5px] rpk-bg-peach">
              Ujian Amali ({wAmali}%)
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] bg-white">
              JUMLAH MARKAH
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] rpk-bg-blue">
              Jumlah Peratusan Prestasi (100%) - MySpike
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] bg-white">
              Peratusan Prestasi ({wAmali}%)
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] rpk-bg-blue">
              JUMLAH MARKAH (100%) - MySpike
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] bg-white">
              Peratusan {wPAPeng}%
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] rpk-bg-blue">
              JUMLAH MARKAH (100%) - MySpike
            </th>
            <th rowSpan={2} className="text-center font-bold text-[6.2px] bg-white">
              Peratusan {wPAPres}%
            </th>
          </tr>
          {/* Row 6: Column Labels */}
          <tr className="text-[6.8px]">
            <th className="text-center font-bold whitespace-nowrap">BIL</th>
            <th className="text-center font-bold whitespace-nowrap">KOD CU</th>
            <th className="text-center font-bold">NAMA CU</th>
            <th className="text-center font-bold">CU DOMINAN</th>
            <th className="text-center font-bold whitespace-nowrap">KEHADIRAN</th>
            {Array.from({ length: sheetTugasanCols }, (_, i) => (
              <th
                key={i}
                className={`text-center font-bold whitespace-nowrap ${
                  sheetTugasanCols > 8 ? 'text-[5.8px] px-0' : ''
                }`}
              >
                T{i + 1}
              </th>
            ))}
            <th className="text-center font-bold rpk-bg-yellow whitespace-nowrap">Jumlah</th>
            <th className="text-center font-bold rpk-bg-yellow whitespace-nowrap">Purata</th>
            <th className="text-center font-bold rpk-bg-peach-soft whitespace-nowrap">Peratusan</th>
            <th className="text-center font-bold whitespace-nowrap">UT</th>
            <th className="text-center font-bold whitespace-nowrap">KZ</th>
            <th className="text-center font-bold whitespace-nowrap">LT</th>
            <th className="text-center font-bold rpk-bg-yellow whitespace-nowrap">Jumlah</th>
            <th className="text-center font-bold rpk-bg-yellow whitespace-nowrap">Purata</th>
            <th className="text-center font-bold rpk-bg-peach-soft whitespace-nowrap">Peratusan</th>
            <th className="text-center font-bold">PKK Prestasi</th>
          </tr>
        </thead>
        <tbody>
          {computed.rows.length === 0 ? (
            <tr>
              <td
                colSpan={sheetTugasanCols + 27}
                className="text-center py-4 text-slate-500 italic"
              >
                Tiada Unit Kompetensi (CU) direkodkan
              </td>
            </tr>
          ) : (
            computed.rows.map((row, rowIndex) => {
            const raw = student.cuMarks[row.cuId] ?? createEmptyCUMarks(sheetTugasanCols);
            const cuConfig = config.cus[rowIndex];
            const activeCount = cuConfig ? getActiveTugasanCount(cuConfig) : sheetTugasanCols;
            return (
              <tr key={row.cuId}>
                <td className="text-center">{row.bil}</td>
                <td className="text-center font-medium break-words">{row.kodCU}</td>
                <td className="text-left leading-tight break-words">{row.namaCU}</td>
                <td className={`text-center ${row.cuDominan ? 'font-bold' : ''}`}>
                  {row.cuDominan ? 'YA' : 'TIDAK'}
                </td>
                <td className="text-center">
                  {row.kehadiran !== null ? formatCompactNumber(row.kehadiran, 0) : ''}
                </td>
                {Array.from({ length: sheetTugasanCols }, (_, idx) => {
                  const t = raw.tugasan[idx] ?? null;
                  return (
                    <td key={idx} className="text-center">
                      {idx < activeCount && t !== null ? formatCompactNumber(t, 0) : '-'}
                    </td>
                  );
                })}
                <td className="text-center">
                  {row.tugasanFilledCount > 0 ? formatCompactNumber(row.tugasanJumlah, 1) : '-'}
                </td>
                <td className="text-center">
                  {row.tugasanFilledCount > 0 ? formatCompactNumber(row.tugasanPurata, 1) : '-'}
                </td>
                <td className="text-center">
                  {row.tugasanFilledCount > 0 ? formatScore(row.tugasanPeratusan, 2) : '-'}
                </td>
                <td className="text-center">
                  {raw.ut !== null ? formatCompactNumber(raw.ut, 0) : ''}
                </td>
                <td className="text-center">
                  {raw.kz !== null ? formatCompactNumber(raw.kz, 0) : ''}
                </td>
                <td className="text-center">
                  {raw.lt !== null ? formatCompactNumber(raw.lt, 0) : ''}
                </td>
                <td className="text-center">
                  {row.teoriFilledCount > 0 ? formatCompactNumber(row.teoriJumlah, 1) : '-'}
                </td>
                <td className="text-center">
                  {row.teoriFilledCount > 0 ? formatScore(row.teoriPurata, 2) : '-'}
                </td>
                <td className="text-center">
                  {row.teoriFilledCount > 0 ? formatScore(row.teoriPeratusan, 2) : '-'}
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {row.hasAnyMark ? formatScore(row.mySpikePengetahuan100, 2) : '0.00'}
                </td>
                <td className="text-center">
                  {row.hasAnyMark ? formatScore(row.peratusanPengetahuan21, 2) : '0.00'}
                </td>
                <td className="text-center">
                  {raw.ujianAmali !== null ? formatScore(raw.ujianAmali, 2) : '-'}
                </td>
                <td className="text-center">
                  {raw.ujianAmali !== null ? formatScore(row.prestasiJumlahMarkah, 2) : '-'}
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {raw.ujianAmali !== null ? formatScore(row.mySpikePrestasi100, 2) : '0.00'}
                </td>
                <td className="text-center">
                  {raw.ujianAmali !== null ? formatScore(row.peratusanPrestasi49, 2) : '0.00'}
                </td>
                <td className="text-center font-medium">
                  {row.hasAnyMark ? formatScore(row.peratusanPKK70, 2) : '0.00'}
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {raw.paPengetahuan !== null ? formatScore(raw.paPengetahuan, 2) : '0.00'}
                </td>
                <td className="text-center">
                  {raw.paPengetahuan !== null ? formatScore(row.peratusanPA9, 2) : '0.00'}
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {raw.paPrestasi !== null ? formatScore(raw.paPrestasi, 2) : '0.00'}
                </td>
                <td className="text-center">
                  {raw.paPrestasi !== null ? formatScore(row.peratusanPA21, 2) : '0.00'}
                </td>
                <td className="text-center font-medium">
                  {row.hasAnyMark ? formatScore(row.peratusanPA30, 2) : '0.00'}
                </td>
                <td className="text-center font-bold">
                  {row.hasAnyMark ? formatScore(row.peratusKeseluruhan, 2) : '0.00'}
                </td>
              </tr>
            );
          }))}
        </tbody>
      </table>

      {/* Lower Secondary Tables: CORE ABILITIES (CA) & LATIHAN INDUSTRI */}
      <div className="mt-4 flex flex-wrap gap-6 items-start">
        {/* Core Abilities Table */}
        <div className="w-[320px]">
          <table className="rpk-table text-[8.5px] tabular-nums">
            <thead>
              <tr>
                <th colSpan={4} className="text-center font-bold rpk-bg-yellow">
                  CORE ABILITIES (CA) - T1/T2/T3
                </th>
              </tr>
              <tr>
                <th className="text-center font-bold w-[22%]">TAHAP</th>
                <th className="text-center font-bold w-[26%]">PENGETAHUAN {wCAPeng}%</th>
                <th className="text-center font-bold w-[23%]">PRESTASI {wCAPres}%</th>
                <th className="text-center font-bold w-[29%] rpk-bg-blue">
                  JUMLAH MARKAH (100%) - MySpike
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="text-center font-medium">TAHAP 1</td>
                <td className="text-center">
                  {student.coreAbilities.tahap1.pengetahuan !== null
                    ? formatScore(student.coreAbilities.tahap1.pengetahuan, 2)
                    : ''}
                </td>
                <td className="text-center">
                  {student.coreAbilities.tahap1.prestasi !== null
                    ? formatScore(student.coreAbilities.tahap1.prestasi, 2)
                    : ''}
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {formatScore(computed.coreAbilities.tahap1Jumlah, 2)}
                </td>
              </tr>
              <tr>
                <td className="text-center font-medium">TAHAP 2</td>
                <td className="text-center">
                  {student.coreAbilities.tahap2.pengetahuan !== null
                    ? formatScore(student.coreAbilities.tahap2.pengetahuan, 2)
                    : ''}
                </td>
                <td className="text-center">
                  {student.coreAbilities.tahap2.prestasi !== null
                    ? formatScore(student.coreAbilities.tahap2.prestasi, 2)
                    : ''}
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {formatScore(computed.coreAbilities.tahap2Jumlah, 2)}
                </td>
              </tr>
              <tr>
                <td className="text-center font-medium">TAHAP 3</td>
                <td className="text-center">
                  {student.coreAbilities.tahap3.pengetahuan !== null
                    ? formatScore(student.coreAbilities.tahap3.pengetahuan, 2)
                    : ''}
                </td>
                <td className="text-center">
                  {student.coreAbilities.tahap3.prestasi !== null
                    ? formatScore(student.coreAbilities.tahap3.prestasi, 2)
                    : ''}
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {formatScore(computed.coreAbilities.tahap3Jumlah, 2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Latihan Industri Table */}
        <div className="w-[255px]">
          <table className="rpk-table text-[8.5px] tabular-nums">
            <thead>
              <tr>
                <th colSpan={2} className="text-center font-bold rpk-bg-yellow">
                  LATIHAN INDUSTRI - T3 SAHAJA
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="font-bold w-[58%]">KEHADIRAN &gt; 80%</td>
                <td className="text-center font-bold">
                  {student.latihanIndustri.kehadiranMelebihi80 || 'YA / TIDAK'}
                </td>
              </tr>
              <tr>
                <td className="font-bold">PENYELIA ({wLIPenyelia}%)</td>
                <td className="text-center">
                  {student.latihanIndustri.penyelia !== null
                    ? formatScore(student.latihanIndustri.penyelia, 2)
                    : ''}
                </td>
              </tr>
              <tr>
                <td className="font-bold">BUKU LOG ({wLIBukuLog}%)</td>
                <td className="text-center">
                  {student.latihanIndustri.bukuLog !== null
                    ? formatScore(student.latihanIndustri.bukuLog, 2)
                    : ''}
                </td>
              </tr>
              <tr>
                <td className="font-bold">LAPORAN LI ({wLILaporan}%)</td>
                <td className="text-center">
                  {student.latihanIndustri.laporanLI !== null
                    ? formatScore(student.latihanIndustri.laporanLI, 2)
                    : ''}
                </td>
              </tr>
              <tr>
                <td className="text-center font-bold rpk-bg-blue">
                  JUMLAH MARKAH (100%) - MySpike
                </td>
                <td className="text-center font-bold rpk-bg-blue">
                  {formatScore(computed.latihanIndustriJumlah, 2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Sign-Off Boxes (PP / PPD / PPL) */}
      <div className="mt-4 grid grid-cols-3 border border-black text-[8px]">
        {/* PP Box */}
        <div className="p-2 border-r border-black flex flex-col justify-between min-h-[82px]">
          <div className="font-bold">Disediakan oleh PP:</div>
          <div className="mt-7 space-y-0.5">
            <div className="border-b border-dotted border-black w-36 mb-1" />
            <div>
              <span className="font-bold">NAMA PP :</span> {config.namaPP}
            </div>
            <div>
              <span className="font-bold">TARIKH :</span> {config.tarikhPP}
            </div>
          </div>
        </div>

        {/* PPD Box */}
        <div className="p-2 border-r border-black flex flex-col justify-between min-h-[82px]">
          <div className="font-bold">Disemak oleh PPD:</div>
          <div className="mt-7 space-y-0.5">
            <div className="border-b border-dotted border-black w-36 mb-1" />
            <div>
              <span className="font-bold">NAMA PPD:</span> {config.namaPPD}
            </div>
            <div>
              <span className="font-bold">TARIKH :</span> {config.tarikhPPD}
            </div>
          </div>
        </div>

        {/* PPL Box */}
        <div className="p-2 flex flex-col justify-between min-h-[82px]">
          <div>
            <p className="text-[7px] leading-tight italic">
              *Dengan ini saya mengesahkan bahawa markah yang dikemukakan ini sepadan dengan
              bukti keterampilan dan markah dalam sistem MySPIKE
            </p>
            <div className="font-bold mt-1">Disahkan oleh PPL</div>
          </div>
          <div className="mt-4 space-y-0.5">
            <div className="border-b border-dotted border-black w-36 mb-1" />
            <div>
              <span className="font-bold">NAMA PPL:</span> {config.namaPPL}
            </div>
            <div>
              <span className="font-bold">TARIKH :</span> {config.tarikhPPL}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Note & Revision Date */}
      <div className="mt-2 flex items-end justify-between text-[7.5px]">
        <div>
          <p className="font-bold">NOTA:</p>
          <p>
            Nilai markah pada ruangan yang berwarna biru sahaja perlu dimasukkan ke dalam MySPIKE.
          </p>
        </div>
        <div className="font-bold uppercase tracking-tight">
          KEMASKINI: {config.tarikhKemaskini}
        </div>
      </div>
    </article>
  );
}
