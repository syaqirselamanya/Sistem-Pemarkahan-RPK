import { FileSpreadsheet, Layers, Menu, Printer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BatchCUEntryView } from './components/BatchCUEntryView';
import { BatchManagerModal } from './components/BatchManagerModal';
import { DashboardView } from './components/DashboardView';
import { OfficialRPKSheet } from './components/OfficialRPKSheet';
import { ReportPreviewView } from './components/ReportPreviewView';
import { SettingsExportView } from './components/SettingsExportView';
import { Sidebar } from './components/Sidebar';
import { StudentsView } from './components/StudentsView';
import { createSeedState } from './data/seedData';
import type {
  ActiveTab,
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
  addBatchToWorkspace,
  createBatchRecord,
  createWorkspaceFromSeed,
  deleteBatchFromWorkspace,
  duplicateBatchStructure,
  getActiveBatch,
  normalizeAppState,
  normalizeWorkspaceState,
  switchActiveBatch,
  updateActiveBatch,
} from './utils/batchManager';
import { downloadRPKExcel } from './utils/excelExport';
import {
  addTugasanToCU,
  computeClassSummary,
  createEmptyCUMarks,
  createEmptyCoreAbilities,
  createEmptyLatihanIndustri,
  removeTugasanFromCU,
} from './utils/rpkCalculator';

const WORKSPACE_STORAGE_KEY = 'erpk_jpk_workspace_v3';
const LEGACY_STORAGE_KEY = 'erpk_jpk_state_v2';

const TAB_LABELS: Record<ActiveTab, string> = {
  dashboard: 'Ringkasan Kelas',
  'cu-entry': 'Kemasukan Ikut CU',
  reports: 'Laporan RPK',
  students: 'Senarai Pelatih',
  settings: 'Tetapan & Eksport',
};

function loadInitialWorkspace(): WorkspaceState {
  try {
    const rawWorkspace = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (rawWorkspace) {
      const normalized = normalizeWorkspaceState(JSON.parse(rawWorkspace));
      if (normalized) return normalized;
    }

    // Seamless migration from single-batch v2 storage
    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const migrated = normalizeWorkspaceState(JSON.parse(rawLegacy));
      if (migrated) return migrated;
    }
  } catch {
    // Fallback to deterministic seed workspace
  }
  return createWorkspaceFromSeed(createSeedState());
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    loadInitialWorkspace(),
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  const activeBatch = useMemo(() => getActiveBatch(workspace), [workspace]);
  const state: AppState = activeBatch;

  const [selectedCUId, setSelectedCUId] = useState<string>(
    () => activeBatch.config.cus[0]?.id ?? 'cu1',
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    () => activeBatch.students[0]?.id ?? '',
  );
  const [printScope, setPrintScope] = useState<'single' | 'all'>('single');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persist multi-batch workspace to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota errors
    }
  }, [workspace]);

  // Keep selected CU valid when switching batches or removing CUs
  useEffect(() => {
    const isSpecial =
      selectedCUId === 'core-abilities' || selectedCUId === 'latihan-industri';
    if (
      !isSpecial &&
      state.config.cus.length > 0 &&
      !state.config.cus.some((c) => c.id === selectedCUId)
    ) {
      setSelectedCUId(state.config.cus[0].id);
    }
  }, [state.config.cus, selectedCUId]);

  // Keep selected student valid when switching batches or updating roster
  useEffect(() => {
    if (state.students.length === 0) {
      if (selectedStudentId !== '') setSelectedStudentId('');
      return;
    }
    if (!state.students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(state.students[0].id);
    }
  }, [state.students, selectedStudentId]);

  const summary = useMemo(() => computeClassSummary(state), [state]);

  const setActiveBatchState = (updater: (prev: AppState) => AppState) => {
    setWorkspace((prevWs) =>
      updateActiveBatch(prevWs, (batch) => {
        const next = updater({ config: batch.config, students: batch.students });
        return {
          ...batch,
          config: next.config,
          students: next.students,
        };
      }),
    );
  };

  const handleSelectBatch = (batchId: string) => {
    setWorkspace((prev) => switchActiveBatch(prev, batchId));
  };

  const handleCreateBatch = (payload: {
    noBatch: string;
    namaPB: string;
    namaProgramNOSS: string;
    copyCUs: boolean;
    includeSeedStudents: boolean;
  }) => {
    const seedStudents = payload.includeSeedStudents
      ? createSeedState().students
      : [];
    const newBatch = createBatchRecord({
      noBatch: payload.noBatch,
      namaPB: payload.namaPB,
      namaProgramNOSS: payload.namaProgramNOSS,
      templateConfig: activeBatch.config,
      copyCUs: payload.copyCUs,
      initialStudents: seedStudents,
    });
    setWorkspace((prev) => addBatchToWorkspace(prev, newBatch));
    setSelectedCUId(newBatch.config.cus[0]?.id ?? 'cu1');
    setSelectedStudentId(newBatch.students[0]?.id ?? '');
    setActiveTab('dashboard');
  };

  const handleDuplicateBatch = (sourceBatchId: string) => {
    setWorkspace((prev) => duplicateBatchStructure(prev, sourceBatchId));
  };

  const handleDeleteBatch = (batchId: string) => {
    setWorkspace((prev) => deleteBatchFromWorkspace(prev, batchId));
  };

  const handleUpdateStudentCU = (
    studentId: string,
    cuId: string,
    nextMarks: CUMarks,
  ) => {
    setActiveBatchState((prev) => ({
      ...prev,
      students: prev.students.map((student) =>
        student.id === studentId
          ? {
              ...student,
              cuMarks: {
                ...student.cuMarks,
                [cuId]: nextMarks,
              },
            }
          : student,
      ),
    }));
  };

  const handleUpdateStudentCA = (
    studentId: string,
    nextCA: CoreAbilitiesMarks,
  ) => {
    setActiveBatchState((prev) => ({
      ...prev,
      students: prev.students.map((student) =>
        student.id === studentId
          ? { ...student, coreAbilities: nextCA }
          : student,
      ),
    }));
  };

  const handleUpdateStudentLI = (
    studentId: string,
    nextLI: LatihanIndustriMarks,
  ) => {
    setActiveBatchState((prev) => ({
      ...prev,
      students: prev.students.map((student) =>
        student.id === studentId
          ? { ...student, latihanIndustri: nextLI }
          : student,
      ),
    }));
  };

  const handleAddTugasan = (cuId: string) => {
    setActiveBatchState((prev) => addTugasanToCU(prev, cuId));
  };

  const handleRemoveTugasan = (cuId: string, tugasanIndex: number) => {
    setActiveBatchState((prev) => removeTugasanFromCU(prev, cuId, tugasanIndex));
  };

  const handleAddStudent = (nama: string, noKP: string) => {
    const cuMarks: Record<string, CUMarks> = {};
    state.config.cus.forEach((cu) => {
      cuMarks[cu.id] = createEmptyCUMarks();
    });
    const nextStudent: Student = {
      id: `pelatih-${Date.now()}`,
      nama,
      noKP,
      cuMarks,
      coreAbilities: createEmptyCoreAbilities(),
      latihanIndustri: createEmptyLatihanIndustri(),
    };
    setActiveBatchState((prev) => ({
      ...prev,
      students: [...prev.students, nextStudent],
    }));
  };

  const handleBulkAddStudents = (
    entries: Array<{ nama: string; noKP: string }>,
  ) => {
    const added: Student[] = entries.map((entry, idx) => {
      const cuMarks: Record<string, CUMarks> = {};
      state.config.cus.forEach((cu) => {
        cuMarks[cu.id] = createEmptyCUMarks();
      });
      return {
        id: `pelatih-bulk-${Date.now()}-${idx}`,
        nama: entry.nama,
        noKP: entry.noKP,
        cuMarks,
        coreAbilities: createEmptyCoreAbilities(),
        latihanIndustri: createEmptyLatihanIndustri(),
      };
    });
    setActiveBatchState((prev) => ({
      ...prev,
      students: [...prev.students, ...added],
    }));
  };

  const handleEditStudent = (studentId: string, nama: string, noKP: string) => {
    setActiveBatchState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, nama, noKP } : s,
      ),
    }));
  };

  const handleDeleteStudent = (studentId: string) => {
    setActiveBatchState((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== studentId),
    }));
  };

  const handleUpdateConfig = (nextConfig: ProgramConfig) => {
    setActiveBatchState((prev) => ({
      ...prev,
      config: nextConfig,
    }));
  };

  const handleUpdateCU = (cuId: string, patch: Partial<CUConfig>) => {
    setActiveBatchState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        cus: prev.config.cus.map((cu) =>
          cu.id === cuId ? { ...cu, ...patch } : cu,
        ),
      },
    }));
  };

  const handleTriggerPrint = () => {
    window.print();
  };

  const handleOpenCUEntry = (cuId: string) => {
    setSelectedCUId(cuId);
    setActiveTab('cu-entry');
  };

  const handleOpenStudentReport = (studentId: string) => {
    setSelectedStudentId(studentId);
    setPrintScope('single');
    setActiveTab('reports');
  };

  const activePrintStudents =
    printScope === 'all'
      ? state.students
      : state.students.filter((s) => s.id === selectedStudentId);

  return (
    <>
      {/* Interactive Application Shell (hidden during print) */}
      <div className="min-h-screen flex bg-slate-50 text-slate-900 no-print">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          config={state.config}
          batches={workspace.batches}
          activeBatchId={activeBatch.id}
          onSelectBatch={handleSelectBatch}
          onOpenBatchManager={() => setBatchModalOpen(true)}
          studentCount={state.students.length}
          terampilCount={summary.terampilCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar Contract: Contextual Breadcrumb on left + 1-2 single-line primary actions on right */}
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
              <div className="flex items-center gap-2 text-sm min-w-0">
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(true)}
                  className="inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-700 font-medium whitespace-nowrap transition-colors"
                  title="Tukar atau wujudkan batch baharu"
                >
                  <Layers className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <span>Batch {state.config.noBatch}</span>
                </button>
                <span
                  aria-hidden="true"
                  className="text-slate-300 hidden sm:inline"
                >
                  /
                </span>
                <span className="font-semibold text-slate-900 truncate hidden sm:inline">
                  {TAB_LABELS[activeTab]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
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
                  setActiveTab('reports');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                Jana Semua RPK
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
            {activeTab === 'dashboard' && (
              <DashboardView
                state={state}
                onOpenCUEntry={handleOpenCUEntry}
                onOpenStudentReport={handleOpenStudentReport}
                onOpenStudents={() => setActiveTab('students')}
                onPrintAll={() => {
                  setPrintScope('all');
                  setActiveTab('reports');
                }}
                onUpdateConfig={handleUpdateConfig}
              />
            )}

            {activeTab === 'cu-entry' && (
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
                onOpenStudents={() => setActiveTab('students')}
              />
            )}

            {activeTab === 'reports' && (
              <ReportPreviewView
                state={state}
                selectedStudentId={selectedStudentId}
                onSelectStudent={setSelectedStudentId}
                printScope={printScope}
                onChangePrintScope={setPrintScope}
                onTriggerPrint={handleTriggerPrint}
                onUpdateConfig={handleUpdateConfig}
                onOpenStudents={() => setActiveTab('students')}
              />
            )}

            {activeTab === 'students' && (
              <StudentsView
                state={state}
                onAddStudent={handleAddStudent}
                onBulkAddStudents={handleBulkAddStudents}
                onEditStudent={handleEditStudent}
                onDeleteStudent={handleDeleteStudent}
                onOpenStudentReport={handleOpenStudentReport}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsExportView
                state={state}
                workspace={workspace}
                onUpdateConfig={handleUpdateConfig}
                onReplaceActiveBatch={(next) =>
                  setActiveBatchState(() => normalizeAppState(next))
                }
                onReplaceWorkspace={(nextWs) => setWorkspace(nextWs)}
                onResetDemoData={() =>
                  setWorkspace(createWorkspaceFromSeed(createSeedState()))
                }
                onAddTugasan={handleAddTugasan}
                onRemoveTugasan={handleRemoveTugasan}
                onOpenBatchManager={() => setBatchModalOpen(true)}
              />
            )}
          </main>
        </div>
      </div>

      {/* Multi-Batch Creation & Management Modal */}
      <BatchManagerModal
        open={batchModalOpen}
        batches={workspace.batches}
        activeBatchId={activeBatch.id}
        onClose={() => setBatchModalOpen(false)}
        onSelectBatch={handleSelectBatch}
        onCreateBatch={handleCreateBatch}
        onDuplicateBatch={handleDuplicateBatch}
        onDeleteBatch={handleDeleteBatch}
      />

      {/* Dedicated Print-Only Output (Exact A4 Landscape, 1 Trainee Per Page) */}
      <div className="print-only">
        {activePrintStudents.map((student) => (
          <OfficialRPKSheet
            key={student.id}
            student={student}
            config={state.config}
          />
        ))}
      </div>
    </>
  );
}
