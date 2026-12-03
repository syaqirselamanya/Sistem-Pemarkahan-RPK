import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  Pencil,
  Printer,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AppState, CUConfig, ProgramConfig } from '../types/rpk';
import { downloadRPKPdf } from '../utils/pdfExport';
import { computeStudentRPK, formatScore } from '../utils/rpkCalculator';
import { OfficialRPKSheet } from './OfficialRPKSheet';

interface ReportPreviewViewProps {
  state: AppState;
  selectedStudentId: string;
  onSelectStudent: (studentId: string) => void;
  printScope: 'single' | 'all';
  onChangePrintScope: (scope: 'single' | 'all') => void;
  onTriggerPrint: () => void;
  onUpdateConfig: (nextConfig: ProgramConfig) => void;
  onOpenStudents: () => void;
}

export function ReportPreviewView({
  state,
  selectedStudentId,
  onSelectStudent,
  printScope,
  onChangePrintScope,
  onTriggerPrint,
  onUpdateConfig,
  onOpenStudents,
}: ReportPreviewViewProps) {
  const [showMySpikePanel, setShowMySpikePanel] = useState(false);
  const [showQuickEdit, setShowQuickEdit] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const updateCU = (cuId: string, patch: Partial<CUConfig>) => {
    onUpdateConfig({
      ...state.config,
      cus: state.config.cus.map((cu) =>
        cu.id === cuId ? { ...cu, ...patch } : cu,
      ),
    });
  };

  const selectedIndex = useMemo(() => {
    const idx = state.students.findIndex((s) => s.id === selectedStudentId);
    return idx >= 0 ? idx : 0;
  }, [state.students, selectedStudentId]);

  const currentStudent = state.students[selectedIndex] ?? state.students[0];
  const currentComputed = useMemo(
    () => (currentStudent ? computeStudentRPK(currentStudent, state.config) : null),
    [currentStudent, state.config],
  );

  const handleCopyMySpike = async () => {
    if (!currentComputed) return;
    const lines = [
      `PELATIH: ${currentComputed.student.nama} (${currentComputed.student.noKP})`,
      ...currentComputed.rows.map(
        (r) =>
          `${r.kodCU} | PKK Peng: ${formatScore(r.mySpikePengetahuan100, 2)} | PKK Pres: ${formatScore(r.mySpikePrestasi100, 2)} | PA Peng: ${formatScore(r.paPengetahuan100 ?? 0, 2)} | PA Pres: ${formatScore(r.paPrestasi100 ?? 0, 2)} | Keseluruhan: ${formatScore(r.peratusKeseluruhan, 2)}%`,
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedId(currentComputed.student.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleDownloadPdf = () => {
    const targetStudents =
      printScope === 'all'
        ? state.students
        : currentStudent
          ? [currentStudent]
          : [];
    if (targetStudents.length === 0) return;

    setExportingPdf(true);
    try {
      const filename = downloadRPKPdf(targetStudents, state.config);
      setPrintNotice(
        `Fail PDF A4 (${filename}) berjaya dimuat turun — buka fail PDF ini untuk mencetak terus ke pencetak.`,
      );
    } catch {
      setPrintNotice(
        'Gagal menjana fail PDF. Sila cuba lagi atau eksport melalui fail Excel (.xlsx).',
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDirectPrint = () => {
    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (inIframe) {
      setPrintNotice(
        'Jika tetingkap cetakan pelayar tidak muncul dalam mod pratonton ini, klik "Muat Turun PDF (A4)" di sebelah untuk simpan dan cetak dengan format A4 Landskap tepat.',
      );
    }
    onTriggerPrint();
  };

  if (!currentStudent) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
        <p className="text-sm text-slate-600">
          Tiada pelatih direkodkan dalam Batch {state.config.noBatch} lagi. Sila tambah pelatih untuk menjana helaian RPK individu.
        </p>
        <button
          type="button"
          onClick={onOpenStudents}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
        >
          Tambah Pelatih ke Batch {state.config.noBatch}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Print Mode Bar */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Laporan Rasmi RPK (JPK/RPK2023/T123)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Helaian individu dijana automatik sedia dicetak dalam format A4 Landskap untuk fail portfolio setiap pelatih.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Mod pratonton cetakan"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
          >
            <button
              type="button"
              onClick={() => onChangePrintScope('single')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                printScope === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Individu (1 Pelatih)
            </button>
            <button
              type="button"
              onClick={() => onChangePrintScope('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                printScope === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua {state.students.length} Pelatih (Cetak Pukal)
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {exportingPdf
              ? 'Menjana PDF...'
              : printScope === 'all'
                ? `Muat Turun PDF Semua (${state.students.length} Muka Surat)`
                : 'Muat Turun PDF (A4)'}
          </button>

          <button
            type="button"
            onClick={handleDirectPrint}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Cetak Terus
          </button>
        </div>
      </section>

      {printNotice && (
        <div
          role="status"
          className="bg-blue-50 border border-blue-200 text-blue-950 rounded-lg px-4 py-2.5 text-xs flex items-center justify-between gap-3"
        >
          <span>{printNotice}</span>
          <button
            type="button"
            onClick={() => setPrintNotice(null)}
            className="font-semibold text-blue-800 hover:text-blue-950 whitespace-nowrap"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Trainee Switcher Bar (Single Mode) */}
      {printScope === 'single' && (
        <section className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => {
                const prevIdx =
                  (selectedIndex - 1 + state.students.length) % state.students.length;
                onSelectStudent(state.students[prevIdx].id);
              }}
              aria-label="Pelatih sebelumnya"
              className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <label className="flex-1 min-w-0">
              <span className="sr-only">Pilih pelatih untuk pratonton RPK</span>
              <select
                value={currentStudent.id}
                onChange={(e) => onSelectStudent(e.target.value)}
                aria-label="Pilih pelatih untuk pratonton RPK"
                className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {state.students.map((s, idx) => (
                  <option key={s.id} value={s.id}>
                    {idx + 1}. {s.nama} — {s.noKP}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => {
                const nextIdx = (selectedIndex + 1) % state.students.length;
                onSelectStudent(state.students[nextIdx].id);
              }}
              aria-label="Pelatih seterusnya"
              className="p-2 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700 shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Pelatih {selectedIndex + 1} / {state.students.length}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowQuickEdit((prev) => !prev)}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-800 underline underline-offset-2 whitespace-nowrap"
            >
              <Pencil className="w-3 h-3" aria-hidden="true" />
              {showQuickEdit ? 'Tutup Suntingan' : 'Sunting Program & CU'}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowMySpikePanel((prev) => !prev)}
              className="font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2 whitespace-nowrap"
            >
              {showMySpikePanel ? 'Tutup Ringkasan MySPIKE' : 'Salin Markah MySPIKE'}
            </button>
          </div>
        </section>
      )}

      {/* Quick Inline Editor for Program & CU Names (Updates Official Sheet Live) */}
      {showQuickEdit && (
        <section className="bg-white border border-blue-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Sunting Maklumat Program &amp; Nama CU (Kemas Kini Terus pada Helaian RPK)
            </h2>
            <button
              type="button"
              onClick={() => setShowQuickEdit(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Selesai
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4">
              <label htmlFor="rpt-pb" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama PB
              </label>
              <input
                id="rpt-pb"
                type="text"
                value={state.config.namaPB}
                onChange={(e) =>
                  onUpdateConfig({ ...state.config, namaPB: e.target.value })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div className="md:col-span-6">
              <label htmlFor="rpt-program" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama / Kod Program NOSS
              </label>
              <input
                id="rpt-program"
                type="text"
                value={state.config.namaProgramNOSS}
                onChange={(e) =>
                  onUpdateConfig({
                    ...state.config,
                    namaProgramNOSS: e.target.value,
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="rpt-batch" className="block text-xs font-semibold text-slate-700 mb-1">
                No. Batch
              </label>
              <input
                id="rpt-batch"
                type="text"
                value={state.config.noBatch}
                onChange={(e) =>
                  onUpdateConfig({ ...state.config, noBatch: e.target.value })
                }
                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 grid grid-cols-1 gap-2">
            {state.config.cus.map((cu, idx) => (
              <div
                key={cu.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
              >
                <span className="sm:col-span-1 text-xs font-mono font-semibold text-slate-500">
                  CU{idx + 1}
                </span>
                <input
                  type="text"
                  value={cu.kodCU}
                  onChange={(e) => updateCU(cu.id, { kodCU: e.target.value })}
                  aria-label={`Kod CU${idx + 1} pada laporan`}
                  className="sm:col-span-4 px-2.5 py-1 text-xs font-mono border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  value={cu.namaCU}
                  onChange={(e) => updateCU(cu.id, { namaCU: e.target.value })}
                  aria-label={`Nama CU${idx + 1} pada laporan`}
                  className="sm:col-span-7 px-2.5 py-1 text-xs border border-slate-300 rounded-md"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Optional MySPIKE Quick-Copy Helper (Blue Cells Only) */}
      {printScope === 'single' && showMySpikePanel && currentComputed && (
        <section className="bg-sky-50/70 border border-sky-200 rounded-lg p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-sky-950">
                Ringkasan Ruangan Biru MySPIKE — {currentStudent.nama}
              </h2>
              <p className="text-xs text-sky-800">
                Hanya nilai markah dalam ruangan biru ini perlu dimasukkan ke dalam portal MySPIKE.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyMySpike}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-950 bg-white border border-sky-300 rounded-md hover:bg-sky-100 whitespace-nowrap shrink-0"
            >
              {copiedId === currentStudent.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  Disalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Salin Semua Baris
                </>
              )}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs bg-white border border-sky-200 rounded">
              <thead>
                <tr className="bg-sky-100/70 text-sky-950 font-semibold border-b border-sky-200">
                  <th className="py-1.5 px-2.5 text-left">Kod CU</th>
                  <th className="py-1.5 px-2.5 text-right">PKK Pengetahuan (100%)</th>
                  <th className="py-1.5 px-2.5 text-right">PKK Prestasi (100%)</th>
                  <th className="py-1.5 px-2.5 text-right">PA Pengetahuan (100%)</th>
                  <th className="py-1.5 px-2.5 text-right">PA Prestasi (100%)</th>
                  <th className="py-1.5 px-2.5 text-right">Keseluruhan (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100 font-mono tabular-nums">
                {currentComputed.rows.map((row) => (
                  <tr key={row.cuId}>
                    <td className="py-1.5 px-2.5 font-medium text-slate-900">
                      {row.kodCU}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-sky-900 font-semibold">
                      {formatScore(row.mySpikePengetahuan100, 2)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-sky-900 font-semibold">
                      {formatScore(row.mySpikePrestasi100, 2)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-sky-900 font-semibold">
                      {formatScore(row.paPengetahuan100 ?? 0, 2)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-sky-900 font-semibold">
                      {formatScore(row.paPrestasi100 ?? 0, 2)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-slate-900 font-bold">
                      {formatScore(row.peratusKeseluruhan, 2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Official RPK Sheet Preview Container */}
      {printScope === 'single' ? (
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[1080px]">
            <OfficialRPKSheet student={currentStudent} config={state.config} />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-blue-50/70 border border-blue-200 rounded-lg px-4 py-3 text-xs text-blue-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              Mod Cetak Pukal aktif: Kesemua <strong>{state.students.length} helaian RPK individu</strong> dijana dalam 1 fail PDF A4 Landskap (1 pelatih = 1 muka surat) sedia dicetak.
            </span>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="font-semibold text-blue-800 underline underline-offset-2 whitespace-nowrap"
            >
              Muat Turun PDF Pukal Sekarang
            </button>
          </div>
          <div className="space-y-6 overflow-x-auto pb-4">
            {state.students.map((student, idx) => (
              <div key={student.id} className="min-w-[1080px]">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5 px-1">
                  <span className="font-medium text-slate-700">
                    Helaian {idx + 1} / {state.students.length} — {student.nama}
                  </span>
                  <span className="font-mono tabular-nums">{student.noKP}</span>
                </div>
                <OfficialRPKSheet student={student} config={state.config} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
