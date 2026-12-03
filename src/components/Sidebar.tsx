import {
  ClipboardEdit,
  FileSpreadsheet,
  Layers,
  LayoutGrid,
  Plus,
  Printer,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { ActiveTab, BatchRecord, ProgramConfig } from '../types/rpk';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  config: ProgramConfig;
  batches: BatchRecord[];
  activeBatchId: string;
  onSelectBatch: (batchId: string) => void;
  onOpenBatchManager: () => void;
  studentCount: number;
  terampilCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  description: string;
  icon: typeof LayoutGrid;
}> = [
  {
    id: 'dashboard',
    label: 'Ringkasan Kelas',
    description: 'Matriks markah & status CU',
    icon: LayoutGrid,
  },
  {
    id: 'cu-entry',
    label: 'Kemasukan Ikut CU',
    description: 'Isi markah semua pelatih serentak',
    icon: ClipboardEdit,
  },
  {
    id: 'reports',
    label: 'Laporan RPK',
    description: 'Pratonton & cetak portfolio A4',
    icon: Printer,
  },
  {
    id: 'students',
    label: 'Senarai Pelatih',
    description: 'Urus nama & No. KP',
    icon: Users,
  },
  {
    id: 'settings',
    label: 'Tetapan & Eksport',
    description: 'Program, CU & fail Excel',
    icon: Settings,
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  config,
  batches,
  activeBatchId,
  onSelectBatch,
  onOpenBatchManager,
  studentCount,
  terampilCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarBody = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[256px] shrink-0">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            e-RPK JPK
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu sisi"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Batch Switcher */}
      <div className="px-3 py-3 border-b border-slate-200 bg-slate-50/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="sidebar-batch-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-slate-500"
          >
            Batch Aktif ({batches.length})
          </label>
          <button
            type="button"
            onClick={() => {
              onOpenBatchManager();
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Batch Baharu
          </button>
        </div>

        <select
          id="sidebar-batch-select"
          aria-label="Pilih Batch aktif"
          value={activeBatchId}
          onChange={(e) => {
            onSelectBatch(e.target.value);
            onCloseMobile();
          }}
          className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
        >
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              Batch {b.config.noBatch} ({b.students.length} pelatih)
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            onOpenBatchManager();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-md transition-colors"
        >
          <Layers className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          Urus Semua Batch
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Navigasi utama" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                isActive
                  ? 'bg-blue-50 text-blue-800 font-semibold'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-blue-700' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="text-sm whitespace-nowrap truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Cohort Context Footer */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <p className="text-xs font-semibold text-slate-900 truncate" title={config.namaPB}>
          {config.namaPB}
        </p>
        <p
          className="text-xs text-slate-600 mt-0.5 truncate"
          title={config.namaProgramNOSS}
        >
          {config.namaProgramNOSS}
        </p>
        <div className="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>Batch {config.noBatch}</span>
          <span aria-hidden="true">·</span>
          <span>
            {terampilCount}/{studentCount} Terampil
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside className="hidden lg:flex shrink-0 no-print">{sidebarBody}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
