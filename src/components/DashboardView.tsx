import {
  Activity,
  ArrowRight,
  ClipboardEdit,
  CloudUpload,
  Layers,
  Pencil,
  Printer,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  ActivitySummaryItem,
  BatchTrainerAssignment,
  EnrichedBatchRecord,
  UserProfile,
} from '../types/auth';
import type { AppState, CompetencyStatus, ProgramConfig } from '../types/rpk';
import { getBatchesForTrainer, getTrainerIdsForBatch } from '../utils/rbac';
import {
  computeClassSummary,
  computeStudentRPK,
  formatScore,
} from '../utils/rpkCalculator';
import { ProgramQuickEditor } from './ProgramQuickEditor';

interface DashboardViewProps {
  currentUser: UserProfile;
  state: AppState | null;
  batches: EnrichedBatchRecord[];
  activeBatchId: string;
  profiles: UserProfile[];
  assignments: BatchTrainerAssignment[];
  activities: ActivitySummaryItem[];
  hasLegacyLocalData: boolean;
  onSelectBatch: (batchId: string) => void;
  onOpenBatches: () => void;
  onOpenCUEntry: (cuId: string) => void;
  onOpenStudentReport: (studentId: string) => void;
  onOpenStudents: () => void;
  onOpenSettings: () => void;
  onPrintAll: () => void;
  onUpdateConfig: (nextConfig: ProgramConfig) => void;
}

const STATUS_META: Record<
  CompetencyStatus,
  { label: string; textClass: string }
> = {
  terampil: { label: 'Terampil', textClass: 'text-emerald-700 font-semibold' },
  'belum-terampil': {
    label: 'Belum Terampil',
    textClass: 'text-red-700 font-semibold',
  },
  'belum-lengkap': {
    label: 'Belum Lengkap',
    textClass: 'text-amber-700 font-medium',
  },
};

function formatRelativeTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString('ms-MY', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export function DashboardView({
  currentUser,
  state,
  batches,
  activeBatchId,
  profiles,
  assignments,
  activities,
  hasLegacyLocalData,
  onSelectBatch,
  onOpenBatches,
  onOpenCUEntry,
  onOpenStudentReport,
  onOpenStudents,
  onOpenSettings,
  onPrintAll,
  onUpdateConfig,
}: DashboardViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CompetencyStatus>('all');
  const [editingMeta, setEditingMeta] = useState(false);

  const isManagement =
    currentUser.role === 'owner' || currentUser.role === 'admin';

  const trainers = useMemo(
    () => profiles.filter((p) => p.role === 'trainer'),
    [profiles],
  );
  const totalStudentsAcrossBatches = useMemo(
    () => batches.reduce((sum, b) => sum + b.students.length, 0),
    [batches],
  );

  const summary = useMemo(
    () => (state ? computeClassSummary(state) : null),
    [state],
  );
  const computedStudents = useMemo(
    () =>
      state ? state.students.map((s) => computeStudentRPK(s, state.config)) : [],
    [state],
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return computedStudents.filter((item) => {
      if (statusFilter !== 'all' && item.overallStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.student.nama.toLowerCase().includes(q) ||
        item.student.noKP.toLowerCase().includes(q)
      );
    });
  }, [computedStudents, search, statusFilter]);

  return (
    <div className="space-y-8">
      {/* Safe Migration Prompt Banner for Owner only when localStorage data exists */}
      {currentUser.role === 'owner' && hasLegacyLocalData && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-blue-950">
            <CloudUpload
              className="w-4 h-4 text-blue-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p>
              <strong>Data tempatan (erpk_jpk_workspace_v4) dikesan</strong> pada pelayar ini. Anda boleh menyemak, memuat turun sandaran JSON, dan memindahkannya dengan selamat ke pangkalan data Supabase melalui Tetapan.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
          >
            Buka Alat Migrasi
          </button>
        </div>
      )}

      {/* Role-Specific System / Trainer Overview */}
      <section aria-label="Ringkasan peranan" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
              {isManagement
                ? 'Dashboard Pentadbiran e-RPK'
                : `Dashboard Saya — ${currentUser.full_name}`}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {isManagement
                ? 'Pantau jumlah Trainer, semua batch, jumlah pelajar, assignment Trainer, serta status aktiviti sistem.'
                : 'Ringkasan batch yang ditugaskan kepada anda, jumlah pelajar, dan aktiviti penilaian terkini.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenBatches}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <Layers className="w-4 h-4 text-slate-500" aria-hidden="true" />
            {isManagement ? 'Urus Semua Batch' : 'Lihat Batch Saya'}
          </button>
        </div>

        {/* Role KPI Cards */}
        {isManagement ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-medium text-slate-500">Jumlah Trainer</p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {trainers.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {trainers.filter((t) => t.is_active).length} aktif
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-medium text-slate-500">Jumlah Batch</p>
              <p className="mt-1.5 text-2xl font-bold text-blue-700 font-mono tabular-nums">
                {batches.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {
                  batches.filter(
                    (b) => getTrainerIdsForBatch(b.id, assignments).length > 0,
                  ).length
                }{' '}
                batch telah diassign
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-medium text-slate-500">
                Jumlah Pelajar (Semua Batch)
              </p>
              <p className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
                {totalStudentsAcrossBatches}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Merentas {batches.length} batch
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-medium text-slate-500">
                Status Aktiviti Sistem
              </p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {activities.length}
              </p>
              <p className="mt-1 text-xs text-emerald-700 font-medium">
                Rekod terkini aktif
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-medium text-slate-500">
                Batch Diassign Kepada Saya
              </p>
              <p className="mt-1.5 text-2xl font-bold text-blue-700 font-mono tabular-nums">
                {batches.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Akses terhad kepada batch ditugaskan
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-medium text-slate-500">
                Jumlah Pelajar (Batch Sendiri)
              </p>
              <p className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
                {totalStudentsAcrossBatches}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pelatih dalam seliaan anda
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <p className="text-xs font-medium text-slate-500">
                Aktiviti Penilaian Terkini
              </p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {activities.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Rekod kemaskini terbaru
              </p>
            </div>
          </div>
        )}

        {/* Role Panels: Batch List + Trainer Assignment / Activity */}
        <div
          className={`grid grid-cols-1 ${
            isManagement ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
          } gap-4`}
        >
          {/* Batch List */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-700" aria-hidden="true" />
                {isManagement ? 'Senarai Batch' : 'Senarai Batch Sendiri'}
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {batches.length}
              </span>
            </div>
            {batches.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                {isManagement
                  ? 'Belum ada batch dicipta.'
                  : 'Tiada batch diassign kepada anda lagi.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                {batches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBatch(b.id)}
                    className={`w-full py-2 px-2 text-left flex items-center justify-between gap-2 rounded hover:bg-slate-50 transition-colors ${
                      b.id === activeBatchId ? 'bg-blue-50/60' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        Batch {b.config.noBatch}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {b.config.namaProgramNOSS || 'Program belum ditetapkan'}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-600 shrink-0">
                      {b.students.length} pelatih
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Trainer & Assigned Batches (Owner/Admin only) */}
          {isManagement && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <UserCheck
                    className="w-4 h-4 text-emerald-700"
                    aria-hidden="true"
                  />
                  Trainer &amp; Batch Diassign
                </h2>
                <span className="text-xs font-mono text-slate-500">
                  {trainers.length}
                </span>
              </div>
              {trainers.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Belum ada akaun Trainer berdaftar.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                  {trainers.map((t) => {
                    const tBatches = getBatchesForTrainer(
                      t.id,
                      batches,
                      assignments,
                    );
                    return (
                      <div key={t.id} className="py-2 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {t.full_name}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              t.is_active ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {t.is_active ? 'Aktif' : 'Nyahaktif'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {tBatches.length === 0 ? (
                            <span className="text-[11px] text-slate-400 italic">
                              Tiada batch
                            </span>
                          ) : (
                            tBatches.map((tb) => (
                              <span
                                key={tb.id}
                                className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 text-slate-700 rounded"
                              >
                                Batch {tb.config.noBatch}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Recent Activity */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                {isManagement
                  ? 'Aktiviti Sistem Terkini'
                  : 'Aktiviti Penilaian Terkini'}
              </h2>
            </div>
            {activities.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Belum ada rekod aktiviti terkini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                {activities.slice(0, 6).map((act) => (
                  <div key={act.id} className="py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {act.title}
                      </p>
                      <span className="text-[10px] text-slate-400 font-mono shrink-0">
                        {formatRelativeTimestamp(act.timestamp)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {act.subtitle}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Preserved Original Active-Batch Class Performance Dashboard */}
      {!state || !summary ? (
        <section className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-3">
          <Users className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Tiada Batch Aktif Dipilih
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {currentUser.role === 'owner'
              ? 'Wujudkan batch pertama anda atau pindah data tempatan sedia ada untuk mula merekod penilaian RPK.'
              : isManagement
                ? 'Wujudkan batch pertama anda untuk mula merekod penilaian RPK.'
                : 'Anda belum ditugaskan kepada mana-mana batch. Sila hubungi Admin atau Owner untuk assignment batch.'}
          </p>
          {isManagement && (
            <button
              type="button"
              onClick={onOpenBatches}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Buka Pengurusan Batch
            </button>
          )}
        </section>
      ) : (
        <>
          {/* Page Title & Quick Context for Active Batch */}
          <section className="space-y-4 pt-4 border-t border-slate-200">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 text-balance">
                  Ringkasan Prestasi Kelas — Batch {state.config.noBatch}
                </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
              <span>{state.config.namaPB || 'Pusat Bertauliah belum ditetapkan'}</span>
              <span aria-hidden="true">·</span>
              <span>{state.config.namaProgramNOSS || 'Program NOSS belum ditetapkan'}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setEditingMeta((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2 whitespace-nowrap"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                {editingMeta ? 'Tutup Suntingan' : 'Sunting Program & CU'}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenCUEntry(state.config.cus[0]?.id ?? '')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <ClipboardEdit className="w-4 h-4" aria-hidden="true" />
              Buka Pemarkahan
            </button>
            <button
              type="button"
              onClick={onPrintAll}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              Cetak Semua ({state.students.length})
            </button>
          </div>
        </div>

        {editingMeta && (
          <ProgramQuickEditor
            config={state.config}
            idPrefix="dash"
            title="Sunting Maklumat Program & Nama CU"
            showDominan
            onUpdateConfig={onUpdateConfig}
            onClose={() => setEditingMeta(false)}
          />
        )}
      </section>

      {/* 4-Column Flat KPI Strip */}
      <section
        aria-label="Statistik utama kelas"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Jumlah Pelatih</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {summary.totalStudents}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {state.config.cus.length} Unit Kompetensi (CU)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Status Terampil</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {summary.terampilCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.totalStudents > 0
              ? `${Math.round((summary.terampilCount / summary.totalStudents) * 100)}% daripada kelas`
              : '0%'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Perlu Tindakan</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {summary.belumTerampilCount + summary.belumLengkapCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.belumTerampilCount} Belum Terampil · {summary.belumLengkapCount} Belum Lengkap
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs font-medium text-slate-500">Purata Keseluruhan Kelas</p>
          <p className="mt-1.5 text-2xl font-bold text-blue-700 font-mono tabular-nums">
            {formatScore(summary.classAverageOverall, 2)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Ambang lulus: {state.config.passThreshold}%
          </p>
        </div>
      </section>

      {/* CU Progress Strip — Click any CU to jump straight to batch mark entry */}
      <section aria-label="Kemajuan mengikut Unit Kompetensi">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Kemajuan Kemasukan Markah Ikut CU
          </h2>
          <span className="text-xs text-slate-500">
            Klik mana-mana CU untuk kemas kini markah semua pelatih serentak
          </span>
        </div>
        {summary.cuCompletionRates.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Belum ada Unit Kompetensi (CU) ditetapkan untuk Batch {state.config.noBatch}. Tambah senarai CU dahulu dalam Tetapan untuk mula merekod markah.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Tambah CU di Tetapan
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {summary.cuCompletionRates.map((cuStat, idx) => {
              const cuMeta = state.config.cus[idx];
              const pct =
                summary.totalStudents > 0
                  ? Math.round((cuStat.completedCount / summary.totalStudents) * 100)
                  : 0;
              return (
                <button
                  key={cuStat.cuId}
                  type="button"
                  onClick={() => onOpenCUEntry(cuStat.cuId)}
                  className="group text-left bg-white border border-slate-200 hover:border-blue-400 rounded-lg p-3.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-700 font-mono">
                      CU{idx + 1}
                      {cuMeta?.cuDominan ? ' · Dominan' : ''}
                    </span>
                    <ArrowRight
                      className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                  <p
                    className="mt-1 text-xs font-medium text-slate-800 line-clamp-1"
                    title={cuMeta?.namaCU || cuStat.kodCU}
                  >
                    {cuMeta?.namaCU || cuStat.kodCU}
                  </p>
                  <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct === 100 ? 'bg-emerald-600' : 'bg-blue-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                    <span>
                      {cuStat.completedCount}/{summary.totalStudents} lengkap
                    </span>
                    <span>{formatScore(cuStat.averageOverall, 1)}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Matrix Table: All Students x All CUs */}
      <section aria-label="Matriks markah semua pelatih" className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Matriks Markah Individu ({filteredStudents.length} Pelatih)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik butang RPK pada mana-mana baris untuk melihat dan mencetak helaian portfolio pelatih.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau No. KP..."
                aria-label="Cari pelatih mengikut nama atau No. KP"
                className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 w-56"
              />
            </div>
            <div
              role="group"
              aria-label="Tapis status keterampilan"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'terampil', label: 'Terampil' },
                  { id: 'belum-terampil', label: 'Belum Terampil' },
                  { id: 'belum-lengkap', label: 'Belum Lengkap' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 w-10 text-center">Bil</th>
                <th className="py-2.5 px-3 min-w-[230px]">Nama Pelatih &amp; No. KP</th>
                {state.config.cus.map((cu, idx) => (
                  <th key={cu.id} className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenCUEntry(cu.id)}
                      className="hover:text-blue-700 underline decoration-slate-300 underline-offset-2"
                      title={`Isi markah ${cu.kodCU}`}
                    >
                      CU{idx + 1} (%)
                    </button>
                  </th>
                ))}
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Purata</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Laporan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={state.config.cus.length + 5}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    {state.students.length === 0 ? (
                      <div className="space-y-3">
                        <p>
                          Belum ada pelatih dalam Batch {state.config.noBatch}. Tambah senarai pelatih terlebih dahulu untuk mula mengisi markah.
                        </p>
                        <button
                          type="button"
                          onClick={onOpenStudents}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                        >
                          Tambah Pelatih ke Batch {state.config.noBatch}
                        </button>
                      </div>
                    ) : (
                      'Tiada pelatih sepadan dengan carian atau tapisan semasa.'
                    )}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((item, index) => {
                  const statusInfo = STATUS_META[item.overallStatus];
                  return (
                    <tr
                      key={item.student.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-3 text-center text-xs text-slate-500 font-mono tabular-nums">
                        {index + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 leading-snug">
                          {item.student.nama}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {item.student.noKP}
                        </div>
                      </td>
                      {item.rows.map((row) => (
                        <td
                          key={row.cuId}
                          className={`py-2.5 px-3 text-right font-mono tabular-nums text-xs ${
                            !row.hasAnyMark
                              ? 'text-slate-400'
                              : row.status === 'belum-terampil'
                                ? 'text-red-700 font-semibold'
                                : row.status === 'belum-lengkap'
                                  ? 'text-amber-700'
                                  : 'text-slate-800'
                          }`}
                        >
                          {row.hasAnyMark ? formatScore(row.peratusKeseluruhan, 2) : '-'}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900">
                        {item.averageOverall > 0
                          ? `${formatScore(item.averageOverall, 2)}%`
                          : '-'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-xs">
                        <span className={statusInfo.textClass}>{statusInfo.label}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenStudentReport(item.student.id)}
                          aria-label={`Buka laporan RPK ${item.student.nama}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded-md transition-colors"
                        >
                          Buka RPK
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}
    </div>
  );
}
