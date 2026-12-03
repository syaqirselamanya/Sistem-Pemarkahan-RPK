import {
  Check,
  Copy,
  Filter,
  Layers,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  BatchTrainerAssignment,
  EnrichedBatchRecord,
  UserProfile,
} from '../types/auth';
import {
  suggestNextBatchNumber,
  validateNewBatchForm,
} from '../utils/batchManager';
import {
  canAssignTrainers,
  canCreateOrDeleteBatch,
  getTrainerIdsForBatch,
} from '../utils/rbac';
import { computeClassSummary } from '../utils/rpkCalculator';

interface BatchesAndAssignmentViewProps {
  mode: 'batches' | 'assignments';
  currentUser: UserProfile;
  batches: EnrichedBatchRecord[];
  activeBatchId: string;
  profiles: UserProfile[];
  assignments: BatchTrainerAssignment[];
  onSelectBatch: (batchId: string) => void;
  onCreateBatch: (payload: {
    noBatch: string;
    namaPB: string;
    namaProgramNOSS: string;
    copyCUs: boolean;
    trainerIds: string[];
  }) => Promise<void>;
  onDuplicateBatch: (sourceBatchId: string) => Promise<void>;
  onDeleteBatch: (batchId: string) => Promise<void>;
  onUpdateBatchTrainers: (
    batchId: string,
    nextTrainerIds: string[],
  ) => Promise<void>;
}

export function BatchesAndAssignmentView({
  mode,
  currentUser,
  batches,
  activeBatchId,
  profiles,
  assignments,
  onSelectBatch,
  onCreateBatch,
  onDuplicateBatch,
  onDeleteBatch,
  onUpdateBatchTrainers,
}: BatchesAndAssignmentViewProps) {
  const canCreate = canCreateOrDeleteBatch(currentUser.role);
  const canAssign = canAssignTrainers(currentUser.role);

  const trainers = useMemo(
    () => profiles.filter((p) => p.role === 'trainer'),
    [profiles],
  );
  const activeTrainers = useMemo(
    () => trainers.filter((t) => t.is_active),
    [trainers],
  );
  const trainerMap = useMemo(
    () => new Map(trainers.map((t) => [t.id, t])),
    [trainers],
  );

  const activeBatch =
    batches.find((b) => b.id === activeBatchId) ?? batches[0] ?? null;

  // Filter batches by trainer (Owner / Admin)
  const [trainerFilter, setTrainerFilter] = useState<string>('all');

  // Create batch form
  const [noBatch, setNoBatch] = useState(() => suggestNextBatchNumber(batches));
  const [namaPB, setNamaPB] = useState(activeBatch?.config.namaPB ?? '');
  const [namaProgramNOSS, setNamaProgramNOSS] = useState(
    activeBatch?.config.namaProgramNOSS ?? '',
  );
  const [copyCUs, setCopyCUs] = useState(
    Boolean(activeBatch && activeBatch.config.cus.length > 0),
  );
  const [newBatchTrainerIds, setNewBatchTrainerIds] = useState<string[]>([]);
  const [formErrors, setFormErrors] = useState<{
    noBatch?: string;
    namaPB?: string;
    namaProgramNOSS?: string;
  }>({});
  const [creating, setCreating] = useState(false);

  // Per-batch assignment editing
  const [editingAssignBatchId, setEditingAssignBatchId] = useState<string | null>(
    null,
  );
  const [draftTrainerIds, setDraftTrainerIds] = useState<string[]>([]);
  const [savingBatchId, setSavingBatchId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const filteredBatches = useMemo(() => {
    if (!canAssign || trainerFilter === 'all') return batches;
    if (trainerFilter === 'unassigned') {
      return batches.filter(
        (b) => getTrainerIdsForBatch(b.id, assignments).length === 0,
      );
    }
    return batches.filter((b) =>
      getTrainerIdsForBatch(b.id, assignments).includes(trainerFilter),
    );
  }, [batches, assignments, trainerFilter, canAssign]);

  const toggleNewBatchTrainer = (trainerId: string) => {
    setNewBatchTrainerIds((prev) =>
      prev.includes(trainerId)
        ? prev.filter((id) => id !== trainerId)
        : [...prev, trainerId],
    );
  };

  const toggleDraftTrainer = (trainerId: string) => {
    setDraftTrainerIds((prev) =>
      prev.includes(trainerId)
        ? prev.filter((id) => id !== trainerId)
        : [...prev, trainerId],
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const validation = validateNewBatchForm(
      { noBatch, namaPB, namaProgramNOSS },
      batches,
    );
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    setCreating(true);
    try {
      await onCreateBatch({
        noBatch: noBatch.trim(),
        namaPB: namaPB.trim(),
        namaProgramNOSS: namaProgramNOSS.trim(),
        copyCUs,
        trainerIds: newBatchTrainerIds,
      });
      setNoBatch(suggestNextBatchNumber([...batches, { id: 'tmp', createdAt: '', config: { ...(activeBatch?.config ?? { namaPB: '', noBatch: noBatch.trim(), namaProgramNOSS: '', passThreshold: 60, namaPP: '', tarikhPP: '', namaPPD: '', tarikhPPD: '', namaPPL: '', tarikhPPL: '', tarikhKemaskini: '', cus: [] }), noBatch: noBatch.trim() }, students: [] }]));
      setNewBatchTrainerIds([]);
      setFormErrors({});
      setFeedback({
        type: 'success',
        message: `Batch ${noBatch.trim()} berjaya diwujudkan${
          newBatchTrainerIds.length > 0
            ? ` dengan ${newBatchTrainerIds.length} Trainer ditugaskan.`
            : '.'
        }`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal mewujudkan batch baharu.',
      });
    } finally {
      setCreating(false);
    }
  };

  const startEditAssignment = (batchId: string) => {
    setEditingAssignBatchId(batchId);
    setDraftTrainerIds(getTrainerIdsForBatch(batchId, assignments));
    setFeedback(null);
  };

  const handleSaveAssignment = async (batch: EnrichedBatchRecord) => {
    setSavingBatchId(batch.id);
    setFeedback(null);
    try {
      await onUpdateBatchTrainers(batch.id, draftTrainerIds);
      setEditingAssignBatchId(null);
      setFeedback({
        type: 'success',
        message: `Assignment Trainer bagi Batch ${batch.config.noBatch} berjaya dikemas kini (${draftTrainerIds.length} Trainer).`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengemas kini assignment Trainer.',
      });
    } finally {
      setSavingBatchId(null);
    }
  };

  const pageTitle =
    mode === 'assignments'
      ? 'Assignment Trainer Mengikut Batch'
      : currentUser.role === 'trainer'
        ? 'Batch Saya'
        : 'Semua Batch & Assignment Trainer';

  const pageSubtitle =
    mode === 'assignments'
      ? 'Tetapkan seorang atau lebih Trainer bagi setiap batch, tukar assignment, dan semak senarai batch mengikut Trainer.'
      : currentUser.role === 'trainer'
        ? 'Senarai batch yang telah ditugaskan kepada anda. Pilih mana-mana batch untuk mengurus pelajar, CU, markah dan laporan.'
        : 'Wujudkan batch baharu, pilih Trainer bertanggungjawab (menyokong berbilang Trainer per batch), dan tapis mengikut Trainer.';

  return (
    <div className="space-y-6 max-w-6xl">
      <section>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {pageTitle}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{pageSubtitle}</p>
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

      {/* Create Batch + Assign Trainers (Owner & Admin on Batches view) */}
      {canCreate && mode === 'batches' && (
        <form
          onSubmit={handleCreateSubmit}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Wujudkan Batch Baharu &amp; Tugaskan Trainer
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <label
                htmlFor="page-new-batch-no"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                No. Batch
              </label>
              <input
                id="page-new-batch-no"
                type="text"
                value={noBatch}
                onChange={(e) => {
                  setNoBatch(e.target.value);
                  setFormErrors((prev) => ({ ...prev, noBatch: undefined }));
                }}
                placeholder="Contoh: 01"
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {formErrors.noBatch && (
                <p className="text-xs text-red-600 mt-1">{formErrors.noBatch}</p>
              )}
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="page-new-batch-pb"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama Pusat Bertauliah (PB)
              </label>
              <input
                id="page-new-batch-pb"
                type="text"
                value={namaPB}
                onChange={(e) => {
                  setNamaPB(e.target.value);
                  setFormErrors((prev) => ({ ...prev, namaPB: undefined }));
                }}
                placeholder="Nama Pusat Bertauliah"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {formErrors.namaPB && (
                <p className="text-xs text-red-600 mt-1">{formErrors.namaPB}</p>
              )}
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="page-new-batch-noss"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nama / Kod Program NOSS
              </label>
              <input
                id="page-new-batch-noss"
                type="text"
                value={namaProgramNOSS}
                onChange={(e) => {
                  setNamaProgramNOSS(e.target.value);
                  setFormErrors((prev) => ({
                    ...prev,
                    namaProgramNOSS: undefined,
                  }));
                }}
                placeholder="Contoh: NAMA PROGRAM (KOD NOSS)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {formErrors.namaProgramNOSS && (
                <p className="text-xs text-red-600 mt-1">
                  {formErrors.namaProgramNOSS}
                </p>
              )}
            </div>
          </div>

          {/* Multi-Trainer Assignment Selector */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              Pilih Trainer Bertanggungjawab (boleh pilih lebih daripada seorang)
            </p>
            {activeTrainers.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Belum ada akaun Trainer aktif. Anda boleh mewujudkan batch dahulu dan menetapkan Trainer kemudian.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeTrainers.map((trainer) => {
                  const selected = newBatchTrainerIds.includes(trainer.id);
                  return (
                    <label
                      key={trainer.id}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border rounded-lg cursor-pointer transition-colors ${
                        selected
                          ? 'bg-blue-50 border-blue-400 text-blue-900'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleNewBatchTrainer(trainer.id)}
                        className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <span>{trainer.full_name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {activeBatch && activeBatch.config.cus.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={copyCUs}
                onChange={(e) => setCopyCUs(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>
                Salin senarai CU ({activeBatch.config.cus.length} CU) &amp; wajaran JPK daripada Batch {activeBatch.config.noBatch}
              </span>
            </label>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {creating ? 'Menyimpan...' : 'Wujudkan Batch'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar & Batch List */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Senarai Batch ({filteredBatches.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {canAssign
                ? 'Klik "Urus Trainer" pada mana-mana batch untuk menukar atau menambah assignment Trainer.'
                : 'Hanya batch yang ditugaskan kepada anda dipaparkan di sini.'}
            </p>
          </div>

          {canAssign && (
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <label htmlFor="filter-batch-trainer" className="sr-only">
                Tapis batch mengikut Trainer
              </label>
              <select
                id="filter-batch-trainer"
                value={trainerFilter}
                onChange={(e) => setTrainerFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="all">Semua Trainer ({batches.length} batch)</option>
                <option value="unassigned">Belum Diassign Trainer</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name} {!t.is_active ? '(Nyahaktif)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {filteredBatches.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users
              className="w-8 h-8 text-slate-300 mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-700">
              {currentUser.role === 'trainer'
                ? 'Tiada batch yang diassign kepada akaun anda buat masa ini.'
                : 'Tiada batch ditemui bagi tapisan semasa.'}
            </p>
            {currentUser.role === 'trainer' && (
              <p className="text-xs text-slate-500">
                Sila hubungi Admin atau Owner untuk menugaskan batch kepada anda.
              </p>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredBatches.map((batch) => {
              const isActive = batch.id === activeBatchId;
              const stats = computeClassSummary(batch);
              const assignedTrainerIds = getTrainerIdsForBatch(
                batch.id,
                assignments,
              );
              const isEditingAssign = editingAssignBatchId === batch.id;

              return (
                <div
                  key={batch.id}
                  className={`p-4 space-y-3 ${isActive ? 'bg-blue-50/40' : 'bg-white'}`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          Batch {batch.config.noBatch}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-blue-700 bg-blue-100 rounded">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Batch Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {batch.config.namaPB || 'Pusat Bertauliah belum ditetapkan'} ·{' '}
                        {batch.config.namaProgramNOSS ||
                          'Program NOSS belum ditetapkan'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                        {stats.totalStudents} pelatih · {batch.config.cus.length}{' '}
                        CU · {stats.terampilCount} Terampil
                      </p>

                      {canAssign && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Trainer:
                          </span>
                          {assignedTrainerIds.length === 0 ? (
                            <span className="text-xs text-amber-700 italic">
                              Belum diassign
                            </span>
                          ) : (
                            assignedTrainerIds.map((tid) => {
                              const t = trainerMap.get(tid);
                              return (
                                <span
                                  key={tid}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 rounded"
                                >
                                  <UserCheck
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                  {t ? t.full_name : 'Trainer'}
                                </span>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectBatch(batch.id)}
                          className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md whitespace-nowrap"
                        >
                          Buka Batch
                        </button>
                      )}

                      {canAssign && (
                        <button
                          type="button"
                          onClick={() =>
                            isEditingAssign
                              ? setEditingAssignBatchId(null)
                              : startEditAssignment(batch.id)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {isEditingAssign ? 'Tutup Assignment' : 'Urus Trainer'}
                        </button>
                      )}

                      {canCreate && mode === 'batches' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void onDuplicateBatch(batch.id)}
                            aria-label={`Salin struktur Batch ${batch.config.noBatch}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            Salin Struktur
                          </button>

                          {confirmDeleteId === batch.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteBatch(batch.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                              >
                                Sahkan Padam
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs text-slate-600"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(batch.id)}
                              aria-label={`Padam Batch ${batch.config.noBatch}`}
                              className="p-1.5 text-slate-400 hover:text-red-700 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline Multi-Trainer Assignment Editor */}
                  {canAssign && isEditingAssign && (
                    <div className="pt-3 border-t border-slate-200 bg-slate-50/80 -mx-4 px-4 pb-1 space-y-3">
                      <p className="text-xs font-semibold text-slate-800">
                        Pilih Trainer untuk Batch {batch.config.noBatch} (boleh pilih lebih daripada seorang atau nyahpilih semua untuk membatalkan assignment):
                      </p>
                      {trainers.length === 0 ? (
                        <p className="text-xs text-slate-500 italic">
                          Tiada akaun Trainer lagi. Cipta akaun Trainer dahulu dalam menu Pengurusan Trainer.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {trainers.map((t) => {
                            const checked = draftTrainerIds.includes(t.id);
                            return (
                              <label
                                key={t.id}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium border rounded-lg cursor-pointer ${
                                  checked
                                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                    : 'bg-white border-slate-300 text-slate-700'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleDraftTrainer(t.id)}
                                  className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                                />
                                <span>
                                  {t.full_name}
                                  {!t.is_active ? ' (Nyahaktif)' : ''}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingBatchId === batch.id}
                          onClick={() => handleSaveAssignment(batch)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          {savingBatchId === batch.id
                            ? 'Menyimpan...'
                            : 'Simpan Assignment'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAssignBatchId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
