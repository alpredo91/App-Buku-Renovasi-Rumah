# Konsep Aplikasi: Buku Renovasi Rumah (PWA Mobile-First)

## 1. Tujuan & Target Pengguna
Aplikasi web responsif (PWA) berbasis *mobile-first* untuk mencatat arus kas, memantau anggaran renovasi rumah (RAB sederhana), rekap upah tukang mingguan, dan menyimpan catatan teknis/SOP lapangan.
- **Perangkat Utama:** Browser Smartphone Android (di-install via *Add to Home Screen* / PWA) dan responsif di layar Laptop.
- **Standar Aksesibilitas:** 100% Bahasa Indonesia sehari-hari, ukuran font minimal `16px`, tombol minimal tinggi `48px`, nominal uang wajib `tabular-nums` dan otomatis terformat ribuan saat diketik.

## 2. Tech Stack & Arsitektur (Serverless Rp 0/Bulan)
- **Framework:** Next.js 15 (App Router, TypeScript, Server Actions) + Tailwind CSS + Lucide Icons + `app/manifest.ts` (PWA).
- **Database & ORM:** Neon Serverless PostgreSQL (`ap-southeast-1`, Connection Pooling) + Drizzle ORM (`src/db/schema.ts`). Seluruh nominal Rupiah wajib `bigint(..., { mode: 'number' })`.
- **Storage & Kompresi:** Vercel Blob (`sin1`) + kompresi gambar wajib di sisi browser (`browser-image-compression`: `maxSizeMB: 0.48`, `maxWidthOrHeight: 1600`, `image/jpeg`) agar aman dari batas payload Vercel 4,5 MB.
- **AI Vision (Scan Catatan Kertas):** Gemini API (`@google/genai`, model Flash) di *Server Action* menggunakan `GEMINI_API_KEY` untuk membaca tulisan tangan menjadi teks checklist rapi.
- **Autentikasi:** Custom JWT HTTP-only Cookie (`jose` + `bcryptjs`).

## 3. Role Pengguna
1. **Role `umum` (Pengguna Harian):**
   - Sesi login jangka panjang (30 hari) agar tidak perlu sering login ulang di HP.
   - Akses 5 menu utama: **Ringkasan**, **Anggaran**, **Kas**, **Upah**, **Catatan**.
   - Fokus pada input cepat (<30 detik) dan pembacaan/audit yang sederhana. Tidak bisa mengubah atau menghapus data master.
2. **Role `admin` (Pengelola Proyek):**
   - Memiliki semua akses `umum` ditambah menu **Admin / Master**.
   - Mengelola **Master Pos Anggaran** (CRUD Pos, budget rencana, ikon, rincian audit) dan **Master Jenis Upah/Tukang** (CRUD peran tukang, tarif, satuan).

## 4. Struktur Navigasi
- **Mobile (Android):** *Bottom Navigation Bar* berisi 5 tab (**Ringkasan, Anggaran, Kas, Upah, Catatan**). Khusus role `admin`, tampilkan tombol akses **Admin** di header atas.
- **Desktop (Laptop):** *Left Sidebar* berisi seluruh menu + tombol aksi cepat.

## 5. Spesifikasi Fitur per Menu

### A. Menu 1: Ringkasan (Beranda)
- **Header Kas Utama:** Menampilkan **Sisa Uang di Tangan** (paling menonjol), Total Uang Masuk, dan Total Sudah Dipakai.
- **Progress Total RAB:** Total Rencana vs Total Terpakai beserta *progress bar*.
- **Peringatan Otomatis:** Menampilkan kartu peringatan merah untuk Pos Anggaran yang statusnya `Lewat Rencana`.
- **2 Tombol Aksi Utama (Besar & Berlabel):** `[ - Catat Pengeluaran ]` dan `[ + Catat Uang Masuk ]`.

### B. Menu 2: Anggaran (Pos Besar + Layer Audit)
- Menampilkan daftar Pos Anggaran dinamis dari tabel `pos_anggaran`.
- Setiap kartu Pos menampilkan: Nama Pos, *Progress Bar* berwarna (Hijau = Aman, Kuning = Hampir Habis ≥90%, Merah = Lewat Rencana >100%), dan teks manusiawi (*"Melebihi rencana Rp 300.000"*).
- **Drill-Down Audit (1 Ketukan):** Saat kartu Pos diketuk, tampilkan:
  1. Riwayat transaksi pengeluaran khusus Pos tersebut lengkap dengan foto nota.
  2. Tab **"Rincian Estimasi Awal"** sebagai acuan cek ke mandor tanpa membebani input harian.

### C. Menu 3: Catatan Kas (Buku Kas Harian)
- Daftar mutasi pemasukan & pengeluaran dengan filter Tipe (`Semua / Keluar / Masuk`), filter `Pos Anggaran`, dan pencarian teks.
- **Form Catat Pengeluaran:** Nominal (keyboard numerik), pilih `Pos Anggaran` (grid tombol ikon), tombol `Foto Nota` (kompresi client-side → Vercel Blob), catatan singkat + *quick chips*, dan pilihan cara bayar.
- Hapus transaksi wajib memunculkan dialog konfirmasi eksplisit.

### D. Menu 4: Upah (Rekap Gaji Mingguan Dinamis)
- **Kalkulator Cepat "Catat Gaji Sabtu":** Otomatis menarik seluruh peran aktif dari tabel `master_jenis_upah` (tidak ada field mandor/tukang yang *hardcoded*).
- Pengguna cukup menekan tombol `(-)` / `(+)` untuk menyesuaikan jumlah hari/minggu, lalu klik **Simpan** → otomatis tercatat ke `transaksi_kas` pada Pos Upah.

### E. Menu 5: Catatan (SOP Lapangan & Scan Tulisan Tangan)
- Menampung catatan teknis, aturan tukang, dan daftar spesifikasi material.
- **2 Cara Input:**
  1. **Tulis Manual:** Input Judul, pilih Pos Anggaran terkait (opsional), dan isi poin-poin checklist.
  2. **Foto → Generate Teks (AI Vision):** Ambil foto catatan kertas via kamera HP → kompres di browser → kirim ke Server Action (Gemini Flash Vision) → ekstrak menjadi Judul + poin teks rapi → tampilkan di editor agar bisa dikoreksi sebelum disimpan. Foto asli tersimpan di Vercel Blob.
- Fitur pencarian kata kunci, checklist interaktif (bisa dicentang jika sudah dikerjakan), dan tombol **[ Bagikan ke WhatsApp ]** untuk dikirim langsung ke Mandor.

### F. Menu 6: Admin / Master (Khusus Role `admin`)
- CRUD **Master Pos Anggaran**.
- CRUD **Master Jenis Upah / Tukang** (`hari`, `minggu`, `borongan`).
- Ekspor laporan rekap Kas & Anggaran ke CSV/Excel.

## 6. Skema Database Inti (`src/db/schema.ts`)
1. `users`: `id`, `username`, `nama`, `password_hash`, `role` (`'umum' | 'admin'`), `created_at`.
2. `pos_anggaran`: `id`, `kode`, `nama`, `budget_rencana` (bigint), `ikon`, `urutan`, `is_active`.
3. `rab_rincian_audit`: `id`, `pos_anggaran_id` (FK), `uraian`, `volume` (numeric), `satuan`, `harga_satuan` (bigint).
4. `master_jenis_upah`: `id`, `nama_peran`, `tarif_standar` (bigint), `satuan` (`'hari' | 'minggu' | 'borongan'`), `default_qty`, `is_active`.
5. `transaksi_kas`: `id`, `tanggal`, `tipe` (`'pemasukan' | 'pengeluaran'`), `pos_anggaran_id` (FK nullable), `nominal` (bigint), `uraian`, `toko_penerima`, `cara_bayar`, `foto_nota_url`, `created_by` (FK), `created_at`.
6. `catatan_proyek`: `id`, `judul`, `pos_anggaran_id` (FK nullable), `isi_checklist` (jsonb), `foto_asli_url` (nullable), `sumber` (`'manual' | 'scan_foto'`), `created_by` (FK), `created_at`, `updated_at`.