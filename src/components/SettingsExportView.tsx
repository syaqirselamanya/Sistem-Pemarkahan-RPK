import {
  AlertTriangle,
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
  JPKWeights,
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
  DEFAULT_JPK_WEIGHTS,
  MIN_TUGASAN,
  formatCompactNumber,
  getActiveTugasanCount,
  getDerivedWeightTotals,
  resolveJPKWeights,
} from '../utils/rpkCalculator';

interface SettingsExportViewProps {
  state: AppState;
  workspace: WorkspaceState;
  onUpdateConfig: (nextConfig: ProgramConfig) => void;
  onReplaceActiveBatch: (nextState: AppState) => void;
  onReplaceWorkspace: (nextWorkspace: WorkspaceState) => void;
  onResetWorkspace: () => void;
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
  onResetWorkspace,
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

  const weights = resolveJPKWeights(config.weights);
  const weightTotals = getDerivedWeightTotals(weights);

  const updateField = <K extends keyof ProgramConfig>(
    key: K,
    value: ProgramConfig[K],
  ) => {
    onUpdateConfig({ ...config, [key]: value });
  };

  const updateWeight = (key: keyof JPKWeights, raw: string) => {
    const parsed = raw.trim() === '' ? 0 : Number(raw);
    const clamped = Number.isFinite(parsed)
      ? Math.max(0, Math.min(100, parsed))
      : 0;
    onUpdateConfig({
      ...config,
      weights: {
        ...weights,
        [key]: clamped,
      },
    });
  };

  const resetDefaultWeights = () => {
    onUpdateConfig({
      ...config,
      weights: { ...DEFAULT_JPK_WEIGHTS },
    });
    setFeedback({
      type: 'success',
      message: 'Wajaran peratusan markah ditetapkan semula kepada ketetapan rasmi JPK (10% / 11% / 49% / 9% / 21%).',
    });
  };

  const updateCU = (cuId: string, patch: Partial<CUConfig>) => {
    const nextCUs = config.cus.map((cu) =>
      cu.id === cuId ? { ...cu, ...patch } : cu,
    );
    updateField('cus', nextCUs);
  };

  const addCU = () => {
    const nextNum = config.cus.length + 1;
    const firstKod = config.cus[0]?.kodCU.trim() ?? '';
    const prefixMatch = firstKod.match(/^(.+)-CU\d+$/i);
    const kodCU = prefixMatch ? `${prefixMatch[1]}-CU${nextNum}` : `CU${nextNum}`;
    const nextCU: CUConfig = {
      id: `cu-${Date.now()}`,
      kodCU,
      namaCU: `Unit Kompetensi ${nextNum}`,
      cuDominan: false,
      tugasanCount: 5,
    };
    updateField('cus', [...config.cus, nextCU]);
  };

  const removeCU = (cuId: string) => {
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
              downloadWorkspaceJSONBackup(workspace);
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
              placeholder="Contoh: Pusat Bertauliah Anda"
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
              placeholder="Contoh: NAMA PROGRAM (KOD NOSS)"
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

      {/* Editable JPK Weightings */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900">
              Tetapan Peratusan / Wajaran Markah JPK
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Ubah peratusan wajaran markah mengikut garis panduan atau pindaan semasa JPK. Semua pengiraan pemarkahan, laporan RPK, PDF dan Excel dikemas kini serta-merta.
            </p>
          </div>
          <button
            type="button"
            onClick={resetDefaultWeights}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Set Semula Rasmi JPK
          </button>
        </div>

        {/* Unit Kompetensi (PKK & PA) Weights */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Penilaian Unit Kompetensi (PKK &amp; PA)
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
              <span className="text-slate-600">
                Pengetahuan: <strong className="text-slate-900">{formatCompactNumber(weightTotals.pengetahuan)}%</strong>
              </span>
              <span className="text-slate-600">
                PKK: <strong className="text-slate-900">{formatCompactNumber(weightTotals.pkk)}%</strong>
              </span>
              <span className="text-slate-600">
                PA: <strong className="text-slate-900">{formatCompactNumber(weightTotals.pa)}%</strong>
              </span>
              <span
                className={`font-semibold ${
                  weightTotals.totalCU === 100 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                Jumlah: {formatCompactNumber(weightTotals.totalCU)}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label
                htmlFor="cfg-w-tugasan"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Kertas Tugasan (%)
              </label>
              <input
                id="cfg-w-tugasan"
                type="number"
                min={0}
                max={100}
                step="any"
                value={weights.tugasan}
                onChange={(e) => updateWeight('tugasan', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-w-teori"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Teori / Kuiz / LT (%)
              </label>
              <input
                id="cfg-w-teori"
                type="number"
                min={0}
                max={100}
                step="any"
                value={weights.teori}
                onChange={(e) => updateWeight('teori', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-w-amali"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Ujian Amali / Prestasi (%)
              </label>
              <input
                id="cfg-w-amali"
                type="number"
                min={0}
                max={100}
                step="any"
                value={weights.amali}
                onChange={(e) => updateWeight('amali', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-w-pa-peng"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                PA Pengetahuan (%)
              </label>
              <input
                id="cfg-w-pa-peng"
                type="number"
                min={0}
                max={100}
                step="any"
                value={weights.paPengetahuan}
                onChange={(e) => updateWeight('paPengetahuan', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cfg-w-pa-pres"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                PA Prestasi (%)
              </label>
              <input
                id="cfg-w-pa-pres"
                type="number"
                min={0}
                max={100}
                step="any"
                value={weights.paPrestasi}
                onChange={(e) => updateWeight('paPrestasi', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {weightTotals.totalCU !== 100 && (
            <div
              role="alert"
              className="flex items-center gap-2 px-3 py-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                Jumlah keseluruhan wajaran PKK + PA semasa ialah{' '}
                <strong className="font-mono">{formatCompactNumber(weightTotals.totalCU)}%</strong>{' '}
                (disyorkan 100%). Sila semak peratusan setiap komponen.
              </span>
            </div>
          )}
        </div>

        {/* Core Abilities & Latihan Industri Weights */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Core Abilities (CA)
              </h3>
              <span
                className={`text-xs font-mono tabular-nums font-semibold ${
                  weightTotals.totalCA === 100 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                Jumlah: {formatCompactNumber(weightTotals.totalCA)}%
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cfg-w-ca-peng"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  CA Pengetahuan (%)
                </label>
                <input
                  id="cfg-w-ca-peng"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={weights.caPengetahuan}
                  onChange={(e) => updateWeight('caPengetahuan', e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="cfg-w-ca-pres"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  CA Prestasi (%)
                </label>
                <input
                  id="cfg-w-ca-pres"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={weights.caPrestasi}
                  onChange={(e) => updateWeight('caPrestasi', e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Latihan Industri (LI)
              </h3>
              <span
                className={`text-xs font-mono tabular-nums font-semibold ${
                  weightTotals.totalLI === 100 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                Jumlah: {formatCompactNumber(weightTotals.totalLI)}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="cfg-w-li-penyelia"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Penyelia (%)
                </label>
                <input
                  id="cfg-w-li-penyelia"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={weights.liPenyelia}
                  onChange={(e) => updateWeight('liPenyelia', e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="cfg-w-li-bukulog"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Buku Log (%)
                </label>
                <input
                  id="cfg-w-li-bukulog"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={weights.liBukuLog}
                  onChange={(e) => updateWeight('liBukuLog', e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="cfg-w-li-laporan"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Laporan LI (%)
                </label>
                <input
                  id="cfg-w-li-laporan"
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={weights.liLaporan}
                  onChange={(e) => updateWeight('liLaporan', e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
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
              placeholder="Nama Pegawai Penilai"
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
              placeholder="Nama Pegawai Pengesah Dalaman"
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
              Tetapkan kod CU, tajuk CU, tanda CU Dominan, serta tambah atau padam bilangan Kertas Tugasan bagi setiap CU secara berasingan (tanpa had).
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

        {config.cus.length === 0 ? (
          <div className="py-8 px-4 text-center border border-dashed border-slate-200 rounded-lg space-y-3">
            <p className="text-sm text-slate-600">
              Belum ada Unit Kompetensi (CU) ditambah. Klik <strong>Tambah CU</strong> untuk mula menetapkan senarai CU bagi program ini.
            </p>
            <button
              type="button"
              onClick={addCU}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah CU Pertama
            </button>
          </div>
        ) : (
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
                        aria-label={`Padam ${cu.kodCU}`}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Per-CU Tugasan Manager (Unlimited) */}
                  <div className="md:pl-[8.333%] flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-slate-500 font-mono tabular-nums mr-1">
                      Kertas Tugasan ({tugasanCount}):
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
                      aria-label={`Tambah Tugasan pada CU${idx + 1}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded transition-colors"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      Tambah Tugasan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Reset Workspace */}
      <section className="flex items-center justify-between pt-2 border-t border-slate-200">
        <p className="text-xs text-slate-500">
          Semua data disimpan secara automatik dalam pelayar anda (localStorage).
        </p>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetWorkspace();
                setConfirmReset(false);
                setFeedback({
                  type: 'success',
                  message: 'Semua data ruang kerja (batch, pelatih, markah dan CU) telah dikosongkan.',
                });
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700"
            >
              Sahkan Kosongkan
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
            Kosongkan Ruang Kerja
          </button>
        )}
      </section>
    </div>
  );
}
