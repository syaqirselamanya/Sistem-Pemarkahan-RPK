import { Check, Plus } from 'lucide-react';
import type { CUConfig, ProgramConfig } from '../types/rpk';

interface ProgramQuickEditorProps {
  config: ProgramConfig;
  idPrefix: string;
  title: string;
  showDominan?: boolean;
  onUpdateConfig: (nextConfig: ProgramConfig) => void;
  onClose: () => void;
}

export function ProgramQuickEditor({
  config,
  idPrefix,
  title,
  showDominan = false,
  onUpdateConfig,
  onClose,
}: ProgramQuickEditorProps) {
  const updateCU = (cuId: string, patch: Partial<CUConfig>) => {
    onUpdateConfig({
      ...config,
      cus: config.cus.map((cu) => (cu.id === cuId ? { ...cu, ...patch } : cu)),
    });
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
    onUpdateConfig({
      ...config,
      cus: [...config.cus, nextCU],
    });
  };

  return (
    <section className="bg-white border border-blue-200 rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          Selesai
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-4">
          <label
            htmlFor={`${idPrefix}-nama-pb`}
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Nama Pusat Bertauliah (PB)
          </label>
          <input
            id={`${idPrefix}-nama-pb`}
            type="text"
            value={config.namaPB}
            onChange={(e) =>
              onUpdateConfig({ ...config, namaPB: e.target.value })
            }
            placeholder="Contoh: Pusat Bertauliah Anda"
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
        <div className="md:col-span-6">
          <label
            htmlFor={`${idPrefix}-nama-program`}
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            Nama / Kod Program NOSS
          </label>
          <input
            id={`${idPrefix}-nama-program`}
            type="text"
            value={config.namaProgramNOSS}
            onChange={(e) =>
              onUpdateConfig({ ...config, namaProgramNOSS: e.target.value })
            }
            placeholder="Contoh: NAMA PROGRAM (KOD NOSS)"
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
        <div className="md:col-span-2">
          <label
            htmlFor={`${idPrefix}-no-batch`}
            className="block text-xs font-semibold text-slate-700 mb-1"
          >
            No. Batch
          </label>
          <input
            id={`${idPrefix}-no-batch`}
            type="text"
            value={config.noBatch}
            onChange={(e) =>
              onUpdateConfig({ ...config, noBatch: e.target.value })
            }
            className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-700">
            Kod &amp; Nama Unit Kompetensi (CU)
          </p>
          <button
            type="button"
            onClick={addCU}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            Tambah CU
          </button>
        </div>
        {config.cus.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">
            Belum ada Unit Kompetensi (CU). Klik <strong>Tambah CU</strong> di atas untuk mula menambah CU.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            {config.cus.map((cu, idx) => (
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
                  aria-label={`Sunting Kod CU${idx + 1}`}
                  placeholder="Kod CU"
                  className="sm:col-span-4 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                <input
                  type="text"
                  value={cu.namaCU}
                  onChange={(e) => updateCU(cu.id, { namaCU: e.target.value })}
                  aria-label={`Sunting Nama CU${idx + 1}`}
                  placeholder="Nama CU"
                  className={`${showDominan ? 'sm:col-span-5' : 'sm:col-span-7'} px-2.5 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600`}
                />
                {showDominan && (
                  <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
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
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
