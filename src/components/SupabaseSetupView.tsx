import {
  Check,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  KeyRound,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import schemaSql from '../../supabase/schema.sql?raw';
import { downloadWorkspaceJSONBackup } from '../utils/excelExport';
import {
  LEGACY_WORKSPACE_STORAGE_KEY,
  readLegacyLocalWorkspace,
} from '../utils/migration';

export function SupabaseSetupView() {
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const localInfo = useMemo(() => readLegacyLocalWorkspace(), []);

  const envTemplate = `VITE_SUPABASE_URL=https://projek-anda.supabase.co
VITE_SUPABASE_ANON_KEY=kunci-anon-publishable-anda
SUPABASE_URL=https://projek-anda.supabase.co
SUPABASE_SERVICE_ROLE_KEY=kunci-service-role-server-sahaja`;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setCopiedSql(false);
    }
  };

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(envTemplate);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2500);
    } catch {
      setCopiedEnv(false);
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([schemaSql], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'erpk-supabase-schema-rls.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportLocalBackup = () => {
    if (!localInfo.workspace) return;
    downloadWorkspaceJSONBackup(localInfo.workspace);
    setBackupNotice(
      `Sandaran JSON berjaya dimuat turun (${localInfo.inspection.batchCount} batch, ${localInfo.inspection.studentCount} pelatih). Data asal localStorage kekal selamat.`,
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <header className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Persediaan Pangkalan Data Supabase — Sistem e-RPK
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Sistem e-RPK kini menyokong pengurusan pengguna (Owner, Admin, Trainer), assignment batch, dan kawalan akses Row Level Security (RLS). Lengkapkan 3 langkah berikut untuk mengaktifkan log masuk awan.
              </p>
            </div>
          </div>
        </header>

        {/* Existing localStorage Safety Card */}
        <section
          aria-label="Status data tempatan sedia ada"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Keselamatan Data Tempatan ({LEGACY_WORKSPACE_STORAGE_KEY})
                </h2>
                {localInfo.inspection.found ? (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Dikesan{' '}
                    <strong className="font-mono text-slate-900">
                      {localInfo.inspection.batchCount} batch
                    </strong>
                    ,{' '}
                    <strong className="font-mono text-slate-900">
                      {localInfo.inspection.studentCount} pelatih
                    </strong>
                    , dan{' '}
                    <strong className="font-mono text-slate-900">
                      {localInfo.inspection.cuCount} CU
                    </strong>{' '}
                    tersimpan dalam pelayar ini. Data tidak akan dipadam dan boleh dimigrasi terus ke Supabase selepas anda log masuk sebagai Owner atau Admin.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Tiada data ruang kerja tempatan ditemui dalam pelayar ini buat masa ini. Sebaik sahaja Supabase disambungkan, anda boleh mula mencipta batch baharu atau mengimport sandaran JSON/Excel.
                  </p>
                )}
              </div>
            </div>

            {localInfo.inspection.found && (
              <button
                type="button"
                onClick={handleExportLocalBackup}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Eksport Sandaran Data Tempatan (.json)
              </button>
            )}
          </div>

          {backupNotice && (
            <div
              role="status"
              className="px-3.5 py-2.5 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg"
            >
              {backupNotice}
            </div>
          )}
        </section>

        {/* Step 1: SQL Schema & RLS */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <Database className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Langkah 1: Jalankan Skrip Jadual &amp; RLS dalam Supabase SQL Editor
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Skrip ini mewujudkan jadual <code className="font-mono">profiles</code>, <code className="font-mono">batches</code>, <code className="font-mono">batch_trainers</code>, dan <code className="font-mono">students</code> bersama polisi Row Level Security dan perlindungan anti-eskalasi peranan.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopySql}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
              >
                {copiedSql ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Skrip SQL Disalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Salin Skrip SQL
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadSql}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Muat Turun .sql
              </button>
            </div>
          </div>

          <pre className="p-3.5 bg-slate-900 text-slate-100 text-[11px] font-mono rounded-lg overflow-x-auto max-h-56 leading-relaxed">
            {schemaSql}
          </pre>
        </section>

        {/* Step 2: Owner Bootstrap */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold text-slate-900">
                Langkah 2: Wujudkan Akaun Owner Pertama
              </h2>
              <ol className="text-xs text-slate-600 space-y-1 list-decimal list-inside">
                <li>
                  Dalam papan pemuka Supabase, buka <strong>Authentication &rarr; Users &rarr; Add user</strong> dan cipta akaun email/kata laluan Owner (tandakan <em>Auto Confirm User</em>).
                </li>
                <li>
                  Pastikan <em>Allow new users to sign up</em> dimatikan dalam <strong>Authentication &rarr; Providers &rarr; Email</strong> supaya tiada pendaftaran awam.
                </li>
                <li>
                  Salin <strong>User UID</strong> tersebut dan jalankan arahan <code className="font-mono">INSERT INTO public.profiles</code> di bahagian akhir skrip SQL dengan peranan <code className="font-mono">'owner'</code>.
                </li>
              </ol>
            </div>
          </div>
        </section>

        {/* Step 3: Environment Variables */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Langkah 3: Tetapkan Pemboleh Ubah Persekitaran (.env / Secrets)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Hanya <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> digunakan pada frontend. <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> kekal pada pelayan backend sahaja dan tidak pernah didedahkan kepada pelayar.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyEnv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {copiedEnv ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  Templat .env Disalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Salin Templat .env
                </>
              )}
            </button>
          </div>

          <pre className="p-3.5 bg-slate-900 text-slate-100 text-xs font-mono rounded-lg overflow-x-auto leading-relaxed">
            {envTemplate}
          </pre>

          <p className="text-xs text-slate-500">
            Selepas menambah pemboleh ubah persekitaran dan memulakan semula pelayan, muat semula halaman ini untuk memaparkan skrin Log Masuk sistem e-RPK.
          </p>
        </section>
      </div>
    </div>
  );
}
