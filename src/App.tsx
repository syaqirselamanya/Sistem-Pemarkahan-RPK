import {
  AlertCircle,
  FileSpreadsheet,
  Layers,
  Loader2,
  Menu,
  PanelLeftOpen,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BatchCUEntryView } from './components/BatchCUEntryView';
import { BatchManagerModal } from './components/BatchManagerModal';
import { BatchesAndAssignmentView } from './components/BatchesAndAssignmentView';
import { CUManagementView } from './components/CUManagementView';
import { DashboardView } from './components/DashboardView';
import { LoginView } from './components/LoginView';
import { OfficialRPKSheet } from './components/OfficialRPKSheet';
import { ReportPreviewView } from './components/ReportPreviewView';
import { SettingsExportView } from './components/SettingsExportView';
import { Sidebar } from './components/Sidebar';
import { StudentsView } from './components/StudentsView';
import { SupabaseSetupView } from './components/SupabaseSetupView';
import { UserManagementView } from './components/UserManagementView';
import { useAuth } from './context/AuthContext';
import { createSeedState } from './data/seedData';
import {
  bulkInsertCloudStudents,
  createCloudBatch,
  deleteCloudBatch,
  deleteCloudStudent,
  fetchCloudWorkspace,
  replaceCloudBatchStudents,
  syncBatchTrainerAssignments,
  updateCloudBatchConfig,
  upsertCloudStudent,
} from './services/cloudApi';
import type {
  ActivitySummaryItem,
  BatchTrainerAssignment,
  EnrichedBatchRecord,
  NavigationTab,
  UserProfile,
} from './types/auth';
import type {
  AppState,
  CUConfig,
  CUMarks,
  CoreAbilitiesMarks,
  LatihanIndustriMarks,
  ProgramConfig,
  Student,
  WorkspaceState,
} from './types/rpk';
import {
  createBatchRecord,
  normalizeAppState,
  suggestNextBatchNumber,
} from './utils/batchManager';
import { downloadRPKExcel } from './utils/excelExport';
import { readLegacyLocalWorkspace } from './utils/migration';
import {
  canCreateOrDeleteBatch,
  filterBatchesForUser,
  getTrainerIdsForBatch,
  resolveAllowedTab,
} from './utils/rbac';
import {
  addTugasanToCU,
  computeClassSummary,
  createEmptyCUMarks,
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
  removeTugasanFromCU,
} from './utils/rpkCalculator';

const TAB_LABELS: Record<NavigationTab, string> = {
  dashboard: 'Dashboard',
  batches: 'Pengurusan Batch',
  trainers: 'Pengurusan Trainer',
  admins: 'Pengurusan Admin',
  users: 'Pengurusan Pengguna',
  assignments: 'Assignment Trainer',
  students: 'Senarai Pelatih',
  'cu-management': 'Unit Kompetensi (CU)',
  'cu-entry': 'Pemarkahan',
  reports: 'Laporan RPK',
  settings: 'Tetapan & Eksport',
};

function AuthenticatedAppShell({ currentUser }: { currentUser: UserProfile }) {
  const { signOut } = useAuth();

  const [batches, setBatches] = useState<EnrichedBatchRecord[]>([]);
  const [assignments, setAssignments] = useState<BatchTrainerAssignment[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activities, setActivities] = useState<ActivitySummaryItem[]>([]);
  const [activeBatchId, setActiveBatchId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');

  const [loadingCloud, setLoadingCloud] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [selectedCUId, setSelectedCUId] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [printScope, setPrintScope] = useState<'single' | 'all'>('single');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Keep latest user & batches in refs so synchronous mutations and saves never read stale closures
  const currentUserRef = useRef<UserProfile>(currentUser);
  currentUserRef.current = currentUser;
  const batchesRef = useRef<EnrichedBatchRecord[]>(batches);
  batchesRef.current = batches;

  // Debounce timers & pending payloads so rapid typing syncs cleanly and flushes on tab leave
  const configTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const pendingConfigSavesRef = useRef<Map<string, ProgramConfig>>(new Map());
  const studentTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const pendingStudentSavesRef = useRef<
    Map<string, { batchId: string; student: Student }>
  >(new Map());

  const flushPendingSaves = useCallback(async () => {
    const configEntries = Array.from(pendingConfigSavesRef.current.entries());
    pendingConfigSavesRef.current.clear();
    configTimersRef.current.forEach((t) => clearTimeout(t));
    configTimersRef.current.clear();

    const studentEntries = Array.from(pendingStudentSavesRef.current.entries());
    pendingStudentSavesRef.current.clear();
    studentTimersRef.current.forEach((t) => clearTimeout(t));
    studentTimersRef.current.clear();

    if (configEntries.length === 0 && studentEntries.length === 0) return;

    await Promise.all([
      ...configEntries.map(([batchId, nextConfig]) =>
        updateCloudBatchConfig(batchId, nextConfig).catch((err) => {
          setSyncError(
            `Gagal menyimpan konfigurasi batch: ${err instanceof Error ? err.message : 'Ralat rangkaian'}`,
          );
        }),
      ),
      ...studentEntries.map(([, { batchId, student }]) =>
        upsertCloudStudent(batchId, student).catch((err) => {
          setSyncError(
            `Gagal menyimpan rekod pelatih ${student.nama}: ${err instanceof Error ? err.message : 'Ralat rangkaian'}`,
          );
        }),
      ),
    ]);
  }, []);

  const hasLegacyLocalData = useMemo(
    () => readLegacyLocalWorkspace().inspection.found,
    [],
  );

  const loadWorkspace = useCallback(async () => {
    setSyncError(null);
    try {
      await flushPendingSaves();
      const user = currentUserRef.current;
      const snapshot = await fetchCloudWorkspace(user);
      const visible = filterBatchesForUser(
        user,
        snapshot.batches,
        snapshot.assignments,
      );
      batchesRef.current = visible;
      setBatches(visible);
      setAssignments(snapshot.assignments);
      setProfiles(snapshot.profiles);
      setActivities(snapshot.activities);
      setActiveBatchId((prev) => {
        if (prev && visible.some((b) => b.id === prev)) return prev;
        return visible[0]?.id ?? '';
      });
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Gagal memuatkan data daripada Supabase.',
      );
    } finally {
      setLoadingCloud(false);
    }
  }, [currentUser.id, currentUser.role, flushPendingSaves]);

  useEffect(() => {
    setLoadingCloud(true);
    void loadWorkspace();
  }, [loadWorkspace]);

  // Flush pending edits immediately when user switches browser tabs, hides page, or unmounts
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingSaves();
      }
    };
    const handlePageHide = () => {
      void flushPendingSaves();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      void flushPendingSaves();
    };
  }, [flushPendingSaves]);

  // Enforce role-based tab guard whenever user role changes
  const safeTab = resolveAllowedTab(currentUser.role, activeTab);
  useEffect(() => {
    if (safeTab !== activeTab) {
      setActiveTab(safeTab);
    }
  }, [safeTab, activeTab]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.id === activeBatchId) ?? batches[0] ?? null,
    [batches, activeBatchId],
  );

  const state: AppState | null = activeBatch
    ? { config: activeBatch.config, students: activeBatch.students }
    : null;

  const workspaceViewModel: WorkspaceState = useMemo(
    () => ({
      activeBatchId: activeBatch?.id ?? '',
      batches,
    }),
    [activeBatch?.id, batches],
  );

  const trainers = useMemo(
    () => profiles.filter((p) => p.role === 'trainer'),
    [profiles],
  );

  const summary = useMemo(
    () => (state ? computeClassSummary(state) : null),
    [state],
  );

  // Keep selected CU valid when switching batches or adding/removing CUs
  useEffect(() => {
    if (!state) {
      if (selectedCUId !== '') setSelectedCUId('');
      return;
    }
    const isSpecial =
      selectedCUId === 'core-abilities' || selectedCUId === 'latihan-industri';
    if (isSpecial) return;
    if (state.config.cus.length === 0) {
      if (selectedCUId !== '') setSelectedCUId('');
      return;
    }
    if (!state.config.cus.some((c) => c.id === selectedCUId)) {
      setSelectedCUId(state.config.cus[0].id);
    }
  }, [state, selectedCUId]);

  // Keep selected student valid when switching batches or updating roster
  useEffect(() => {
    if (!state || state.students.length === 0) {
      if (selectedStudentId !== '') setSelectedStudentId('');
      return;
    }
    if (!state.students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(state.students[0].id);
    }
  }, [state, selectedStudentId]);

  const scheduleConfigPersist = useCallback(
    (batchId: string, nextConfig: ProgramConfig) => {
      pendingConfigSavesRef.current.set(batchId, nextConfig);
      const existing = configTimersRef.current.get(batchId);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        configTimersRef.current.delete(batchId);
        const latestConfig = pendingConfigSavesRef.current.get(batchId);
        pendingConfigSavesRef.current.delete(batchId);
        if (!latestConfig) return;
        void updateCloudBatchConfig(batchId, latestConfig).catch((err) => {
          setSyncError(
            `Gagal menyimpan konfigurasi batch: ${err instanceof Error ? err.message : 'Ralat rangkaian'}`,
          );
        });
      }, 350);
      configTimersRef.current.set(batchId, timer);
    },
    [],
  );

  const scheduleStudentPersist = useCallback(
    (batchId: string, student: Student) => {
      const key = `${batchId}::${student.id}`;
      pendingStudentSavesRef.current.set(key, { batchId, student });
      const existing = studentTimersRef.current.get(key);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        studentTimersRef.current.delete(key);
        const entry = pendingStudentSavesRef.current.get(key);
        pendingStudentSavesRef.current.delete(key);
        if (!entry) return;
        void upsertCloudStudent(entry.batchId, entry.student).catch((err) => {
          setSyncError(
            `Gagal menyimpan rekod pelatih ${entry.student.nama}: ${err instanceof Error ? err.message : 'Ralat rangkaian'}`,
          );
        });
      }, 350);
      studentTimersRef.current.set(key, timer);
    },
    [],
  );

  const mutateActiveBatch = useCallback(
    (updater: (prev: EnrichedBatchRecord) => EnrichedBatchRecord) => {
      const currentBatches = batchesRef.current;
      const targetBatch =
        currentBatches.find((b) => b.id === activeBatchId) ??
        currentBatches[0] ??
        null;
      if (!targetBatch) return;
      const nextBatches = currentBatches.map((b) =>
        b.id === targetBatch.id ? updater(b) : b,
      );
      batchesRef.current = nextBatches;
      setBatches(nextBatches);
    },
    [activeBatchId],
  );

  const updateStudentInActiveBatch = useCallback(
    (
      studentId: string,
      updater: (student: Student) => Student,
      immediate = false,
    ) => {
      const currentBatches = batchesRef.current;
      const targetBatch =
        currentBatches.find((b) => b.id === activeBatchId) ??
        currentBatches[0] ??
        null;
      if (!targetBatch) return;

      const existing = targetBatch.students.find((s) => s.id === studentId);
      if (!existing) return;

      const nextStudent = updater(existing);
      const nextBatches = currentBatches.map((b) =>
        b.id === targetBatch.id
          ? {
              ...b,
              updatedAt: new Date().toISOString(),
              students: b.students.map((s) =>
                s.id === studentId ? nextStudent : s,
              ),
            }
          : b,
      );

      batchesRef.current = nextBatches;
      setBatches(nextBatches);

      if (immediate) {
        const key = `${targetBatch.id}::${nextStudent.id}`;
        const existingTimer = studentTimersRef.current.get(key);
        if (existingTimer) {
          clearTimeout(existingTimer);
          studentTimersRef.current.delete(key);
        }
        pendingStudentSavesRef.current.delete(key);
        void upsertCloudStudent(targetBatch.id, nextStudent).catch((err) => {
          setSyncError(
            `Gagal menyimpan rekod pelatih ${nextStudent.nama}: ${err instanceof Error ? err.message : 'Ralat rangkaian'}`,
          );
        });
      } else {
        scheduleStudentPersist(targetBatch.id, nextStudent);
      }
    },
    [activeBatchId, scheduleStudentPersist],
  );

  const handleSelectBatch = (batchId: string) => {
    if (!batches.some((b) => b.id === batchId)) return;
    setActiveBatchId(batchId);
  };

  const handleSelectTab = (tab: NavigationTab) => {
    setActiveTab(resolveAllowedTab(currentUser.role, tab));
  };

  const handleCreateBatch = async (payload: {
    noBatch: string;
    namaPB: string;
    namaProgramNOSS: string;
    copyCUs: boolean;
    trainerIds: string[];
  }) => {
    if (!canCreateOrDeleteBatch(currentUser.role)) return;
    const templateConfig = activeBatch?.config ?? createSeedState().config;
    const newBatch = createBatchRecord({
      noBatch: payload.noBatch,
      namaPB: payload.namaPB,
      namaProgramNOSS: payload.namaProgramNOSS,
      templateConfig,
      copyCUs: payload.copyCUs,
      initialStudents: [],
    });

    await createCloudBatch(newBatch, currentUser.id, payload.trainerIds);
    await loadWorkspace();
    setActiveBatchId(newBatch.id);
    setSelectedCUId(newBatch.config.cus[0]?.id ?? '');
    setSelectedStudentId('');
  };

  const handleDuplicateBatch = async (sourceBatchId: string) => {
    if (!canCreateOrDeleteBatch(currentUser.role)) return;
    const source = batches.find((b) => b.id === sourceBatchId);
    if (!source) return;

    const nextNo = suggestNextBatchNumber(batches);
    const cloned = createBatchRecord({
      noBatch: nextNo,
      namaPB: source.config.namaPB,
      namaProgramNOSS: source.config.namaProgramNOSS,
      templateConfig: source.config,
      copyCUs: true,
      initialStudents: [],
    });

    await createCloudBatch(cloned, currentUser.id, source.trainerIds);
    await loadWorkspace();
    setActiveBatchId(cloned.id);
  };

  const handleDeleteBatch = async (batchId: string) => {
    if (!canCreateOrDeleteBatch(currentUser.role)) return;
    await deleteCloudBatch(batchId);
    await loadWorkspace();
  };

  const handleUpdateBatchTrainers = async (
    batchId: string,
    nextTrainerIds: string[],
  ) => {
    const currentTrainerIds = getTrainerIdsForBatch(batchId, assignments);
    await syncBatchTrainerAssignments(
      batchId,
      currentTrainerIds,
      nextTrainerIds,
      currentUser.id,
    );
    await loadWorkspace();
  };

  const handleUpdateConfig = (nextConfig: ProgramConfig) => {
    if (!activeBatch) return;
    mutateActiveBatch((b) => ({
      ...b,
      namaBatch: `Batch ${nextConfig.noBatch}`,
      config: nextConfig,
      updatedAt: new Date().toISOString(),
    }));
    scheduleConfigPersist(activeBatch.id, nextConfig);
  };

  const handleUpdateCU = (cuId: string, patch: Partial<CUConfig>) => {
    if (!activeBatch) return;
    const nextConfig: ProgramConfig = {
      ...activeBatch.config,
      cus: activeBatch.config.cus.map((cu) =>
        cu.id === cuId ? { ...cu, ...patch } : cu,
      ),
    };
    handleUpdateConfig(nextConfig);
  };

  const handleUpdateStudentCU = (
    studentId: string,
    cuId: string,
    nextMarks: CUMarks,
  ) => {
    updateStudentInActiveBatch(studentId, (student) => ({
      ...student,
      cuMarks: { ...student.cuMarks, [cuId]: nextMarks },
    }));
  };

  const handleUpdateStudentCA = (
    studentId: string,
    nextCA: CoreAbilitiesMarks,
  ) => {
    updateStudentInActiveBatch(studentId, (student) => ({
      ...student,
      coreAbilities: nextCA,
    }));
  };

  const handleUpdateStudentLI = (
    studentId: string,
    nextLI: LatihanIndustriMarks,
  ) => {
    updateStudentInActiveBatch(studentId, (student) => ({
      ...student,
      latihanIndustri: nextLI,
    }));
  };

  const handleAddTugasan = (cuId: string) => {
    if (!activeBatch) return;
    const nextState = addTugasanToCU(
      { config: activeBatch.config, students: activeBatch.students },
      cuId,
    );
    mutateActiveBatch((b) => ({
      ...b,
      config: nextState.config,
      students: nextState.students,
    }));
    scheduleConfigPersist(activeBatch.id, nextState.config);
    void bulkInsertCloudStudents(activeBatch.id, nextState.students).catch(
      (err) => {
        setSyncError(
          `Gagal menyegerak tugasan pelajar: ${err instanceof Error ? err.message : 'Ralat'}`,
        );
      },
    );
  };

  const handleRemoveTugasan = (cuId: string, tugasanIndex: number) => {
    if (!activeBatch) return;
    const nextState = removeTugasanFromCU(
      { config: activeBatch.config, students: activeBatch.students },
      cuId,
      tugasanIndex,
    );
    mutateActiveBatch((b) => ({
      ...b,
      config: nextState.config,
      students: nextState.students,
    }));
    scheduleConfigPersist(activeBatch.id, nextState.config);
    void bulkInsertCloudStudents(activeBatch.id, nextState.students).catch(
      (err) => {
        setSyncError(
          `Gagal menyegerak pemadaman tugasan: ${err instanceof Error ? err.message : 'Ralat'}`,
        );
      },
    );
  };

  const handleAddStudent = (nama: string, noKP: string) => {
    if (!activeBatch) return;
    const cuMarks: Record<string, CUMarks> = {};
    activeBatch.config.cus.forEach((cu) => {
      cuMarks[cu.id] = createEmptyCUMarks(cu.tugasanCount);
    });
    const nextStudent: Student = {
      id: `pelatih-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nama,
      noKP,
      cuMarks,
      coreAbilities: createEmptyCoreAbilities(),
      latihanIndustri: createEmptyLatihanIndustri(),
    };
    mutateActiveBatch((b) => ({
      ...b,
      students: [...b.students, nextStudent],
    }));
    void upsertCloudStudent(activeBatch.id, nextStudent).catch((err) => {
      setSyncError(
        `Gagal menambah pelatih ke Supabase: ${err instanceof Error ? err.message : 'Ralat'}`,
      );
    });
  };

  const handleBulkAddStudents = (
    entries: Array<{ nama: string; noKP: string }>,
  ) => {
    if (!activeBatch) return;
    const added: Student[] = entries.map((entry, idx) => {
      const cuMarks: Record<string, CUMarks> = {};
      activeBatch.config.cus.forEach((cu) => {
        cuMarks[cu.id] = createEmptyCUMarks(cu.tugasanCount);
      });
      return {
        id: `pelatih-bulk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        nama: entry.nama,
        noKP: entry.noKP,
        cuMarks,
        coreAbilities: createEmptyCoreAbilities(),
        latihanIndustri: createEmptyLatihanIndustri(),
      };
    });
    mutateActiveBatch((b) => ({
      ...b,
      students: [...b.students, ...added],
    }));
    void bulkInsertCloudStudents(activeBatch.id, added).catch((err) => {
      setSyncError(
        `Gagal mengimport senarai pelatih pukal: ${err instanceof Error ? err.message : 'Ralat'}`,
      );
    });
  };

  const handleEditStudent = (studentId: string, nama: string, noKP: string) => {
    updateStudentInActiveBatch(
      studentId,
      (student) => ({ ...student, nama, noKP }),
      true,
    );
  };

  const handleDeleteStudent = (studentId: string) => {
    if (!activeBatch) return;
    mutateActiveBatch((b) => ({
      ...b,
      students: b.students.filter((s) => s.id !== studentId),
    }));
    void deleteCloudStudent(studentId).catch((err) => {
      setSyncError(
        `Gagal memadam pelatih: ${err instanceof Error ? err.message : 'Ralat'}`,
      );
    });
  };

  const handleReplaceActiveBatch = (next: AppState) => {
    if (!activeBatch) return;
    const normalized = normalizeAppState(next);
    mutateActiveBatch((b) => ({
      ...b,
      config: normalized.config,
      students: normalized.students,
    }));
    void updateCloudBatchConfig(activeBatch.id, normalized.config)
      .then(() => replaceCloudBatchStudents(activeBatch.id, normalized.students))
      .catch((err) => {
        setSyncError(
          `Gagal menyimpan import batch ke Supabase: ${err instanceof Error ? err.message : 'Ralat'}`,
        );
      });
  };

  const handleReplaceWorkspaceFromJSON = (nextWs: WorkspaceState) => {
    // Non-destructively create/upsert imported JSON batches into cloud
    if (!canCreateOrDeleteBatch(currentUser.role)) return;
    void (async () => {
      try {
        for (const b of nextWs.batches) {
          const exists = batches.some((cb) => cb.id === b.id);
          if (!exists) {
            await createCloudBatch(b, currentUser.id, []);
          } else {
            await updateCloudBatchConfig(b.id, b.config);
          }
          if (b.students.length > 0) {
            await bulkInsertCloudStudents(b.id, b.students);
          }
        }
        await loadWorkspace();
      } catch (err) {
        setSyncError(
          `Gagal memulihkan sandaran JSON ke Supabase: ${err instanceof Error ? err.message : 'Ralat'}`,
        );
      }
    })();
  };

  const handleOpenCUEntry = (cuId: string) => {
    setSelectedCUId(cuId);
    handleSelectTab('cu-entry');
  };

  const handleOpenStudentReport = (studentId: string) => {
    setSelectedStudentId(studentId);
    setPrintScope('single');
    handleSelectTab('reports');
  };

  const activePrintStudents =
    state && printScope === 'all'
      ? state.students
      : state
        ? state.students.filter((s) => s.id === selectedStudentId)
        : [];

  const renderEmptyBatchNotice = (contextLabel: string) => (
    <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3 max-w-2xl mx-auto">
      <Layers className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
      <h2 className="text-base font-bold text-slate-900">
        Tiada Batch Aktif untuk {contextLabel}
      </h2>
      <p className="text-sm text-slate-600">
        {currentUser.role === 'trainer'
          ? 'Anda belum mempunyai batch yang diassign. Sila hubungi Admin atau Owner untuk menugaskan batch kepada akaun anda.'
          : currentUser.role === 'owner'
            ? 'Sila wujudkan batch baharu atau pindahkan data tempatan sedia ada dalam Tetapan dahulu.'
            : 'Sila wujudkan batch baharu terlebih dahulu untuk mula merekod penilaian.'}
      </p>
      {canCreateOrDeleteBatch(currentUser.role) && (
        <button
          type="button"
          onClick={() => handleSelectTab('batches')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
        >
          Buka Pengurusan Batch
        </button>
      )}
    </div>
  );

  return (
    <>
      <div className="min-h-screen flex bg-slate-50 text-slate-900 no-print">
        <Sidebar
          currentUser={currentUser}
          activeTab={safeTab}
          onSelectTab={handleSelectTab}
          config={state?.config ?? null}
          batches={batches}
          activeBatchId={activeBatch?.id ?? ''}
          onSelectBatch={handleSelectBatch}
          onOpenBatchManager={() => setBatchModalOpen(true)}
          onSignOut={() => void signOut()}
          studentCount={state?.students.length ?? 0}
          terampilCount={summary?.terampilCount ?? 0}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          desktopCollapsed={sidebarCollapsed}
          onToggleDesktopCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <Menu className="w-5 h-5" />
              </button>
              {sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => setSidebarCollapsed(false)}
                  aria-label="Tunjuk menu sisi"
                  title="Tunjuk menu sisi"
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 -ml-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Menu</span>
                </button>
              )}
              <div className="flex items-center gap-2 text-sm min-w-0">
                {activeBatch ? (
                  <button
                    type="button"
                    onClick={() =>
                      canCreateOrDeleteBatch(currentUser.role)
                        ? setBatchModalOpen(true)
                        : handleSelectTab('batches')
                    }
                    className="inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-700 font-medium whitespace-nowrap transition-colors"
                  >
                    <Layers
                      className="w-3.5 h-3.5 text-slate-400"
                      aria-hidden="true"
                    />
                    <span>Batch {activeBatch.config.noBatch}</span>
                  </button>
                ) : (
                  <span className="text-slate-500 font-medium whitespace-nowrap">
                    e-RPK
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className="text-slate-300 hidden sm:inline"
                >
                  /
                </span>
                <span className="font-semibold text-slate-900 truncate hidden sm:inline">
                  {TAB_LABELS[safeTab]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                aria-label="Segar semula data"
                title="Segar semula data"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              </button>

              {state && (
                <>
                  <button
                    type="button"
                    onClick={() => downloadRPKExcel(state)}
                    className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileSpreadsheet
                      className="w-4 h-4 text-emerald-700"
                      aria-hidden="true"
                    />
                    Eksport Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintScope('all');
                      handleSelectTab('reports');
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    Jana Semua RPK
                  </button>
                </>
              )}
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto space-y-4">
            {syncError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{syncError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncError(null)}
                  className="font-semibold underline shrink-0"
                >
                  Tutup
                </button>
              </div>
            )}

            {loadingCloud ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
                <p className="text-sm font-medium">
                  Memuatkan data e-RPK...
                </p>
              </div>
            ) : (
              <>
                {safeTab === 'dashboard' && (
                  <DashboardView
                    currentUser={currentUser}
                    state={state}
                    batches={batches}
                    activeBatchId={activeBatch?.id ?? ''}
                    profiles={profiles}
                    assignments={assignments}
                    activities={activities}
                    hasLegacyLocalData={hasLegacyLocalData}
                    onSelectBatch={handleSelectBatch}
                    onOpenBatches={() => handleSelectTab('batches')}
                    onOpenCUEntry={handleOpenCUEntry}
                    onOpenStudentReport={handleOpenStudentReport}
                    onOpenStudents={() => handleSelectTab('students')}
                    onOpenSettings={() =>
                      handleSelectTab(
                        currentUser.role === 'trainer'
                          ? 'cu-management'
                          : 'settings',
                      )
                    }
                    onPrintAll={() => {
                      setPrintScope('all');
                      handleSelectTab('reports');
                    }}
                    onUpdateConfig={handleUpdateConfig}
                  />
                )}

                {(safeTab === 'batches' || safeTab === 'assignments') && (
                  <BatchesAndAssignmentView
                    mode={safeTab}
                    currentUser={currentUser}
                    batches={batches}
                    activeBatchId={activeBatch?.id ?? ''}
                    profiles={profiles}
                    assignments={assignments}
                    onSelectBatch={(id) => {
                      handleSelectBatch(id);
                      handleSelectTab('dashboard');
                    }}
                    onCreateBatch={handleCreateBatch}
                    onDuplicateBatch={handleDuplicateBatch}
                    onDeleteBatch={handleDeleteBatch}
                    onUpdateBatchTrainers={handleUpdateBatchTrainers}
                  />
                )}

                {(safeTab === 'trainers' ||
                  safeTab === 'admins' ||
                  safeTab === 'users') && (
                  <UserManagementView
                    mode={
                      safeTab === 'trainers'
                        ? 'trainers'
                        : safeTab === 'admins'
                          ? 'admins'
                          : 'all'
                    }
                    currentUser={currentUser}
                    profiles={profiles}
                    batches={batches}
                    assignments={assignments}
                    onRefresh={loadWorkspace}
                  />
                )}

                {safeTab === 'cu-management' &&
                  (state ? (
                    <CUManagementView
                      state={state}
                      onUpdateConfig={handleUpdateConfig}
                      onAddTugasan={handleAddTugasan}
                      onRemoveTugasan={handleRemoveTugasan}
                      onOpenCUEntry={handleOpenCUEntry}
                    />
                  ) : (
                    renderEmptyBatchNotice('Unit Kompetensi (CU)')
                  ))}

                {safeTab === 'cu-entry' &&
                  (state ? (
                    <BatchCUEntryView
                      state={state}
                      selectedSection={selectedCUId}
                      onSelectSection={setSelectedCUId}
                      onUpdateCU={handleUpdateCU}
                      onUpdateStudentCU={handleUpdateStudentCU}
                      onUpdateStudentCA={handleUpdateStudentCA}
                      onUpdateStudentLI={handleUpdateStudentLI}
                      onAddTugasan={handleAddTugasan}
                      onRemoveTugasan={handleRemoveTugasan}
                      onOpenStudentReport={handleOpenStudentReport}
                      onOpenStudents={() => handleSelectTab('students')}
                      onOpenSettings={() =>
                        handleSelectTab(
                          currentUser.role === 'trainer'
                            ? 'cu-management'
                            : 'settings',
                        )
                      }
                    />
                  ) : (
                    renderEmptyBatchNotice('Pemarkahan')
                  ))}

                {safeTab === 'reports' &&
                  (state ? (
                    <ReportPreviewView
                      state={state}
                      selectedStudentId={selectedStudentId}
                      onSelectStudent={setSelectedStudentId}
                      printScope={printScope}
                      onChangePrintScope={setPrintScope}
                      onTriggerPrint={() => window.print()}
                      onUpdateConfig={handleUpdateConfig}
                      onOpenStudents={() => handleSelectTab('students')}
                    />
                  ) : (
                    renderEmptyBatchNotice('Laporan RPK')
                  ))}

                {safeTab === 'students' &&
                  (state ? (
                    <StudentsView
                      state={state}
                      onAddStudent={handleAddStudent}
                      onBulkAddStudents={handleBulkAddStudents}
                      onEditStudent={handleEditStudent}
                      onDeleteStudent={handleDeleteStudent}
                      onOpenStudentReport={handleOpenStudentReport}
                    />
                  ) : (
                    renderEmptyBatchNotice('Senarai Pelatih')
                  ))}

                {safeTab === 'settings' && (
                  <SettingsExportView
                    currentUser={currentUser}
                    state={
                      state ?? createSeedState()
                    }
                    workspace={workspaceViewModel}
                    cloudBatches={batches}
                    trainers={trainers}
                    onUpdateConfig={handleUpdateConfig}
                    onReplaceActiveBatch={handleReplaceActiveBatch}
                    onReplaceWorkspace={handleReplaceWorkspaceFromJSON}
                    onAddTugasan={handleAddTugasan}
                    onRemoveTugasan={handleRemoveTugasan}
                    onOpenBatchManager={() => setBatchModalOpen(true)}
                    onMigrationComplete={loadWorkspace}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Quick Batch Manager Modal (Owner/Admin) */}
      {canCreateOrDeleteBatch(currentUser.role) && (
        <BatchManagerModal
          open={batchModalOpen}
          batches={batches}
          activeBatchId={activeBatch?.id ?? ''}
          trainers={trainers}
          canManageBatches={canCreateOrDeleteBatch(currentUser.role)}
          onClose={() => setBatchModalOpen(false)}
          onSelectBatch={handleSelectBatch}
          onCreateBatch={(payload) => void handleCreateBatch(payload)}
          onDuplicateBatch={(id) => void handleDuplicateBatch(id)}
          onDeleteBatch={(id) => void handleDeleteBatch(id)}
        />
      )}

      {/* Preserved Dedicated Print-Only Output (Exact A4 Landscape, 1 Trainee Per Page) */}
      {state && (
        <div className="print-only">
          {activePrintStudents.map((student) => (
            <OfficialRPKSheet
              key={student.id}
              student={student}
              config={state.config}
            />
          ))}
        </div>
      )}
    </>
  );
}

export default function App() {
  const { configured, loading, profile, passwordRecoveryMode } = useAuth();

  if (!configured) {
    return <SupabaseSetupView />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
        <p className="text-sm font-medium">Mengesahkan sesi sistem e-RPK...</p>
      </div>
    );
  }

  if (!profile || passwordRecoveryMode) {
    return <LoginView />;
  }

  return <AuthenticatedAppShell currentUser={profile} />;
}
