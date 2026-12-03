import {
  AlertTriangle,
  BookOpen,
  ClipboardEdit,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AppState,
  CUConfig,
  JPKWeights,
  ProgramConfig,
} from '../types/rpk';
import {
  DEFAULT_JPK_WEIGHTS,
  MIN_TUGASAN,
  formatCompactNumber,
  getActiveTugasanCount,
  getDerivedWeightTotals,
  resolveJPKWeights,
} from '../utils/rpkCalculator';

interface CUManagementViewProps {
  state: AppState;
  onUpdateConfig: (nextConfig: ProgramConfig) => void;
  onAddTugasan: (cuId: string) => void;
  onRemoveTugasan: (cuId: string, tugasanIndex: number) => void;
  onOpenCUEntry: (cuId: string) => void;
}

export function CUManagementView({
  state,
  onUpdateConfig,
  onAddTugasan,
  onRemoveTugasan,
  onOpenCUEntry,
}: CUManagementViewProps) {
  const { config } = state;
  const [notice, setNotice] = useState<string | null>(null);

  const weights = resolveJPKWeights(config.weights);
  const weightTotals = getDerivedWeightTotals(weights);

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
    setNotice(`Unit Kompetensi ${kodCU} ditambah ke Batch ${config.noBatch}.`);
  };

  const removeCU = (cuId: string) => {
    updateField(
      'cus',
      config.cus.filter((cu) => cu.id !== cuId),
    );
  };

  const updateWeight = (key: keyof JPKWeights, raw: string) => {
    const parsed = raw.trim() === '' ? 0 : Number(raw);
    const clamped = Number.isFinite(parsed)
      ? Math.max(0, Math.min(100, parsed))
      : 0;
    onUpdateConfig({
      ...config,
      weights: { ...weights, [key]: clamped },
    });
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pengurusan Unit Kompetensi (CU) — Batch {config.noBatch}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tambah, edit, atau urus senarai CU, tanda CU Dominan, bilangan Kertas Tugasan (tanpa had), serta maklumat penilaian batch ini.
          </p>
        </div>
        <button
          type="button"
          onClick={addCU}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah CU Baharu
        </button>
      </section>

      {notice && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"
        >
          {notice}
        </div>
      )}

      {/* CU List & Unlimited Tugasan Manager */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Senarai Unit Kompetensi &amp; Tugasan ({config.cus.length} CU)
            </h2>
          </div>
        </div>

        {config.cus.length === 0 ? (
          <div className="py-10 px-4 text-center border border-dashed border-slate-200 rounded-lg space-y-3">
            <p className="text-sm text-slate-600">
              Belum ada Unit Kompetensi (CU) untuk Batch {config.noBatch}. Klik <strong>Tambah CU Baharu</strong> untuk memulakan struktur penilaian.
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
                        onChange={(e) =>
                          updateCU(cu.id, { kodCU: e.target.value })
                        }
                        aria-label={`Kod CU ${idx + 1}`}
                        className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div className="md:col-span-4">
                      <input
                        type="text"
                        value={cu.namaCU}
                        onChange={(e) =>
                          updateCU(cu.id, { namaCU: e.target.value })
                        }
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
                    <div className="md:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenCUEntry(cu.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap"
                      >
                        <ClipboardEdit
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        Markah
                      </button>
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

                  {/* Per-CU Unlimited Tugasan */}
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

      {/* Batch JPK Weights (Preserving editable JPK percentage rules for assigned Trainer/Admin/Owner) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Wajaran Peratusan Markah JPK (Batch {config.noBatch})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Jumlah PKK + PA:{' '}
              <strong
                className={`font-mono ${
                  weightTotals.totalCU === 100
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {formatCompactNumber(weightTotals.totalCU)}%
              </strong>{' '}
              (PKK {formatCompactNumber(weightTotals.pkk)}% · PA{' '}
              {formatCompactNumber(weightTotals.pa)}%)
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateConfig({ ...config, weights: { ...DEFAULT_JPK_WEIGHTS } })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Set Semula Rasmi JPK
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {(
            [
              ['tugasan', 'Kertas Tugasan (%)'],
              ['teori', 'Teori / Kuiz / LT (%)'],
              ['amali', 'Ujian Amali (%)'],
              ['paPengetahuan', 'PA Pengetahuan (%)'],
              ['paPrestasi', 'PA Prestasi (%)'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label
                htmlFor={`cu-w-${key}`}
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {label}
              </label>
              <input
                id={`cu-w-${key}`}
                type="number"
                min={0}
                max={100}
                step="any"
                value={weights[key]}
                onChange={(e) => updateWeight(key, e.target.value)}
                className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>
          ))}
        </div>

        {weightTotals.totalCU !== 100 && (
          <div
            role="alert"
            className="flex items-center gap-2 px-3 py-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Jumlah wajaran semasa ialah{' '}
              <strong className="font-mono">
                {formatCompactNumber(weightTotals.totalCU)}%
              </strong>{' '}
              (disyorkan 100%).
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
