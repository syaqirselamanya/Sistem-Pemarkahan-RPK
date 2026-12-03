import { Pencil, Plus, Printer, Search, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AppState, Student } from '../types/rpk';
import {
  computeStudentRPK,
  formatScore,
  validateStudentForm,
} from '../utils/rpkCalculator';

interface StudentsViewProps {
  state: AppState;
  onAddStudent: (nama: string, noKP: string) => void;
  onBulkAddStudents: (entries: Array<{ nama: string; noKP: string }>) => void;
  onEditStudent: (studentId: string, nama: string, noKP: string) => void;
  onDeleteStudent: (studentId: string) => void;
  onOpenStudentReport: (studentId: string) => void;
}

export function StudentsView({
  state,
  onAddStudent,
  onBulkAddStudents,
  onEditStudent,
  onDeleteStudent,
  onOpenStudentReport,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [newNama, setNewNama] = useState('');
  const [newNoKP, setNewNoKP] = useState('');
  const [formErrors, setFormErrors] = useState<{ nama?: string; noKP?: string }>({});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editNoKP, setEditNoKP] = useState('');
  const [editError, setEditError] = useState('');

  const [bulkText, setBulkText] = useState('');
  const [bulkError, setBulkError] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const computedList = useMemo(
    () => state.students.map((s) => computeStudentRPK(s, state.config)),
    [state],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return computedList;
    return computedList.filter(
      (item) =>
        item.student.nama.toLowerCase().includes(q) ||
        item.student.noKP.toLowerCase().includes(q),
    );
  }, [computedList, search]);

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateStudentForm(newNama, newNoKP);
    if (!check.valid) {
      setFormErrors(check.errors);
      return;
    }
    onAddStudent(newNama.trim(), newNoKP.trim());
    setNewNama('');
    setNewNoKP('');
    setFormErrors({});
    setShowAddForm(false);
  };

  const handleStartEdit = (student: Student) => {
    setEditingId(student.id);
    setEditNama(student.nama);
    setEditNoKP(student.noKP);
    setEditError('');
  };

  const handleSaveEdit = (studentId: string) => {
    const check = validateStudentForm(editNama, editNoKP);
    if (!check.valid) {
      setEditError(check.errors.nama || check.errors.noKP || 'Maklumat tidak sah.');
      return;
    }
    onEditStudent(studentId, editNama.trim(), editNoKP.trim());
    setEditingId(null);
    setEditError('');
  };

  const handleBulkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setBulkError('Sila tampal sekurang-kurangnya satu baris (Format: Nama, No KP).');
      return;
    }

    const parsed: Array<{ nama: string; noKP: string }> = [];
    for (const line of lines) {
      const parts = line.split(/\t|,|\|/).map((p) => p.trim());
      const nama = parts[0] ?? '';
      const noKP = parts[1] ?? '';
      if (nama.length < 3) continue;
      parsed.push({
        nama,
        noKP: noKP || `070101000${String(state.students.length + parsed.length + 1).padStart(3, '0')}`,
      });
    }

    if (parsed.length === 0) {
      setBulkError('Tiada baris sah dijumpai. Contoh: Ahmad Ali Bin Abu, 070512030644');
      return;
    }

    onBulkAddStudents(parsed);
    setBulkText('');
    setBulkError('');
    setShowBulkModal(false);
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Senarai Pelatih ({state.students.length})
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Tambah, sunting, atau tampal senarai penuh pelatih daripada Google Sheets secara pukal.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowBulkModal(true);
              setBulkError('');
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Tampal Pukal
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddForm((prev) => !prev);
              setFormErrors({});
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Tambah Pelatih
          </button>
        </div>
      </section>

      {/* Inline Add Student Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmitAdd}
          noValidate
          className="bg-white border border-blue-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Daftar Pelatih Baharu</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Tutup borang tambah pelatih"
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-nama" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Penuh Pelatih
              </label>
              <input
                id="new-nama"
                type="text"
                value={newNama}
                onChange={(e) => setNewNama(e.target.value)}
                placeholder="Contoh: Ahmad Bin Ali"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {formErrors.nama && (
                <p role="alert" className="text-xs text-red-600 mt-1">
                  {formErrors.nama}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="new-nokp" className="block text-xs font-semibold text-slate-700 mb-1">
                No. Kad Pengenalan
              </label>
              <input
                id="new-nokp"
                type="text"
                value={newNoKP}
                onChange={(e) => setNewNoKP(e.target.value)}
                placeholder="Contoh: 070101010001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {formErrors.noKP && (
                <p role="alert" className="text-xs text-red-600 mt-1">
                  {formErrors.noKP}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Simpan Pelatih
            </button>
          </div>
        </form>
      )}

      {/* Bulk Paste Modal */}
      {showBulkModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
        >
          <form
            onSubmit={handleBulkSubmit}
            className="bg-white border border-slate-200 rounded-xl shadow-lg w-full max-w-lg p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 id="bulk-modal-title" className="text-base font-semibold text-slate-900">
                Tampal Senarai Pelatih Pukal
              </h2>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                aria-label="Tutup dialog tampal pukal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Salin terus 2 lajur (Nama dan No. KP) daripada Google Sheets atau Excel dan tampal di bawah, satu baris setiap pelatih.
            </p>
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`Ahmad Bin Ali, 070101010001\nSiti Binti Abu, 070202020002`}
              aria-label="Senarai nama dan nombor kad pengenalan pelatih"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            {bulkError && (
              <p role="alert" className="text-xs text-red-600">
                {bulkError}
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Tambah ke Kelas
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Roster Table */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
              aria-label="Cari senarai pelatih"
              className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 w-64"
            />
          </div>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Memaparkan {filtered.length} daripada {state.students.length} pelatih
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 w-10 text-center">Bil</th>
                <th className="py-2.5 px-3">Nama Pelatih</th>
                <th className="py-2.5 px-3">No. Kad Pengenalan</th>
                <th className="py-2.5 px-3 text-right">CU Lengkap</th>
                <th className="py-2.5 px-3 text-right">Purata (%)</th>
                <th className="py-2.5 px-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-sm text-slate-500"
                  >
                    {state.students.length === 0 ? (
                      <div className="space-y-3">
                        <p>
                          Belum ada pelatih dalam Batch {state.config.noBatch}. Klik{' '}
                          <strong className="text-slate-700">Tambah Pelatih</strong> atau{' '}
                          <strong className="text-slate-700">Tampal Pukal</strong> untuk mula mendaftar pelatih.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAddForm(true);
                            setFormErrors({});
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          Tambah Pelatih Pertama
                        </button>
                      </div>
                    ) : (
                      'Tiada pelatih sepadan dengan carian semasa.'
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => {
                const isEditing = editingId === item.student.id;
                const isConfirmDelete = confirmDeleteId === item.student.id;

                return (
                  <tr key={item.student.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 text-center text-xs font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      {isEditing ? (
                        <div>
                          <input
                            type="text"
                            value={editNama}
                            onChange={(e) => setEditNama(e.target.value)}
                            aria-label="Sunting nama pelatih"
                            className="w-full px-2 py-1 text-sm border border-blue-400 rounded"
                          />
                          {editError && (
                            <p className="text-xs text-red-600 mt-1">{editError}</p>
                          )}
                        </div>
                      ) : (
                        <span className="font-medium text-slate-900">
                          {item.student.nama}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-700">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editNoKP}
                          onChange={(e) => setEditNoKP(e.target.value)}
                          aria-label="Sunting No. KP pelatih"
                          className="w-40 px-2 py-1 text-xs font-mono border border-blue-400 rounded"
                        />
                      ) : (
                        item.student.noKP
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-slate-700">
                      {item.completedCUCount}/{state.config.cus.length}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs font-semibold text-slate-900">
                      {item.averageOverall > 0
                        ? `${formatScore(item.averageOverall, 2)}%`
                        : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(item.student.id)}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 rounded hover:bg-blue-800"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                          >
                            Batal
                          </button>
                        </div>
                      ) : isConfirmDelete ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteStudent(item.student.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded hover:bg-red-700"
                          >
                            Sahkan Padam
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenStudentReport(item.student.id)}
                            aria-label={`Lihat RPK ${item.student.nama}`}
                            className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded"
                            title="Buka Laporan RPK"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item.student)}
                            aria-label={`Sunting ${item.student.nama}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded"
                            title="Sunting maklumat"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.student.id)}
                            aria-label={`Padam ${item.student.nama}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded"
                            title="Padam pelatih"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
