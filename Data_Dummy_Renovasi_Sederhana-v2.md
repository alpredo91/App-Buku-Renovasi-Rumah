# Data Dummy Renovasi Rumah — Versi Sederhana (4 Sheet)

Dokumen ini berisi data dummy yang sudah disederhanakan sesuai konsep terbaru. Anda bisa langsung menyalin tabel di bawah ke **Microsoft Excel / Google Sheets** atau menggunakannya sebagai referensi `src/db/seed.ts`.

---

## Sheet 1: `Pos_Anggaran` (Total Rencana RAB: Rp 363.915.000)

| Kode | Nama Pos | Budget Rencana (Rp) | Rincian Estimasi Awal (Layer Audit) |
| :---- | :---- | ----: | :---- |
| P01 | Persiapan & Bongkar | 10.500.000 | Bongkar bangunan lama 48 m², buang puing 6 rit, bouwplank & terpal |
| P02 | Pondasi & Cor Struktur | 76.130.000 | Cakar ayam 12 titik, sloof 42 m1, kolom utama, cor dak Lantai 2 (40 m²), tangga beton |
| P03 | Dinding & Plester | 46.685.000 | Pasang Hebel 195 m², plester & acian 380 m², meja dapur cor 3 m1 |
| P04 | Atap & Plafon | 30.010.000 | Rangka baja ringan 42 m², kanopi jemur 14 m², plafon gypsum 74 m² |
| P05 | Keramik & Lantai | 18.250.000 | Granit 60x60 72 m² @165rb, keramik anti-slip 22 m², keramik dinding KM 32 m² |
| P06 | Pintu, Jendela & Railing | 23.850.000 | Pintu utama kamper, 4 pintu kamar, 2 pintu KM UPVC, 7 jendela aluminium, railing tangga 10 m |
| P07 | Listrik, Air & Kamar Mandi | 26.360.000 | Kabel SNI, pipa conduit, 22 lampu LED, pipa air, toren 1000L, pompa, 2 kloset, biofilter |
| P08 | Cat & Anti Bocor | 15.670.000 | Cat interior 260 m², cat eksterior 150 m², waterproofing dak & kamar mandi 30 m² |
| P09 | Upah Tukang & Mandor | 79.520.000 | Tukang harian @175rb, Kenek @135rb, Mandor mingguan @1,25jt |
| P10 | Konsumsi, Alat & Cadangan | 36.940.000 | Kopi & gorengan harian, sewa molen & steger, dana cadangan Rp 24.000.000 |

---

## Sheet 2: `Master_Jenis_Upah` (Dikelola Admin)

| ID | Nama Peran | Tarif Standar (Rp) | Satuan | Default Qty | Status |
| :---- | :---- | ----: | :---- | ----: | :---- |
| W01 | Tukang Batu | 175.000 | hari | 12 | Aktif |
| W02 | Kenek / Kuli | 135.000 | hari | 12 | Aktif |
| W03 | Mandor Proyek | 1.250.000 | minggu | 1 | Aktif |

---

## Sheet 3: `Kas_Harian`

*(Ringkasan: Total Masuk Rp 355.000.000 \| Total Keluar Rp 319.170.000 \| Sisa Kas Rp 35.830.000)*

| ID | Tanggal | Tipe | Kode Pos | Nominal (Rp) | Uraian / Catatan | Toko / Penerima | Cara Bayar |
| :---- | :---- | :---- | :---- | ----: | :---- | :---- | :---- |
| T01 | 2026-09-01 | pemasukan | \- | 100.000.000 | Transfer Modal Renovasi Tahap 1 | Rekening Tabungan | Transfer |
| T02 | 2026-09-05 | pengeluaran | P01 | 1.750.000 | Bongkar Bangunan Awal & Buang Puing | Pak Slamet | Tunai |
| T03 | 2026-09-12 | pengeluaran | P10 | 7.300.000 | Kopi, Gorengan Harian, Makan Siang Cor & Sewa Molen | Warung & Sewa Alat | Tunai |
| T04 | 2026-09-20 | pengeluaran | P02 | 42.400.000 | Semen, Besi 12mm/8mm, Pasir & Batu Split | TB Sumber Rejeki | Transfer |
| T05 | 2026-10-05 | pengeluaran | P02 | 33.000.000 | Cor Dak Lantai 2 Ready Mix & Tangga Beton | Jayamix Beton | Transfer |
| T06 | 2026-10-15 | pengeluaran | P09 | 65.860.000 | Rekap Gaji Tukang, Kenek & Mandor (Minggu 1–14) | Pak Mandor | Tunai |
| T07 | 2026-10-20 | pemasukan | \- | 120.000.000 | Transfer Modal Renovasi Tahap 2 | Rekening Tabungan | Transfer |
| T08 | 2026-10-28 | pengeluaran | P03 | 45.500.000 | Hebel 195m², Semen Mortar, Pasir & Meja Dapur | TB Sumber Rejeki | Transfer |
| T09 | 2026-11-04 | pengeluaran | P04 | 29.600.000 | Baja Ringan, Kanopi Jemur & Plafon Gypsum | Jaya Truss | Transfer |
| T10 | 2026-11-10 | pengeluaran | P07 | 21.170.000 | Kabel SNI, Pipa Conduit, Toren 1000L & 2 Kloset | TB Sumber Rejeki | Transfer |
| T11 | 2026-11-15 | pengeluaran | P05 | 6.300.000 | Keramik Kamar Mandi & Teras Anti-Slip | Mitra10 | Debit |
| T12 | 2026-11-18 | pengeluaran | P06 | 23.850.000 | Pintu Kamper, Jendela Aluminium & Railing Tangga | Bengkel Kayu & Las | Transfer |
| T13 | 2026-11-20 | pemasukan | \- | 135.000.000 | Transfer Modal Renovasi Tahap 3 | Rekening Tabungan | Transfer |
| T14 | 2026-11-25 | pengeluaran | P08 | 15.400.000 | Cat Interior, Eksterior & Anti Bocor Dak | Toko Cat Warna | Transfer |
| T15 | 2026-11-28 | pengeluaran | P09 | 4.970.000 | Gaji Minggu 15 (12 Tukang Batu, 12 Kenek, 1 Mandor) | Pak Mandor | Tunai |
| T16 | 2026-12-01 | pengeluaran | P07 | 4.850.000 | Tambah Daya Listrik PLN ke 2200 VA | PLN Mobile | Transfer |
| T17 | 2026-12-03 | pengeluaran | P05 | 12.250.000 | Belanja Granit 60x60 & Lem Keramik (Nota \#042) | Depo Bangunan | Transfer |
| T18 | 2026-12-05 | pengeluaran | P09 | 4.970.000 | Gaji Minggu 16 (12 Tukang Batu, 12 Kenek, 1 Mandor) | Pak Mandor | Tunai |

---

## Sheet 4: `Catatan_Proyek` (Hasil Transkripsi 3 Foto Tulisan Tangan)

| ID | Tanggal | Judul Catatan | Kode Pos | Sumber | Isi Poin Checklist |
| :---- | :---- | :---- | :---- | :---- | :---- |
| N01 | 2026-12-06 | Rumus Saklar, Kabel Listrik & Openingan | P07 | scan\_foto | 1\) Saklar pakai Gang Frame/Inbow Multi; 2\) Tinggi ±110-120 cm sejajar gagang pintu; 3\) Jarak ±15 cm dari kusen sisi gagang; 4\) Stop kontak ±30 cm dari lantai; 5\) Pipa conduit untuk kabel listrik; 6\) Openingan jendela & pintu pakai corner bead |
| N02 | 2026-12-06 | Aturan Pipa Pembuangan, Plint, AC & Waterproofing | P05 | scan\_foto | 1\) Pipa talang, KM & wastafel jangan dijadikan satu; 2\) Jarak AC dari plafon 15 cm; 3\) Sisakan 10-12 cm bawah tidak diplester untuk plint lantai; 4\) Beri tali air di atas plint; 5\) Waterproofing lantai KM sebelum keramik; 6\) Waterproofing tembok naik 30 cm, area shower 1,8 m; 7\) Solasi kertas sekitar keramik sebelum nat |
| N03 | 2026-12-06 | Daftar Material Sanitary, Plester & Kelistrikan | P07 | scan\_foto | 1\) Sanitary: P-Trap Rucika untuk sink; 2\) Plester: Mesh Roll, TG 301, Skimwall; 3\) Plester kering disiram campuran air \+ TG 301 \+ Skimwall; 4\) Kelistrikan: Pipa conduit, saklar & stop kontak, T-dus kabel cabang, kabel tembaga murni 99,9% SNI, insulation pipe jalur AC |

&nbsp;