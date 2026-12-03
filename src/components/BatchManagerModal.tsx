import { Check, Copy, Layers, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserProfile } from '../types/auth';
import type { BatchRecord } from '../types/rpk';
import {
  suggestNextBatchNumber,
  validateNewBatchForm,
} from '../utils/batchManager';
import { computeClassSummary } from '../utils/rpkCalculator';

interface BatchManagerModalProps {
  open: boolean;
  batches: BatchRecord[];
  activeBatchId: string;
  trainers?: UserProfile[];
  canManageBatches?: boolean;
  onClose: () => void;
  onSelectBatch: (batchId: string) => void;
  onCreateBatch: (payload: {
    noBatch: string;
    namaPB: string;
    namaProgramNOSS: string;
    copyCUs: boolean;
    trainerIds: string[];
  }) => void;
  onDuplicateBatch: (sourceBatchId: string) => void;
  onDeleteBatch: (batchId: string) => void;
}

export function BatchManagerModal({
  open,
  batches,
  activeBatchId,
  trainers = [],
  canManageBatches = true,
  onClose,
  onSelectBatch,
  onCreateBatch,
  onDuplicateBatch,
  onDeleteBatch,
}: BatchManagerModalProps) {
  const activeBatch =
    batches.find((b) => b.id === activeBatchId) ?? batches[0];

  const [noBatch, setNoBatch] = useState('');
  const [namaPB, setNamaPB] = useState('');
  const [namaProgramNOSS, setNamaProgramNOSS] = useState('');
  const [copyCUs, setCopyCUs] = useState(true);
  const [selectedTrainerIds, setSelectedTrainerIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<{
    noBatch?: string;
    namaPB?: string;
    namaProgramNOSS?: string;
  }>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeTrainers = trainers.filter((t) => t.role === 'trainer' && t.is_active);

  // Sync suggested defaults whenever modal opens or active batch changes
  useEffect(() => {
    if (open) {
      setNoBatch(suggestNextBatchNumber(batches));
      setNamaPB(activeBatch?.config.namaPB ?? '');
      setNamaProgramNOSS(activeBatch?.config.namaProgramNOSS ?? '');
      setCopyCUs(Boolean(activeBatch && activeBatch.config.cus.length > 0));
      setSelectedTrainerIds([]);
      setErrors({});
      setConfirmDeleteId(null);
    }
  }, [open, activeBatch?.id, batches.length]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const toggleTrainer = (trainerId: string) => {
    setSelectedTrainerIds((prev) =>
      prev.includes(trainerId)
        ? prev.filter((id) => id !== trainerId)
        : [...prev, trainerId],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateNewBatchForm(
      { noBatch, namaPB, namaProgramNOSS },
      batches,
    );
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    onCreateBatch({
      noBatch: noBatch.trim(),
      namaPB: namaPB.trim(),
      namaProgramNOSS: namaProgramNOSS.trim(),
      copyCUs,
      trainerIds: selectedTrainerIds,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="batch-modal-title"
        className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="batch-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Pengurusan Batch ({batches.length} Batch)
              </h2>
              <p className="text-xs text-slate-500">
                Wujudkan batch baharu atau tukar kohort pelatih — setiap batch mempunyai senarai pelatih, program, dan markah CU berasingan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup tetingkap pengurusan batch"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-6">
          {/* Create New Batch Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-slate-50/80 border border-slate-200 rounded-lg p-4 space-y-3.5"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Wujudkan Batch Baharu
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-3">
                <label
                  htmlFor="new-batch-no"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  No. Batch
                </label>
                <input
                  id="new-batch-no"
                  type="text"
                  value={noBatch}
                  onChange={(e) => {
                    setNoBatch(e.target.value);
                    if (errors.noBatch) {
                      setErrors((prev) => ({ ...prev, noBatch: undefined }));
                    }
                  }}
                  placeholder="Contoh: 2"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {errors.noBatch && (
                  <p className="text-xs text-red-600 mt-1">{errors.noBatch}</p>
                )}
              </div>

              <div className="sm:col-span-9">
                <label
                  htmlFor="new-batch-pb"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Pusat Bertauliah (PB)
                </label>
                <input
                  id="new-batch-pb"
                  type="text"
                  value={namaPB}
                  onChange={(e) => {
                    setNamaPB(e.target.value);
                    if (errors.namaPB) {
                      setErrors((prev) => ({ ...prev, namaPB: undefined }));
                    }
                  }}
                  placeholder="Contoh: Pusat Bertauliah Anda"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {errors.namaPB && (
                  <p className="text-xs text-red-600 mt-1">{errors.namaPB}</p>
                )}
              </div>

              <div className="sm:col-span-12">
                <label
                  htmlFor="new-batch-program"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama / Kod Program NOSS
                </label>
                <input
                  id="new-batch-program"
                  type="text"
                  value={namaProgramNOSS}
                  onChange={(e) => {
                    setNamaProgramNOSS(e.target.value);
                    if (errors.namaProgramNOSS) {
                      setErrors((prev) => ({
                        ...prev,
                        namaProgramNOSS: undefined,
                      }));
                    }
                  }}
                  placeholder="Contoh: NAMA PROGRAM (KOD NOSS)"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {errors.namaProgramNOSS && (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.namaProgramNOSS}
                  </p>
                )}
              </div>
            </div>

            {activeTrainers.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-xs font-semibold text-slate-700">
                  Pilih Trainer Bertanggungjawab (pilihan, boleh lebih daripada seorang)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeTrainers.map((t) => {
                    const checked = selectedTrainerIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border rounded-md cursor-pointer ${
                          checked
                            ? 'bg-blue-50 border-blue-400 text-blue-900 font-semibold'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTrainer(t.id)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                        {t.full_name}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {activeBatch && activeBatch.config.cus.length > 0 && (
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={copyCUs}
                    onChange={(e) => setCopyCUs(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>
                    Salin senarai CU ({activeBatch.config.cus.length} CU) &amp; bilangan tugasan daripada Batch {activeBatch.config.noBatch}
                  </span>
                </label>
              </div>
            )}

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={!canManageBatches}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Wujudkan Batch
              </button>
            </div>
          </form>

          {/* Existing Batches List */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Senarai Batch Sedia Ada
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {batches.map((batch) => {
                const isActive = batch.id === activeBatchId;
                const stats = computeClassSummary(batch);
                return (
                  <div
                    key={batch.id}
                    className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isActive ? 'bg-blue-50/50' : 'bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          Batch {batch.config.noBatch}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Aktif
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-xs truncate mt-0.5 ${
                          batch.config.namaProgramNOSS
                            ? 'text-slate-700'
                            : 'text-slate-400 italic'
                        }`}
                        title={
                          batch.config.namaProgramNOSS ||
                          'Program NOSS belum ditetapkan'
                        }
                      >
                        {batch.config.namaProgramNOSS ||
                          'Program NOSS belum ditetapkan'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {stats.totalStudents} pelatih · {batch.config.cus.length} CU · {stats.terampilCount} Terampil
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectBatch(batch.id);
                            onClose();
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap"
                        >
                          Buka Batch
                        </button>
                      )}

                      {canManageBatches && (
                        <>
                          <button
                            type="button"
                            onClick={() => onDuplicateBatch(batch.id)}
                            aria-label={`Salin struktur Batch ${batch.config.noBatch}`}
                            title="Salin struktur program & CU ke batch baharu (tanpa pelatih)"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            Salin Struktur
                          </button>

                          {confirmDeleteId === batch.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteBatch(batch.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
                              >
                                Sahkan Padam
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(batch.id)}
                              aria-label={`Padam Batch ${batch.config.noBatch}`}
                              title={`Padam Batch ${batch.config.noBatch}`}
                              className="p-1.5 text-slate-400 hover:text-red-700 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
