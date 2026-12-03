import {
  Download,
  FileSpreadsheet,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type {
  AppState,
  CUConfig,
  ProgramConfig,
  WorkspaceState,
} from '../types/rpk';
import { normalizeWorkspaceState } from '../utils/batchManager';
import {
  downloadRPKExcel,
  downloadWorkspaceJSONBackup,
  importRPKExcelFile,
} from '../utils/excelExport';
import {
  MAX_TUGASAN,
  MIN_TUGASAN,
  getActiveTugasanCount,
} from '../utils/rpkCalculator';

interface SettingsExportViewProps {
  state: AppState;
  workspace: WorkspaceState;
  onUpdateConfig: (nextConfig: ProgramConfig) => void;
  onReplaceActiveBatch: (nextState: AppState) => void;
  onReplaceWorkspace: (nextWorkspace: WorkspaceState) => void;
  onResetDemoData: () => void;
  onAddTugasan: (cuId: string) => void;
  onRemoveTugasan: (cuId: string, tugasanIndex: number) => void;
  onOpenBatchManager: () => void;
}

export function SettingsExportView({
  state,
  workspace,
  onUpdateConfig,
  onReplaceActiveBatch,
  onReplaceWorkspace,
  onResetDemoData,
  onAddTugasan,
  onRemoveTugasan,
  onOpenBatchManager,
}: SettingsExportViewProps) {
  const { config } = state;
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const excelInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const updateField = <K extends keyof ProgramConfig>(
    key: K,
    value: ProgramConfig[K],
  ) => {
    onUpdateConfig({ ...config, [key]: value });
  };

  const updateCU = (cuId: string, patch: Partial<CUConfig>) => {
    const nextCUs = config.cus.map((cu) =>
      cu.id === cuId ? { ...cu, ...patch } : cu,
    );
    updateField('cus', nextCUs);
  };

  const addCU = () => {
    const nextNum = config.cus.length + 1;
    const prefix = config.cus[0]?.kodCU.replace(/-CU\d+$/i, '') || 'J582-001-3:2019';
    const nextCU: CUConfig = {
      id: `cu-${Date.now()}`,
      kodCU: `${prefix}-CU${nextNum}`,
      namaCU: `Unit Kompetensi ${nextNum}`,
      cuDominan: false,
      tugasanCount: 5,
    };
    updateField('cus', [...config.cus, nextCU]);
  };

  const removeCU = (cuId: string) => {
    if (config.cus.length <= 1) return;
    updateField(
      'cus',
      config.cus.filter((cu) => cu.id !== cuId),
    );
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await importRPKExcelFile(file, state);
      if (result.importedCount === 0) {
        setFeedback({
          type: 'error',
          message: 'Tiada helaian pelatih sah ditemui dalam fail Excel tersebut.',
        });
      } else {
        onReplaceActiveBatch({
          ...state,
          students: result.students,
        });
        setFeedback({
          type: 'success',
          message: `Berjaya mengimport ${result.importedCount} helaian pelatih daripada ${file.name} ke Batch ${state.config.noBatch}.`,
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Gagal membaca fail Excel. Pastikan format fail ialah .xlsx atau .xls yang sah.',
      });
    } finally {
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const normalized = normalizeWorkspaceState(parsed);
      if (!normalized) {
        throw new Error('Struktur JSON tidak sah');
      }
      onReplaceWorkspace(normalized);
      setFeedback({
        type: 'success',
        message: `Sandaran JSON dipulihkan (${normalized.batches.length} batch).`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Fail JSON sandaran tidak sah atau rosak.',
      });
    } finally {
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <section>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Tetapan Program &amp; Eksport Google Sheets / Excel
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Sebarang perubahan pada maklumat Pusat Bertauliah, Unit Kompetensi, dan nama PP/PPD/PPL akan terus dikemas kini pada kesemua {state.students.length} laporan individu RPK.
        </p>
      </section>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-lg border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Export / Import Google Sheets & Backup */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Eksport &amp; Import Fail RPK (Google Sheets / Excel)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Fail <code className="font-mono">.xlsx</code> yang dijana mengandungi 1 helaian Ringkasan Kelas dan {state.students.length} helaian individu (1 helaian setiap pelatih) sedia dimuat naik terus ke Google Sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              downloadRPKExcel(state);
              setFeedback({
                type: 'success',
                message: `Fail Excel RPK berbilang helaian (${state.students.length} pelatih + Ringkasan Kelas) berjaya dimuat turun.`,
              });
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            Muat Turun Excel Multi-Sheet (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => {
              downloadWorkspaceJSONBackup(workspace, workspace.batches.length);
              setFeedback({
                type: 'success',
                message: `Fail sandaran JSON (${workspace.batches.length} batch) berjaya dimuat turun.`,
              });
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Simpan Sandaran (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap">
            <Upload className="w-4 h-4" aria-hidden="true" />
            Import RPK Excel (.xlsx)
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleImportExcel}
              className="sr-only"
            />
          </label>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap">
            <Upload className="w-4 h-4" aria-hidden="true" />
            Pulih Sandaran (.json)
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJSON}
              className="sr-only"
            />
          </label>
        </div>
      </section>

      {/* Program Details */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Maklumat Pusat Bertauliah &amp; Program NOSS (Batch {config.noBatch})
          </h2>
          <button
            type="button"
            onClick={onOpenBatchManager}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            Urus / Wujudkan Batch ({workspace.batches.length})
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cfg-pb" className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Pusat Bertauliah (NAMA PB)
            </label>
            <input
              id="cfg-pb"
              type="text"
              value={config.namaPB}
              onChange={(e) => updateField('namaPB', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cfg-noss" className="block text-xs font-semibold text-slate-700 mb-1">
              Nama / Kod Program NOSS
            </label>
            <input
              id="cfg-noss"
              type="text"
              value={config.namaProgramNOSS}
              onChange={(e) => updateField('namaProgramNOSS', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cfg-batch" className="block text-xs font-semibold text-slate-700 mb-1">
              No. Batch
            </label>
            <input
              id="cfg-batch"
              type="text"
              value={config.noBatch}
              onChange={(e) => updateField('noBatch', e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cfg-pass" className="block text-xs font-semibold text-slate-700 mb-1">
              Markah Lulus Minimum (%)
            </label>
            <input
              id="cfg-pass"
              type="number"
              min={40}
              max={100}
              value={config.passThreshold}
              onChange={(e) =>
                updateField(
                  'passThreshold',
                  Math.max(40, Math.min(100, Number(e.target.value) || 60)),
                )
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>
      </section>

      {/* Signatories PP / PPD / PPL */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Ruangan Pengesahan Rasmi (PP / PPD / PPL)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2.5">
            <label htmlFor="cfg-pp" className="block text-xs font-semibold text-slate-700">
              Nama PP (Disediakan oleh)
            </label>
            <input
              id="cfg-pp"
              type="text"
              value={config.namaPP}
              onChange={(e) => updateField('namaPP', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <label htmlFor="cfg-pp-date" className="block text-xs font-semibold text-slate-700">
              Tarikh PP
            </label>
            <input
              id="cfg-pp-date"
              type="text"
              value={config.tarikhPP}
              onChange={(e) => updateField('tarikhPP', e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div className="space-y-2.5">
            <label htmlFor="cfg-ppd" className="block text-xs font-semibold text-slate-700">
              Nama PPD (Disemak oleh)
            </label>
            <input
              id="cfg-ppd"
              type="text"
              value={config.namaPPD}
              onChange={(e) => updateField('namaPPD', e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <label htmlFor="cfg-ppd-date" className="block text-xs font-semibold text-slate-700">
              Tarikh PPD
            </label>
            <input
              id="cfg-ppd-date"
              type="text"
              value={config.tarikhPPD}
              onChange={(e) => updateField('tarikhPPD', e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div className="space-y-2.5">
            <label htmlFor="cfg-ppl" className="block text-xs font-semibold text-slate-700">
              Nama PPL (Disahkan oleh)
            </label>
            <input
              id="cfg-ppl"
              type="text"
              value={config.namaPPL}
              onChange={(e) => updateField('namaPPL', e.target.value)}
              placeholder="Kosongkan jika diisi manual"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <label htmlFor="cfg-ppl-date" className="block text-xs font-semibold text-slate-700">
              Tarikh PPL
            </label>
            <input
              id="cfg-ppl-date"
              type="text"
              value={config.tarikhPPL}
              onChange={(e) => updateField('tarikhPPL', e.target.value)}
              placeholder="DD/MM/YYYY"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </section>

      {/* CU Definitions & Per-CU Tugasan Settings */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Senarai Unit Kompetensi &amp; Tetapan Tugasan ({config.cus.length} CU)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tetapkan kod CU, tajuk CU, tanda CU Dominan, serta tambah atau padam bilangan Kertas Tugasan (T1–T8) bagi setiap CU secara berasingan.
            </p>
          </div>
          <button
            type="button"
            onClick={addCU}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Tambah CU
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {config.cus.map((cu, idx) => {
            const tugasanCount = getActiveTugasanCount(cu);
            return (
              <div key={cu.id} className="py-3.5 space-y-2.5">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                  <div className="md:col-span-1 text-xs font-mono font-semibold text-slate-600">
                    CU{idx + 1}
                  </div>
                  <div className="md:col-span-3">
                    <input
                      type="text"
                      value={cu.kodCU}
                      onChange={(e) => updateCU(cu.id, { kodCU: e.target.value })}
                      aria-label={`Kod CU ${idx + 1}`}
                      className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="md:col-span-5">
                    <input
                      type="text"
                      value={cu.namaCU}
                      onChange={(e) => updateCU(cu.id, { namaCU: e.target.value })}
                      aria-label={`Nama CU ${idx + 1}`}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cu.cuDominan}
                        onChange={(e) =>
                          updateCU(cu.id, { cuDominan: e.target.checked })
                        }
                        className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      Dominan
                    </label>
                  </div>
                  <div className="md:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeCU(cu.id)}
                      disabled={config.cus.length <= 1}
                      aria-label={`Padam ${cu.kodCU}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 disabled:opacity-30 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Per-CU Tugasan Manager */}
                <div className="md:pl-[8.333%] flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500 font-mono tabular-nums mr-1">
                    Kertas Tugasan ({tugasanCount}/{MAX_TUGASAN}):
                  </span>
                  {Array.from({ length: tugasanCount }, (_, tIdx) => (
                    <span
                      key={tIdx}
                      className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 text-xs font-mono bg-slate-100 border border-slate-200 rounded text-slate-800"
                    >
                      T{tIdx + 1}
                      {tugasanCount > MIN_TUGASAN && (
                        <button
                          type="button"
                          onClick={() => onRemoveTugasan(cu.id, tIdx)}
                          aria-label={`Padam Tugasan T${tIdx + 1} pada CU${idx + 1}`}
                          title={`Padam T${tIdx + 1}`}
                          className="p-0.5 text-slate-400 hover:text-red-600 rounded"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => onAddTugasan(cu.id)}
                    disabled={tugasanCount >= MAX_TUGASAN}
                    aria-label={`Tambah Tugasan pada CU${idx + 1}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed rounded transition-colors"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    Tambah Tugasan
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Reset Demo Data */}
      <section className="flex items-center justify-between pt-2 border-t border-slate-200">
        <p className="text-xs text-slate-500">
          Semua data disimpan secara automatik dalam pelayar anda (localStorage).
        </p>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setConfirmReset(false);
                setFeedback({
                  type: 'success',
                  message: 'Data kelas ditetapkan semula kepada contoh asal 25 pelatih.',
                });
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700"
            >
              Sahkan Set Semula
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900"
            >
              Batal
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-300 rounded-lg hover:border-red-300"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Set Semula Data Contoh (25 Pelatih)
          </button>
        )}
      </section>
    </div>
  );
}
