# e-RPK JPK — Sistem Rekod Penilaian Kredit (`JPK/RPK2023/T123`)

Aplikasi web untuk Pegawai Penilai (PP) / Pusat Bertauliah (PB) mengurus markah pelatih mengikut Unit Kompetensi (CU) secara serentak dan menjana laporan **Rekod Penilaian Kredit (`JPK/RPK2023/T123`)** individu secara automatik bagi fail portfolio pelatih serta eksport Google Sheets / Excel.

## Ciri-Ciri Utama

- **Pengurusan Berbilang Batch (Multi-Batch)** — Wujudkan, tukar, salin struktur program & CU, atau padam batch secara berasingan. Setiap batch menyimpan konfigurasi PB, Program NOSS, senarai CU, senarai pelatih, dan markah tersendiri.
- **Pemarkahan Ikut CU** — Isi markah semua pelatih untuk satu CU dalam satu paparan jadual (Kehadiran manual, Kertas Tugasan `T1–TN`, Ujian Teori/Kuiz/Laporan Tugasan, Ujian Amali, Penilaian Akhir, Core Abilities, dan Latihan Industri).
- **Tetapan Tugasan Dinamik Tanpa Had per CU** — Tambah atau padam bilangan Kertas Tugasan secara bebas (tanpa had) untuk setiap CU dengan lajur jadual dan laporan mengembang secara automatik.
- **Wajaran Peratusan Markah JPK Boleh Disunting** — Ubah peratusan wajaran markah (Kertas Tugasan, Teori/Kuiz/LT, Ujian Amali, PA Pengetahuan/Prestasi, Core Abilities, dan Latihan Industri) dalam Tetapan mengikut garis panduan semasa JPK.
- **Suntingan Langsung Program & CU** — Nama PB, No. Batch, Nama/Kod Program NOSS, Kod CU, Nama CU, dan tanda CU Dominan boleh disunting terus di paparan Ringkasan Kelas, Pemarkahan, Laporan RPK, dan Tetapan.
- **Pengiraan Automatik Rasmi JPK & MySPIKE** — Mengira purata, wajaran PKK, PA, Peratus Keseluruhan, ruangan biru MySPIKE (100%), Core Abilities, dan Latihan Industri secara masa nyata.
- **Muat Turun PDF A4 Landskap & Cetak Portfolio** — Jana fail PDF A4 Landskap rasmi `JPK/RPK2023/T123` (1 helaian bagi seorang pelatih atau 1 fail pukal untuk seluruh kelas) serta sokongan cetakan terus pelayar.
- **Eksport / Import Excel Multi-Sheet & Sandaran JSON** — Eksport fail `.xlsx` (1 helaian Ringkasan Kelas + 1 helaian individu setiap pelatih) yang serasi dengan Google Sheets, import fail Excel sedia ada, serta simpan/pulih sandaran penuh `.json`.

## Rumus Pengiraan Lalai Rasmi (`JPK/RPK2023/T123`)

Peratusan wajaran lalai di bawah boleh disunting terus dalam **Tetapan & Eksport** sekiranya terdapat pindaan daripada JPK.

| Komponen | Wajaran Lalai | Rumus |
| :--- | :---: | :--- |
| **Kertas Tugasan (`T1–TN`)** | 10% | Purata markah tugasan yang diisi × `0.10` |
| **Ujian Teori / Kuiz / Laporan Tugasan (`UT`, `KZ`, `LT`)** | 11% | Purata markah teori yang diisi × `0.11` |
| **Peratusan Pengetahuan (PKK)** | 21% | Tugasan (10%) + Teori (11%) |
| **MySPIKE Pengetahuan** | 100% | `(Peratusan Pengetahuan 21% ÷ 21) × 100` |
| **Prestasi — Ujian Amali (PKK)** | 49% | Markah Ujian Amali × `0.49` |
| **Jumlah PKK** | 70% | Pengetahuan (21%) + Prestasi (49%) |
| **Penilaian Akhir — Pengetahuan** | 9% | PA Pengetahuan (100%) × `0.09` |
| **Penilaian Akhir — Prestasi** | 21% | PA Prestasi (100%) × `0.21` |
| **Jumlah PA** | 30% | PA Pengetahuan (9%) + PA Prestasi (21%) |
| **Peratus Keseluruhan** | 100% | `PKK (70%) + PA (30%)` |
| **Core Abilities (T1/T2/T3)** | 100% | `(Pengetahuan × 0.30) + (Prestasi × 0.70)` |
| **Latihan Industri (T3)** | 100% | `(Penyelia × 0.30) + (Buku Log × 0.35) + (Laporan LI × 0.35)` |

## Teknologi Digunakan

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4
- **Ikon:** Lucide React
- **Eksport PDF A4:** `jspdf` & `jspdf-autotable`
- **Eksport / Import Excel:** SheetJS (`xlsx`)
- **Ujian Unit:** `node:test` melalui `tsx`

## Pemasangan & Pembangunan Tempatan

Pastikan **Node.js 20+** telah dipasang pada komputer anda.

```bash
# 1. Klon repositori
git clone <url-repositori-anda>
cd e-rpk-jpk

# 2. Pasang kebergantungan (dependencies)
npm install

# 3. Jalankan pelayan pembangunan (http://localhost:3000)
npm run dev
```

### Skrip Tersedia

| Arahan | Kegunaan |
| :--- | :--- |
| `npm run dev` | Jalankan pelayan pembangunan tempatan pada port `3000` |
| `npm run build` | Bina fail produksi ke dalam folder `dist/` |
| `npm run preview` | Pratonton binaan produksi secara tempatan |
| `npm run lint` | Semak ralat TypeScript (`tsc --noEmit`) |
| `npm test` | Jalankan semua ujian unit pengiraan RPK, pengurusan batch, dan janaan PDF |
| `npm run clean` | Padam folder binaan `dist/` |

## Struktur Projek

```text
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx                       # Pengurusan ruang kerja multi-batch & susun atur utama
    ├── main.tsx                      # Titik masuk React
    ├── index.css                     # Gaya Tailwind CSS & peraturan cetakan A4 Landskap
    ├── types/
    │   └── rpk.ts                    # Definisi jenis TypeScript (Batch, Program, CU, Pelatih)
    ├── data/
    │   └── seedData.ts               # Konfigurasi permulaan kosong untuk batch baharu
    ├── components/
    │   ├── Sidebar.tsx               # Navigasi sisi & penukar batch aktif
    │   ├── BatchManagerModal.tsx     # Tetingkap wujudkan, tukar, salin & padam batch
    │   ├── DashboardView.tsx         # Ringkasan kelas, KPI & matriks markah
    │   ├── BatchCUEntryView.tsx      # Jadual kemasukan markah serentak ikut CU / CA / LI
    │   ├── ProgramQuickEditor.tsx    # Komponen suntingan pantas Program NOSS & CU
    │   ├── ReportPreviewView.tsx     # Pratonton laporan RPK, muat turun PDF & cetakan
    │   ├── OfficialRPKSheet.tsx      # Templat rasmi borang JPK/RPK2023/T123
    │   ├── StudentsView.tsx          # Pengurusan senarai pelatih & tampal pukal
    │   └── SettingsExportView.tsx    # Tetapan PB, CU, tugasan, eksport Excel & sandaran JSON
    └── utils/
        ├── rpkCalculator.ts          # Enjin pengiraan rasmi JPK/RPK2023/T123
        ├── batchManager.ts           # Logik pengurusan & migrasi multi-batch
        ├── excelExport.ts            # Eksport/import Excel (.xlsx) & sandaran JSON
        ├── pdfExport.ts              # Penjana fail PDF A4 Landskap vektor
        ├── rpkCalculator.test.ts     # Ujian unit formula JPK & tugasan
        ├── batchManager.test.ts      # Ujian unit pengurusan multi-batch
        └── pdfExport.test.ts         # Ujian unit janaan PDF A4
```

## Storan Data & Privasi

Aplikasi ini berjalan sepenuhnya di dalam pelayar (**client-side**) tanpa memerlukan pelayan pangkalan data atau kunci API luaran. Semua rekod batch dan markah disimpan secara automatik dalam `localStorage` pelayar anda. Gunakan fungsi **Simpan Sandaran (.json)** pada menu **Tetapan & Eksport** dari semasa ke semasa untuk menyimpan salinan data ke komputer atau Google Drive anda.
