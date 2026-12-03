import { Plus, Printer, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  AppState,
  CUConfig,
  CUMarks,
  CoreAbilitiesMarks,
  LatihanIndustriMarks,
  NullableScore,
} from '../types/rpk';
import {
  MIN_TUGASAN,
  computeCURow,
  computeCoreAbilities,
  computeLatihanIndustri,
  createEmptyCUMarks,
  formatCompactNumber,
  formatScore,
  getActiveTugasanCount,
  getDerivedWeightTotals,
  parseScoreInput,
  resolveJPKWeights,
} from '../utils/rpkCalculator';

interface BatchCUEntryViewProps {
  state: AppState;
  selectedSection: string;
  onSelectSection: (sectionId: string) => void;
  onUpdateCU: (cuId: string, patch: Partial<CUConfig>) => void;
  onUpdateStudentCU: (studentId: string, cuId: string, nextMarks: CUMarks) => void;
  onUpdateStudentCA: (studentId: string, nextCA: CoreAbilitiesMarks) => void;
  onUpdateStudentLI: (studentId: string, nextLI: LatihanIndustriMarks) => void;
  onAddTugasan: (cuId: string) => void;
  onRemoveTugasan: (cuId: string, tugasanIndex: number) => void;
  onOpenStudentReport: (studentId: string) => void;
  onOpenStudents: () => void;
  onOpenSettings: () => void;
}

type ColumnFocus = 'all' | 'pkk' | 'pa';

function ScoreCell({
  value,
  onChange,
  ariaLabel,
  highlight = 'default',
}: {
  value: NullableScore;
  onChange: (next: NullableScore) => void;
  ariaLabel: string;
  highlight?: 'default' | 'blue' | 'amber';
}) {
  const bgClass =
    highlight === 'blue'
      ? 'bg-sky-50/70 focus:bg-white border-sky-200'
      : highlight === 'amber'
        ? 'bg-amber-50/50 focus:bg-white border-amber-200'
        : 'bg-white border-slate-200';

  return (
    <input
      type="number"
      min={0}
      max={100}
      step="any"
      value={value === null ? '' : value}
      onChange={(e) => onChange(parseScoreInput(e.target.value))}
      placeholder="-"
      aria-label={ariaLabel}
      className={`w-11 px-1 py-1 text-center text-xs font-mono tabular-nums border rounded focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 ${bgClass}`}
    />
  );
}

export function BatchCUEntryView({
  state,
  selectedSection,
  onSelectSection,
  onUpdateCU,
  onUpdateStudentCU,
  onUpdateStudentCA,
  onUpdateStudentLI,
  onAddTugasan,
  onRemoveTugasan,
  onOpenStudentReport,
  onOpenStudents,
  onOpenSettings,
}: BatchCUEntryViewProps) {
  const [columnFocus, setColumnFocus] = useState<ColumnFocus>('all');
  const [search, setSearch] = useState('');

  const activeCU = useMemo(
    () => state.config.cus.find((c) => c.id === selectedSection),
    [state.config.cus, selectedSection],
  );
  const activeCUIndex = useMemo(
    () => state.config.cus.findIndex((c) => c.id === selectedSection),
    [state.config.cus, selectedSection],
  );
  const activeTugasanCount = activeCU ? getActiveTugasanCount(activeCU) : 5;

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.students;
    return state.students.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) || s.noKP.toLowerCase().includes(q),
    );
  }, [state.students, search]);

  const weights = useMemo(
    () => resolveJPKWeights(state.config.weights),
    [state.config.weights],
  );
  const weightTotals = useMemo(
    () => getDerivedWeightTotals(weights),
    [weights],
  );

  const showPKK = columnFocus === 'all' || columnFocus === 'pkk';
  const showPA = columnFocus === 'all' || columnFocus === 'pa';

  return (
    <div className="space-y-5">
      {/* Header & Single-Row Section Tabs */}
      <section className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pemarkahan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Isi markah bagi semua {state.students.length} pelatih dalam satu jadual — setiap helaian laporan RPK individu dikemas kini secara automatik.
          </p>
        </div>

        {/* Section Selector Tabs (Single-Line Scrollable Strip) */}
        <div className="overflow-x-auto pb-0.5">
          <div
            role="tablist"
            aria-label="Pilih Unit Kompetensi atau bahagian penilaian"
            className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
          >
            {state.config.cus.map((cu, idx) => (
              <button
                key={cu.id}
                type="button"
                role="tab"
                aria-selected={selectedSection === cu.id}
                onClick={() => onSelectSection(cu.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedSection === cu.id
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                CU{idx + 1}
              </button>
            ))}
            <button
              type="button"
              role="tab"
              aria-selected={selectedSection === 'core-abilities'}
              onClick={() => onSelectSection('core-abilities')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedSection === 'core-abilities'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Core Abilities
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedSection === 'latihan-industri'}
              onClick={() => onSelectSection('latihan-industri')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedSection === 'latihan-industri'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Latihan Industri
            </button>
          </div>
        </div>
      </section>

      {/* Active CU Info Bar & Controls */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div className="flex-1 min-w-0">
              {activeCU ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={activeCU.kodCU}
                      onChange={(e) =>
                        onUpdateCU(activeCU.id, { kodCU: e.target.value })
                      }
                      aria-label="Kod CU aktif"
                      placeholder="Kod CU"
                      className="w-44 px-2 py-1 text-xs font-mono font-semibold text-blue-800 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-blue-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                    <input
                      type="text"
                      value={activeCU.namaCU}
                      onChange={(e) =>
                        onUpdateCU(activeCU.id, { namaCU: e.target.value })
                      }
                      aria-label="Nama CU aktif"
                      placeholder="Masukkan nama CU..."
                      className="flex-1 min-w-[220px] px-2.5 py-1 text-sm font-semibold text-slate-900 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-blue-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap px-1">
                      <input
                        type="checkbox"
                        checked={activeCU.cuDominan}
                        onChange={(e) =>
                          onUpdateCU(activeCU.id, { cuDominan: e.target.checked })
                        }
                        className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      CU Dominan
                    </label>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Kod &amp; nama CU boleh disunting terus di atas. Masukkan kehadiran (%) secara manual bagi setiap pelatih, atau tambah/padam tugasan (T1–T{activeTugasanCount}).
                  </p>
                </>
              ) : selectedSection === 'core-abilities' ? (
                <>
                  <div className="text-sm font-semibold text-slate-900">
                    Core Abilities (CA) — Tahap 1 / Tahap 2 / Tahap 3
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Masukkan markah Pengetahuan (wajaran {formatCompactNumber(weights.caPengetahuan)}%) dan Prestasi (wajaran {formatCompactNumber(weights.caPrestasi)}%) atas skala 0–100.
                  </p>
                </>
              ) : selectedSection === 'latihan-industri' ? (
                <>
                  <div className="text-sm font-semibold text-slate-900">
                    Latihan Industri — Tahap 3 Sahaja
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Wajaran JPK: Penyelia {formatCompactNumber(weights.liPenyelia)}% + Buku Log {formatCompactNumber(weights.liBukuLog)}% + Laporan LI {formatCompactNumber(weights.liLaporan)}% = Jumlah Markah (100%) MySPIKE.
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold text-slate-900">
                    Unit Kompetensi (CU) Belum Ditetapkan
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tambah sekurang-kurangnya satu Unit Kompetensi (CU) dalam Tetapan &amp; Eksport untuk mula mengisi markah CU.
                  </p>
                </>
              )}
            </div>

            {activeCU && (
              <div className="flex items-center gap-2 self-start lg:self-auto shrink-0">
                <span className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                  Tugasan: {activeTugasanCount}
                </span>
                <button
                  type="button"
                  onClick={() => onAddTugasan(activeCU.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Tambah Tugasan
                </button>
              </div>
            )}
          </div>

          {(activeCU ||
            selectedSection === 'core-abilities' ||
            selectedSection === 'latihan-industri') && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tapis nama pelatih..."
                  aria-label="Tapis nama pelatih dalam jadual markah"
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 w-52"
                />
              </div>

              {activeCU && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Fokus lajur"
                    className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                  >
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        {
                          id: 'pkk',
                          label: `PKK (${formatCompactNumber(weightTotals.pkk)}%)`,
                        },
                        {
                          id: 'pa',
                          label: `PA (${formatCompactNumber(weightTotals.pa)}%)`,
                        },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setColumnFocus(mode.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                          columnFocus === mode.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Empty CU State */}
        {!activeCU &&
          selectedSection !== 'core-abilities' &&
          selectedSection !== 'latihan-industri' && (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Tiada Unit Kompetensi (CU) dalam Batch {state.config.noBatch} lagi. Sila tambah CU dahulu di halaman Tetapan &amp; Eksport.
              </p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Tambah Unit Kompetensi (CU)
              </button>
            </div>
          )}

        {/* Grid 1: CU Marks Batch Entry */}
        {activeCU && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2 px-2.5 text-center w-9 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                    Bil
                  </th>
                  <th className="py-2 px-3 text-left min-w-[210px] sticky left-9 bg-slate-50 z-10 border-r border-slate-200">
                    Nama Pelatih
                  </th>
                  <th className="py-2 px-1.5 text-center whitespace-nowrap">
                    Kehadiran (%)
                  </th>
                  {showPKK && (
                    <>
                      {Array.from({ length: activeTugasanCount }, (_, i) => (
                        <th key={i} className="py-2 px-1 text-center bg-orange-50/70">
                          <div className="inline-flex items-center justify-center gap-0.5">
                            <span>T{i + 1}</span>
                            {activeTugasanCount > MIN_TUGASAN && (
                              <button
                                type="button"
                                onClick={() => onRemoveTugasan(activeCU.id, i)}
                                aria-label={`Padam Tugasan T${i + 1} bagi ${activeCU.kodCU}`}
                                title={`Padam T${i + 1}`}
                                className="p-0.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="py-2 px-1 text-center bg-amber-50/80">UT</th>
                      <th className="py-2 px-1 text-center bg-amber-50/80">KZ</th>
                      <th className="py-2 px-1 text-center bg-amber-50/80">LT</th>
                      <th
                        className="py-2 px-2 text-right bg-sky-100/80 text-sky-950 whitespace-nowrap"
                        title="Jumlah Peratusan Pengetahuan (100%) - MySPIKE"
                      >
                        MySPIKE Peng.
                      </th>
                      <th className="py-2 px-1.5 text-center bg-orange-50/70 whitespace-nowrap">
                        Amali ({formatCompactNumber(weights.amali)}%)
                      </th>
                      <th className="py-2 px-2 text-right bg-slate-100 whitespace-nowrap">
                        PKK ({formatCompactNumber(weightTotals.pkk)}%)
                      </th>
                    </>
                  )}
                  {showPA && (
                    <>
                      <th className="py-2 px-1.5 text-center bg-sky-100/80 text-sky-950 whitespace-nowrap">
                        PA Peng. ({formatCompactNumber(weights.paPengetahuan)}%)
                      </th>
                      <th className="py-2 px-1.5 text-center bg-sky-100/80 text-sky-950 whitespace-nowrap">
                        PA Pres. ({formatCompactNumber(weights.paPrestasi)}%)
                      </th>
                      <th className="py-2 px-2 text-right bg-slate-100 whitespace-nowrap">
                        PA ({formatCompactNumber(weightTotals.pa)}%)
                      </th>
                    </>
                  )}
                  <th className="py-2 px-2.5 text-right font-bold text-slate-900 whitespace-nowrap">
                    Jumlah (%)
                  </th>
                  <th className="py-2 px-2 text-center whitespace-nowrap">RPK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={activeTugasanCount + 16}
                      className="py-10 px-4 text-center text-sm text-slate-500"
                    >
                      {state.students.length === 0 ? (
                        <div className="space-y-3">
                          <p>
                            Belum ada pelatih dalam Batch {state.config.noBatch}. Sila tambah pelatih dahulu sebelum memasukkan markah.
                          </p>
                          <button
                            type="button"
                            onClick={onOpenStudents}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                          >
                            Buka Senarai Pelatih
                          </button>
                        </div>
                      ) : (
                        'Tiada pelatih sepadan dengan carian semasa.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student, idx) => {
                  const marks =
                    student.cuMarks[activeCU.id] ??
                    createEmptyCUMarks(activeTugasanCount);
                  const row = computeCURow(
                    activeCU,
                    activeCUIndex + 1,
                    marks,
                    state.config.passThreshold,
                    weights,
                  );

                  const updateField = (patch: Partial<CUMarks>) => {
                    onUpdateStudentCU(student.id, activeCU.id, {
                      ...marks,
                      ...patch,
                    });
                  };

                  const updateTugasan = (tIdx: number, val: NullableScore) => {
                    const nextTugasan = [...marks.tugasan];
                    const minLen = Math.max(activeTugasanCount, tIdx + 1);
                    while (nextTugasan.length < minLen) {
                      nextTugasan.push(null);
                    }
                    nextTugasan[tIdx] = val;
                    updateField({ tugasan: nextTugasan });
                  };

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-2.5 text-center font-mono tabular-nums text-slate-500 sticky left-0 bg-white border-r border-slate-100">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 sticky left-9 bg-white border-r border-slate-100">
                        <div className="font-medium text-slate-900 truncate max-w-[205px]" title={student.nama}>
                          {student.nama}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {student.noKP}
                        </div>
                      </td>
                      <td className="py-2 px-1.5 text-center">
                        <ScoreCell
                          value={marks.kehadiran}
                          onChange={(v) => updateField({ kehadiran: v })}
                          ariaLabel={`Kehadiran ${student.nama} ${activeCU.kodCU}`}
                        />
                      </td>

                      {showPKK && (
                        <>
                          {Array.from({ length: activeTugasanCount }, (_, tIdx) => (
                            <td key={tIdx} className="py-2 px-1 text-center">
                              <ScoreCell
                                value={marks.tugasan[tIdx] ?? null}
                                onChange={(v) => updateTugasan(tIdx, v)}
                                ariaLabel={`T${tIdx + 1} ${student.nama} ${activeCU.kodCU}`}
                              />
                            </td>
                          ))}
                          <td className="py-2 px-1 text-center">
                            <ScoreCell
                              value={marks.ut}
                              onChange={(v) => updateField({ ut: v })}
                              ariaLabel={`Ujian Teori ${student.nama} ${activeCU.kodCU}`}
                              highlight="amber"
                            />
                          </td>
                          <td className="py-2 px-1 text-center">
                            <ScoreCell
                              value={marks.kz}
                              onChange={(v) => updateField({ kz: v })}
                              ariaLabel={`Kuiz ${student.nama} ${activeCU.kodCU}`}
                              highlight="amber"
                            />
                          </td>
                          <td className="py-2 px-1 text-center">
                            <ScoreCell
                              value={marks.lt}
                              onChange={(v) => updateField({ lt: v })}
                              ariaLabel={`Laporan Tugasan ${student.nama} ${activeCU.kodCU}`}
                              highlight="amber"
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold bg-sky-50 text-sky-900">
                            {row.hasAnyMark ? formatScore(row.mySpikePengetahuan100, 2) : '-'}
                          </td>
                          <td className="py-2 px-1.5 text-center">
                            <ScoreCell
                              value={marks.ujianAmali}
                              onChange={(v) => updateField({ ujianAmali: v })}
                              ariaLabel={`Ujian Amali ${student.nama} ${activeCU.kodCU}`}
                              highlight="blue"
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-medium text-slate-800 bg-slate-50/70">
                            {row.hasAnyMark ? formatScore(row.peratusanPKK70, 2) : '-'}
                          </td>
                        </>
                      )}

                      {showPA && (
                        <>
                          <td className="py-2 px-1.5 text-center">
                            <ScoreCell
                              value={marks.paPengetahuan}
                              onChange={(v) => updateField({ paPengetahuan: v })}
                              ariaLabel={`PA Pengetahuan ${student.nama} ${activeCU.kodCU}`}
                              highlight="blue"
                            />
                          </td>
                          <td className="py-2 px-1.5 text-center">
                            <ScoreCell
                              value={marks.paPrestasi}
                              onChange={(v) => updateField({ paPrestasi: v })}
                              ariaLabel={`PA Prestasi ${student.nama} ${activeCU.kodCU}`}
                              highlight="blue"
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-medium text-slate-800 bg-slate-50/70">
                            {row.hasAnyMark ? formatScore(row.peratusanPA30, 2) : '-'}
                          </td>
                        </>
                      )}

                      <td
                        className={`py-2 px-2.5 text-right font-mono tabular-nums font-bold ${
                          !row.hasAnyMark
                            ? 'text-slate-400'
                            : row.status === 'belum-terampil'
                              ? 'text-red-700'
                              : row.status === 'terampil'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                        }`}
                      >
                        {row.hasAnyMark ? formatScore(row.peratusKeseluruhan, 2) : '-'}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => onOpenStudentReport(student.id)}
                          aria-label={`Lihat helaian RPK ${student.nama}`}
                          className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors"
                          title="Pratonton Helaian RPK"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        )}

        {/* Grid 2: Core Abilities Batch Entry */}
        {selectedSection === 'core-abilities' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3 text-center w-10">Bil</th>
                  <th className="py-2.5 px-3 text-left min-w-[220px]">Nama Pelatih</th>
                  <th className="py-2.5 px-2 text-center">
                    T1 Peng ({formatCompactNumber(weights.caPengetahuan)}%)
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    T1 Pres ({formatCompactNumber(weights.caPrestasi)}%)
                  </th>
                  <th className="py-2.5 px-2 text-right bg-sky-100/80 text-sky-950">
                    T1 MySPIKE
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    T2 Peng ({formatCompactNumber(weights.caPengetahuan)}%)
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    T2 Pres ({formatCompactNumber(weights.caPrestasi)}%)
                  </th>
                  <th className="py-2.5 px-2 text-right bg-sky-100/80 text-sky-950">
                    T2 MySPIKE
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    T3 Peng ({formatCompactNumber(weights.caPengetahuan)}%)
                  </th>
                  <th className="py-2.5 px-2 text-center">
                    T3 Pres ({formatCompactNumber(weights.caPrestasi)}%)
                  </th>
                  <th className="py-2.5 px-2 text-right bg-sky-100/80 text-sky-950">
                    T3 MySPIKE
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-10 px-4 text-center text-sm text-slate-500"
                    >
                      {state.students.length === 0 ? (
                        <div className="space-y-3">
                          <p>
                            Belum ada pelatih dalam Batch {state.config.noBatch}. Sila tambah pelatih dahulu sebelum memasukkan markah Core Abilities.
                          </p>
                          <button
                            type="button"
                            onClick={onOpenStudents}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                          >
                            Buka Senarai Pelatih
                          </button>
                        </div>
                      ) : (
                        'Tiada pelatih sepadan dengan carian semasa.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student, idx) => {
                  const ca = student.coreAbilities;
                  const computed = computeCoreAbilities(ca, weights);
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {student.nama}
                      </td>
                      {(['tahap1', 'tahap2', 'tahap3'] as const).map((tier, tierIdx) => {
                        const totalVal =
                          tier === 'tahap1'
                            ? computed.tahap1Jumlah
                            : tier === 'tahap2'
                              ? computed.tahap2Jumlah
                              : computed.tahap3Jumlah;
                        return (
                          <FragmentTierCells
                            key={tier}
                            tierLabel={`Tahap ${tierIdx + 1}`}
                            studentName={student.nama}
                            pengetahuan={ca[tier].pengetahuan}
                            prestasi={ca[tier].prestasi}
                            total={totalVal}
                            onChangePengetahuan={(val) =>
                              onUpdateStudentCA(student.id, {
                                ...ca,
                                [tier]: { ...ca[tier], pengetahuan: val },
                              })
                            }
                            onChangePrestasi={(val) =>
                              onUpdateStudentCA(student.id, {
                                ...ca,
                                [tier]: { ...ca[tier], prestasi: val },
                              })
                            }
                          />
                        );
                      })}
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        )}

        {/* Grid 3: Latihan Industri Batch Entry */}
        {selectedSection === 'latihan-industri' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3 text-center w-10">Bil</th>
                  <th className="py-2.5 px-3 text-left min-w-[230px]">Nama Pelatih</th>
                  <th className="py-2.5 px-3 text-center">Kehadiran &gt; 80%</th>
                  <th className="py-2.5 px-3 text-center">
                    Penyelia ({formatCompactNumber(weights.liPenyelia)}%)
                  </th>
                  <th className="py-2.5 px-3 text-center">
                    Buku Log ({formatCompactNumber(weights.liBukuLog)}%)
                  </th>
                  <th className="py-2.5 px-3 text-center">
                    Laporan LI ({formatCompactNumber(weights.liLaporan)}%)
                  </th>
                  <th className="py-2.5 px-3 text-right bg-sky-100/80 text-sky-950">
                    Jumlah (100%) - MySPIKE
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-sm text-slate-500"
                    >
                      {state.students.length === 0 ? (
                        <div className="space-y-3">
                          <p>
                            Belum ada pelatih dalam Batch {state.config.noBatch}. Sila tambah pelatih dahulu sebelum memasukkan markah Latihan Industri.
                          </p>
                          <button
                            type="button"
                            onClick={onOpenStudents}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                          >
                            Buka Senarai Pelatih
                          </button>
                        </div>
                      ) : (
                        'Tiada pelatih sepadan dengan carian semasa.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student, idx) => {
                  const li = student.latihanIndustri;
                  const total = computeLatihanIndustri(li, weights);
                  return (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {student.nama}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <select
                          value={li.kehadiranMelebihi80}
                          onChange={(e) =>
                            onUpdateStudentLI(student.id, {
                              ...li,
                              kehadiranMelebihi80: e.target.value as 'YA' | 'TIDAK' | '',
                            })
                          }
                          aria-label={`Kehadiran LI melebihi 80% ${student.nama}`}
                          className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                        >
                          <option value="">-</option>
                          <option value="YA">YA</option>
                          <option value="TIDAK">TIDAK</option>
                        </select>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <ScoreCell
                          value={li.penyelia}
                          onChange={(v) =>
                            onUpdateStudentLI(student.id, { ...li, penyelia: v })
                          }
                          ariaLabel={`Markah Penyelia LI ${student.nama}`}
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <ScoreCell
                          value={li.bukuLog}
                          onChange={(v) =>
                            onUpdateStudentLI(student.id, { ...li, bukuLog: v })
                          }
                          ariaLabel={`Markah Buku Log LI ${student.nama}`}
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <ScoreCell
                          value={li.laporanLI}
                          onChange={(v) =>
                            onUpdateStudentLI(student.id, { ...li, laporanLI: v })
                          }
                          ariaLabel={`Markah Laporan LI ${student.nama}`}
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-bold bg-sky-50 text-sky-900">
                        {formatScore(total, 2)}
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function FragmentTierCells({
  tierLabel,
  studentName,
  pengetahuan,
  prestasi,
  total,
  onChangePengetahuan,
  onChangePrestasi,
}: {
  tierLabel: string;
  studentName: string;
  pengetahuan: NullableScore;
  prestasi: NullableScore;
  total: number;
  onChangePengetahuan: (v: NullableScore) => void;
  onChangePrestasi: (v: NullableScore) => void;
}) {
  return (
    <>
      <td className="py-2 px-2 text-center">
        <ScoreCell
          value={pengetahuan}
          onChange={onChangePengetahuan}
          ariaLabel={`Core Abilities ${tierLabel} Pengetahuan ${studentName}`}
        />
      </td>
      <td className="py-2 px-2 text-center">
        <ScoreCell
          value={prestasi}
          onChange={onChangePrestasi}
          ariaLabel={`Core Abilities ${tierLabel} Prestasi ${studentName}`}
        />
      </td>
      <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold bg-sky-50 text-sky-900">
        {formatScore(total, 2)}
      </td>
    </>
  );
}
