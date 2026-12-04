import {
  BookOpen,
  ClipboardEdit,
  FileSpreadsheet,
  Layers,
  LayoutGrid,
  LogOut,
  PanelLeftClose,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import type {
  EnrichedBatchRecord,
  NavigationTab,
  UserProfile,
} from '../types/auth';
import type { ProgramConfig } from '../types/rpk';
import {
  ROLE_BADGE_CLASSES,
  ROLE_LABELS,
  canCreateOrDeleteBatch,
  getNavigationItemsForRole,
} from '../utils/rbac';

interface SidebarProps {
  currentUser: UserProfile;
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  config: ProgramConfig | null;
  batches: EnrichedBatchRecord[];
  activeBatchId: string;
  onSelectBatch: (batchId: string) => void;
  onOpenBatchManager: () => void;
  onSignOut: () => void;
  studentCount: number;
  terampilCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  desktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
}

const TAB_ICONS: Record<NavigationTab, typeof LayoutGrid> = {
  dashboard: LayoutGrid,
  batches: Layers,
  trainers: UserCheck,
  admins: ShieldCheck,
  users: UserCog,
  assignments: UserCheck,
  students: Users,
  'cu-management': BookOpen,
  'cu-entry': ClipboardEdit,
  reports: Printer,
  settings: Settings,
};

export function Sidebar({
  currentUser,
  activeTab,
  onSelectTab,
  config,
  batches,
  activeBatchId,
  onSelectBatch,
  onOpenBatchManager,
  onSignOut,
  studentCount,
  terampilCount,
  mobileOpen,
  onCloseMobile,
  desktopCollapsed,
  onToggleDesktopCollapse,
}: SidebarProps) {
  const navItems = getNavigationItemsForRole(currentUser.role);
  const canCreateBatch = canCreateOrDeleteBatch(currentUser.role);

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[260px] shrink-0">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            e-RPK JPK
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleDesktopCollapse}
            aria-label="Sembunyikan menu sisi"
            title="Sembunyikan menu sisi"
            className="hidden lg:inline-flex p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu sisi"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Role-Scoped Batch Switcher */}
      <div className="px-3 py-3 border-b border-slate-200 bg-slate-50/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="sidebar-batch-select"
            className="text-[11px] font-semibold uppercase tracking-wide text-slate-500"
          >
            {currentUser.role === 'trainer'
              ? `Batch Saya (${batches.length})`
              : `Batch Aktif (${batches.length})`}
          </label>
          {canCreateBatch && (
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
          )}
        </div>

        {batches.length > 0 ? (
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
        ) : (
          <p className="text-xs text-slate-500 italic px-1 py-1">
            {currentUser.role === 'trainer'
              ? 'Tiada batch diassign'
              : 'Belum ada batch'}
          </p>
        )}
      </div>

      {/* Role-Based Grouped Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="flex-1 px-3 py-3 space-y-4 overflow-y-auto"
      >
        {(
          [
            { id: 'utama', label: null },
            { id: 'penilaian', label: 'Penilaian' },
            { id: 'pentadbiran', label: 'Pentadbiran' },
          ] as const
        ).map((section) => {
          const sectionItems = navItems.filter(
            (item) => item.group === section.id,
          );
          if (sectionItems.length === 0) return null;

          return (
            <div key={section.id} className="space-y-0.5">
              {section.label && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {section.label}
                </p>
              )}
              {sectionItems.map((item) => {
                const Icon = TAB_ICONS[item.id];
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
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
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
                    <span className="text-sm whitespace-nowrap truncate">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Active Cohort Context (if batch exists) */}
      {config && (
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50">
          <p
            className={`text-xs font-semibold truncate ${
              config.namaPB ? 'text-slate-900' : 'text-slate-400 italic'
            }`}
            title={config.namaPB || 'Pusat Bertauliah belum ditetapkan'}
          >
            {config.namaPB || 'Pusat Bertauliah belum ditetapkan'}
          </p>
          <p
            className={`text-[11px] mt-0.5 truncate ${
              config.namaProgramNOSS ? 'text-slate-600' : 'text-slate-400 italic'
            }`}
            title={config.namaProgramNOSS || 'Program NOSS belum ditetapkan'}
          >
            {config.namaProgramNOSS || 'Program NOSS belum ditetapkan'}
          </p>
          <div className="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
            <span>Batch {config.noBatch}</span>
            <span aria-hidden="true">·</span>
            <span>
              {terampilCount}/{studentCount} Terampil
            </span>
          </div>
        </div>
      )}

      {/* Logged-in User Profile & Logout Footer */}
      <div className="p-3.5 border-t border-slate-200 bg-white space-y-2.5">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {currentUser.full_name}
            </p>
            <p className="text-[11px] text-slate-500 font-mono truncate">
              {currentUser.email}
            </p>
          </div>
          <span
            className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide border rounded shrink-0 ${ROLE_BADGE_CLASSES[currentUser.role]}`}
          >
            {ROLE_LABELS[currentUser.role]}
          </span>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-red-50 hover:text-red-700 rounded-lg transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Log Keluar
        </button>
      </div>
    </div>
  );

  return (
    <>
      {!desktopCollapsed && (
        <aside className="hidden lg:flex shrink-0 sticky top-0 h-screen no-print">
          {sidebarBody}
        </aside>
      )}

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
