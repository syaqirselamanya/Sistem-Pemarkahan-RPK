import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Download,
  HardDrive,
  RefreshCw,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { executeLocalToCloudMigration } from '../services/cloudApi';
import type {
  EnrichedBatchRecord,
  MigrationResult,
  UserProfile,
} from '../types/auth';
import { downloadWorkspaceJSONBackup } from '../utils/excelExport';
import {
  LEGACY_WORKSPACE_STORAGE_KEY,
  buildMigrationPlan,
  readLegacyLocalWorkspace,
} from '../utils/migration';

interface LocalMigrationPanelProps {
  currentUser: UserProfile;
  cloudBatches: EnrichedBatchRecord[];
  trainers: UserProfile[];
  onMigrationComplete: () => Promise<void>;
}

export function LocalMigrationPanel({
  currentUser,
  cloudBatches,
  trainers,
  onMigrationComplete,
}: LocalMigrationPanelProps) {
  const [refreshTick, setRefreshTick] = useState(0);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [overwriteConfirmed, setOverwriteConfirmed] = useState(false);
  const [assignTrainerIds, setAssignTrainerIds] = useState<string[]>([]);
  const [migrating, setMigrating] = useState(false);
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [result, setResult] = useState<MigrationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { workspace: localWorkspace, inspection } = useMemo(
    () => readLegacyLocalWorkspace(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshTick],
  );

  const plan = useMemo(() => {
    if (!localWorkspace) return null;
    return buildMigrationPlan(localWorkspace, cloudBatches);
  }, [localWorkspace, cloudBatches]);

  const hasCloudConflicts =
    Boolean(plan) &&
    (plan!.existingBatches.length > 0 || plan!.existingStudents.length > 0);

  const handleBackup = () => {
    if (!localWorkspace) return;
    downloadWorkspaceJSONBackup(localWorkspace);
    setBackupDownloaded(true);
  };

  const toggleTrainer = (trainerId: string) => {
    setAssignTrainerIds((prev) =>
      prev.includes(trainerId)
        ? prev.filter((id) => id !== trainerId)
        : [...prev, trainerId],
    );
  };

  const handleMigrate = async () => {
    if (!plan) return;
    setErrorMsg(null);
    setResult(null);

    if (overwriteExisting && !overwriteConfirmed) {
      setErrorMsg(
        'Sila tandakan pengesahan sebelum menimpa rekod sedia ada di pangkalan data awan.',
      );
      return;
    }

    setMigrating(true);
    try {
      const res = await executeLocalToCloudMigration(plan, {
        overwriteExisting: overwriteExisting && overwriteConfirmed,
        createdBy: currentUser.id,
        assignTrainerIds,
      });
      setResult(res);
      await onMigrationComplete();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Ralat berlaku semasa proses migrasi data ke Supabase.',
      );
    } finally {
      setMigrating(false);
    }
  };

  return (
    <section
      aria-label="Migrasi data tempatan ke Supabase"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Migrasi Data Tempatan (<code className="font-mono text-sm">{LEGACY_WORKSPACE_STORAGE_KEY}</code>) ke Supabase
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Pindahkan data batch, CU, pelajar, dan markah sedia ada daripada pelayar ini ke pangkalan data awan dengan selamat. Data <code className="font-mono">localStorage</code> asal <strong>tidak akan dipadam</strong> secara automatik dan kekal boleh disemak selepas migrasi.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRefreshTick((t) => t + 1)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Imbas Semula
        </button>
      </div>

      {!inspection.found || !localWorkspace || !plan ? (
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
          {inspection.rawError ? (
            <span className="text-red-700">{inspection.rawError}</span>
          ) : (
            <span>
              Tiada data tempatan di bawah kunci{' '}
              <code className="font-mono">{LEGACY_WORKSPACE_STORAGE_KEY}</code>{' '}
              ditemui pada pelayar ini.
            </span>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-medium text-slate-500">
                Batch Tempatan
              </p>
              <p className="text-lg font-bold font-mono text-slate-900">
                {inspection.batchCount}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-medium text-slate-500">
                Pelajar Tempatan
              </p>
              <p className="text-lg font-bold font-mono text-slate-900">
                {inspection.studentCount}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
              <p className="text-[11px] font-medium text-emerald-800">
                Rekod Baharu (Sedia Import)
              </p>
              <p className="text-sm font-bold font-mono text-emerald-900 mt-0.5">
                {plan.newBatches.length} batch · {plan.newStudents.length} pelajar
              </p>
            </div>
            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
              <p className="text-[11px] font-medium text-amber-800">
                Sudah Wujud di Awan
              </p>
              <p className="text-sm font-bold font-mono text-amber-900 mt-0.5">
                {plan.existingBatches.length} batch ·{' '}
                {plan.existingStudents.length} pelajar
              </p>
            </div>
          </div>

          {/* Local Batch Preview Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left font-semibold text-slate-600">
                  <th className="py-2 px-3">Batch Tempatan</th>
                  <th className="py-2 px-3">Program NOSS</th>
                  <th className="py-2 px-3 text-right">CU</th>
                  <th className="py-2 px-3 text-right">Pelajar</th>
                  <th className="py-2 px-3">Status Padanan Awan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inspection.batches.map((b) => {
                  const existsInCloud = plan.existingBatches.some(
                    (eb) => eb.localBatch.id === b.id,
                  );
                  return (
                    <tr key={b.id}>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-900">
                        Batch {b.noBatch}
                      </td>
                      <td className="py-2 px-3 text-slate-700">
                        {b.namaProgramNOSS || (
                          <span className="italic text-slate-400">
                            Belum ditetapkan
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {b.cuCount}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {b.studentCount}
                      </td>
                      <td className="py-2 px-3">
                        {existsInCloud ? (
                          <span className="text-amber-700 font-semibold">
                            Sudah wujud (dilangkau secara lalai)
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">
                            Batch baharu
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Optional Trainer Assignment for newly migrated batches */}
          {trainers.length > 0 && plan.newBatches.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Pilihan: Tugaskan Trainer kepada batch baharu yang dimigrasi
              </p>
              <div className="flex flex-wrap gap-2">
                {trainers
                  .filter((t) => t.is_active)
                  .map((t) => {
                    const selected = assignTrainerIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border rounded-md cursor-pointer ${
                          selected
                            ? 'bg-blue-50 border-blue-400 text-blue-900 font-semibold'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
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

          {/* Conflict Protection / Explicit Overwrite Confirmation */}
          {hasCloudConflicts && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 space-y-2.5 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  Dikesan rekod yang sudah wujud di Supabase. Secara lalai, rekod cloud sedia ada <strong>dilangkau</strong> (tiada pertindihan dan tiada data cloud ditimpa).
                </p>
              </div>
              <label className="flex items-center gap-2 cursor-pointer font-medium">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => {
                    setOverwriteExisting(e.target.checked);
                    if (!e.target.checked) setOverwriteConfirmed(false);
                  }}
                  className="rounded border-amber-400 text-amber-700"
                />
                <span>
                  Saya mahu mengemas kini / menimpa rekod cloud yang sepadan dengan data tempatan
                </span>
              </label>
              {overwriteExisting && (
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-red-800 pl-5">
                  <input
                    type="checkbox"
                    checked={overwriteConfirmed}
                    onChange={(e) => setOverwriteConfirmed(e.target.checked)}
                    className="rounded border-red-400 text-red-700"
                  />
                  <span>
                    Saya mengesahkan bahawa saya telah membuat sandaran dan bersetuju menimpa rekod cloud yang sepadan.
                  </span>
                </label>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleBackup}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              1. Muat Turun Sandaran JSON Sebelum Migrasi
            </button>

            <button
              type="button"
              disabled={
                migrating ||
                (overwriteExisting && !overwriteConfirmed) ||
                (!overwriteExisting &&
                  plan.newBatches.length === 0 &&
                  plan.newStudents.length === 0)
              }
              onClick={handleMigrate}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg"
            >
              <CloudUpload className="w-4 h-4" aria-hidden="true" />
              {migrating
                ? 'Memindahkan Data ke Supabase...'
                : '2. Mulakan Migrasi ke Supabase'}
            </button>

            {backupDownloaded && (
              <span className="text-xs text-emerald-700 font-medium">
                Sandaran JSON telah dimuat turun.
              </span>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900"
            >
              {errorMsg}
            </div>
          )}

          {result && (
            <div
              role="status"
              className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs text-emerald-950"
            >
              <div className="flex items-center gap-2 font-bold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>Migrasi Selesai — Data Tempatan Asal Dikekalkan</span>
              </div>
              <p className="font-mono tabular-nums">
                Batch: {result.batchesCreated} dicipta · {result.batchesUpdated}{' '}
                dikemas kini · {result.batchesSkipped} dilangkau
              </p>
              <p className="font-mono tabular-nums">
                Pelajar: {result.studentsCreated} dipindahkan ·{' '}
                {result.studentsUpdated} dikemas kini · {result.studentsSkipped}{' '}
                dilangkau
              </p>
              {result.errors.length > 0 && (
                <ul className="mt-2 list-disc list-inside text-red-800">
                  {result.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
