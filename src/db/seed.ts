import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL ?? process.env.DATABASE_URL_POOLED;
if (!connectionString) {
  throw new Error('DATABASE_URL belum disetel di .env.local');
}

const sql = neon(connectionString);
const db = drizzle(sql, { schema });

interface SeedPos {
  kode: string;
  nama: string;
  budgetRencana: number;
  ikon: string;
  urutan: number;
  rincian: Array<{
    uraian: string;
    volume: string;
    satuan: string;
    hargaSatuan: number;
  }>;
}

const SEED_POS: SeedPos[] = [
  {
    kode: 'P01',
    nama: 'Persiapan & Bongkar',
    budgetRencana: 10_500_000,
    ikon: 'hammer',
    urutan: 1,
    rincian: [
      { uraian: 'Bongkar bangunan lama', volume: '48.00', satuan: 'm²', hargaSatuan: 125_000 },
      { uraian: 'Buang puing bangunan', volume: '6.00', satuan: 'rit', hargaSatuan: 500_000 },
      { uraian: 'Bouwplank & terpal proyek', volume: '1.00', satuan: 'paket', hargaSatuan: 1_500_000 },
    ],
  },
  {
    kode: 'P02',
    nama: 'Pondasi & Cor Struktur',
    budgetRencana: 76_130_000,
    ikon: 'layers',
    urutan: 2,
    rincian: [
      { uraian: 'Pondasi cakar ayam', volume: '12.00', satuan: 'titik', hargaSatuan: 1_450_000 },
      { uraian: 'Sloof & kolom struktur utama', volume: '42.00', satuan: 'm1', hargaSatuan: 520_000 },
      { uraian: 'Cor dak Lantai 2 & tangga beton', volume: '40.00', satuan: 'm²', hargaSatuan: 922_250 },
    ],
  },
  {
    kode: 'P03',
    nama: 'Dinding & Plester',
    budgetRencana: 46_685_000,
    ikon: 'brick-wall',
    urutan: 3,
    rincian: [
      { uraian: 'Pasang dinding Hebel', volume: '195.00', satuan: 'm²', hargaSatuan: 125_000 },
      { uraian: 'Plester & acian dinding', volume: '380.00', satuan: 'm²', hargaSatuan: 52_000 },
      { uraian: 'Meja dapur cor beton', volume: '3.00', satuan: 'm1', hargaSatuan: 850_000 },
    ],
  },
  {
    kode: 'P04',
    nama: 'Atap & Plafon',
    budgetRencana: 30_010_000,
    ikon: 'home',
    urutan: 4,
    rincian: [
      { uraian: 'Rangka atap baja ringan', volume: '42.00', satuan: 'm²', hargaSatuan: 315_000 },
      { uraian: 'Kanopi area jemur', volume: '14.00', satuan: 'm²', hargaSatuan: 450_000 },
      { uraian: 'Plafon gypsum & list', volume: '74.00', satuan: 'm²', hargaSatuan: 141_622 },
    ],
  },
  {
    kode: 'P05',
    nama: 'Keramik & Lantai',
    budgetRencana: 18_250_000,
    ikon: 'grid-2x2',
    urutan: 5,
    rincian: [
      { uraian: 'Granit 60x60 lantai utama', volume: '72.00', satuan: 'm²', hargaSatuan: 165_000 },
      { uraian: 'Keramik anti-slip teras & KM', volume: '22.00', satuan: 'm²', hargaSatuan: 135_000 },
      { uraian: 'Keramik dinding kamar mandi', volume: '32.00', satuan: 'm²', hargaSatuan: 106_250 },
    ],
  },
  {
    kode: 'P06',
    nama: 'Pintu, Jendela & Railing',
    budgetRencana: 23_850_000,
    ikon: 'door-open',
    urutan: 6,
    rincian: [
      { uraian: 'Pintu utama kayu kamper & 4 pintu kamar', volume: '5.00', satuan: 'unit', hargaSatuan: 2_350_000 },
      { uraian: '2 Pintu KM UPVC & 7 jendela aluminium', volume: '9.00', satuan: 'unit', hargaSatuan: 900_000 },
      { uraian: 'Railing tangga besi hollow', volume: '10.00', satuan: 'm1', hargaSatuan: 400_000 },
    ],
  },
  {
    kode: 'P07',
    nama: 'Listrik, Air & Kamar Mandi',
    budgetRencana: 26_360_000,
    ikon: 'zap',
    urutan: 7,
    rincian: [
      { uraian: 'Kabel SNI, pipa conduit & 22 lampu LED', volume: '1.00', satuan: 'paket', hargaSatuan: 9_860_000 },
      { uraian: 'Pipa air, toren 1000L & pompa air', volume: '1.00', satuan: 'paket', hargaSatuan: 8_500_000 },
      { uraian: '2 Kloset duduk, sanitair & biofilter', volume: '1.00', satuan: 'paket', hargaSatuan: 8_000_000 },
    ],
  },
  {
    kode: 'P08',
    nama: 'Cat & Anti Bocor',
    budgetRencana: 15_670_000,
    ikon: 'paint-roller',
    urutan: 8,
    rincian: [
      { uraian: 'Cat dinding interior', volume: '260.00', satuan: 'm²', hargaSatuan: 26_000 },
      { uraian: 'Cat dinding eksterior tahan cuaca', volume: '150.00', satuan: 'm²', hargaSatuan: 36_000 },
      { uraian: 'Waterproofing dak & kamar mandi', volume: '30.00', satuan: 'm²', hargaSatuan: 117_000 },
    ],
  },
  {
    kode: 'P09',
    nama: 'Upah Tukang & Mandor',
    budgetRencana: 79_520_000,
    ikon: 'hard-hat',
    urutan: 9,
    rincian: [
      { uraian: 'Tukang harian standar', volume: '224.00', satuan: 'hari', hargaSatuan: 175_000 },
      { uraian: 'Kenek / kuli harian', volume: '180.00', satuan: 'hari', hargaSatuan: 135_000 },
      { uraian: 'Mandor mingguan proyek', volume: '12.80', satuan: 'minggu', hargaSatuan: 1_250_000 },
    ],
  },
  {
    kode: 'P10',
    nama: 'Konsumsi, Alat & Cadangan',
    budgetRencana: 36_940_000,
    ikon: 'coffee',
    urutan: 10,
    rincian: [
      { uraian: 'Kopi, gorengan harian & makan cor', volume: '1.00', satuan: 'paket', hargaSatuan: 6_440_000 },
      { uraian: 'Sewa molen & steger perancah', volume: '1.00', satuan: 'paket', hargaSatuan: 6_500_000 },
      { uraian: 'Dana cadangan tak terduga proyek', volume: '1.00', satuan: 'paket', hargaSatuan: 24_000_000 },
    ],
  },
];

const SEED_WAGES = [
  { kode: 'W01', namaPeran: 'Tukang Batu', tarifStandar: 175_000, satuan: 'hari' as const, defaultQty: 12, isActive: true },
  { kode: 'W02', namaPeran: 'Kenek / Kuli', tarifStandar: 135_000, satuan: 'hari' as const, defaultQty: 12, isActive: true },
  { kode: 'W03', namaPeran: 'Mandor Proyek', tarifStandar: 1_250_000, satuan: 'minggu' as const, defaultQty: 1, isActive: true },
];

const SEED_TRANSACTIONS = [
  { kode: 'T01', tanggal: '2026-09-01', tipe: 'pemasukan' as const, posKode: null, nominal: 100_000_000, uraian: 'Transfer Modal Renovasi Tahap 1', tokoPenerima: 'Rekening Tabungan', caraBayar: 'Transfer' },
  { kode: 'T02', tanggal: '2026-09-05', tipe: 'pengeluaran' as const, posKode: 'P01', nominal: 1_750_000, uraian: 'Bongkar Bangunan Awal & Buang Puing', tokoPenerima: 'Pak Slamet', caraBayar: 'Tunai' },
  { kode: 'T03', tanggal: '2026-09-12', tipe: 'pengeluaran' as const, posKode: 'P10', nominal: 7_300_000, uraian: 'Kopi, Gorengan Harian, Makan Siang Cor & Sewa Molen', tokoPenerima: 'Warung & Sewa Alat', caraBayar: 'Tunai' },
  { kode: 'T04', tanggal: '2026-09-20', tipe: 'pengeluaran' as const, posKode: 'P02', nominal: 42_400_000, uraian: 'Semen, Besi 12mm/8mm, Pasir & Batu Split', tokoPenerima: 'TB Sumber Rejeki', caraBayar: 'Transfer' },
  { kode: 'T05', tanggal: '2026-10-05', tipe: 'pengeluaran' as const, posKode: 'P02', nominal: 33_000_000, uraian: 'Cor Dak Lantai 2 Ready Mix & Tangga Beton', tokoPenerima: 'Jayamix Beton', caraBayar: 'Transfer' },
  { kode: 'T06', tanggal: '2026-10-15', tipe: 'pengeluaran' as const, posKode: 'P09', nominal: 65_860_000, uraian: 'Rekap Gaji Tukang, Kenek & Mandor (Minggu 1–14)', tokoPenerima: 'Pak Mandor', caraBayar: 'Tunai' },
  { kode: 'T07', tanggal: '2026-10-20', tipe: 'pemasukan' as const, posKode: null, nominal: 120_000_000, uraian: 'Transfer Modal Renovasi Tahap 2', tokoPenerima: 'Rekening Tabungan', caraBayar: 'Transfer' },
  { kode: 'T08', tanggal: '2026-10-28', tipe: 'pengeluaran' as const, posKode: 'P03', nominal: 45_500_000, uraian: 'Hebel 195m², Semen Mortar, Pasir & Meja Dapur', tokoPenerima: 'TB Sumber Rejeki', caraBayar: 'Transfer' },
  { kode: 'T09', tanggal: '2026-11-04', tipe: 'pengeluaran' as const, posKode: 'P04', nominal: 29_600_000, uraian: 'Baja Ringan, Kanopi Jemur & Plafon Gypsum', tokoPenerima: 'Jaya Truss', caraBayar: 'Transfer' },
  { kode: 'T10', tanggal: '2026-11-10', tipe: 'pengeluaran' as const, posKode: 'P07', nominal: 21_170_000, uraian: 'Kabel SNI, Pipa Conduit, Toren 1000L & 2 Kloset', tokoPenerima: 'TB Sumber Rejeki', caraBayar: 'Transfer' },
  { kode: 'T11', tanggal: '2026-11-15', tipe: 'pengeluaran' as const, posKode: 'P05', nominal: 6_300_000, uraian: 'Keramik Kamar Mandi & Teras Anti-Slip', tokoPenerima: 'Mitra10', caraBayar: 'Debit' },
  { kode: 'T12', tanggal: '2026-11-18', tipe: 'pengeluaran' as const, posKode: 'P06', nominal: 23_850_000, uraian: 'Pintu Kamper, Jendela Aluminium & Railing Tangga', tokoPenerima: 'Bengkel Kayu & Las', caraBayar: 'Transfer' },
  { kode: 'T13', tanggal: '2026-11-20', tipe: 'pemasukan' as const, posKode: null, nominal: 135_000_000, uraian: 'Transfer Modal Renovasi Tahap 3', tokoPenerima: 'Rekening Tabungan', caraBayar: 'Transfer' },
  { kode: 'T14', tanggal: '2026-11-25', tipe: 'pengeluaran' as const, posKode: 'P08', nominal: 15_400_000, uraian: 'Cat Interior, Eksterior & Anti Bocor Dak', tokoPenerima: 'Toko Cat Warna', caraBayar: 'Transfer' },
  { kode: 'T15', tanggal: '2026-11-28', tipe: 'pengeluaran' as const, posKode: 'P09', nominal: 4_970_000, uraian: 'Gaji Minggu 15 (12 Tukang Batu, 12 Kenek, 1 Mandor)', tokoPenerima: 'Pak Mandor', caraBayar: 'Tunai' },
  { kode: 'T16', tanggal: '2026-12-01', tipe: 'pengeluaran' as const, posKode: 'P07', nominal: 4_850_000, uraian: 'Tambah Daya Listrik PLN ke 2200 VA', tokoPenerima: 'PLN Mobile', caraBayar: 'Transfer' },
  { kode: 'T17', tanggal: '2026-12-03', tipe: 'pengeluaran' as const, posKode: 'P05', nominal: 12_250_000, uraian: 'Belanja Granit 60x60 & Lem Keramik (Nota #042)', tokoPenerima: 'Depo Bangunan', caraBayar: 'Transfer' },
  { kode: 'T18', tanggal: '2026-12-05', tipe: 'pengeluaran' as const, posKode: 'P09', nominal: 4_970_000, uraian: 'Gaji Minggu 16 (12 Tukang Batu, 12 Kenek, 1 Mandor)', tokoPenerima: 'Pak Mandor', caraBayar: 'Tunai' },
];

const SEED_NOTES = [
  {
    kode: 'N01',
    judul: 'Rumus Saklar, Kabel Listrik & Openingan',
    posKode: 'P07',
    sumber: 'scan_foto' as const,
    isiChecklist: [
      { text: 'Saklar pakai Gang Frame / Inbow Multi (jarak sama, lurus, rata dinding)', done: false },
      { text: 'Tinggi saklar ± 110–120 cm (sejajar gagang pintu)', done: false },
      { text: 'Jarak saklar ± 15 cm dari kusen (di sisi gagang, bukan sisi engsel)', done: false },
      { text: 'Stop kontak ± 30 cm dari lantai', done: false },
      { text: 'Pipa conduit untuk kabel listrik agar aman dari tikus & mudah diganti', done: true },
      { text: 'Openingan jendela & pintu pakai corner bead', done: false },
    ],
  },
  {
    kode: 'N02',
    judul: 'Aturan Pipa Pembuangan, Plint, AC & Waterproofing',
    posKode: 'P05',
    sumber: 'scan_foto' as const,
    isiChecklist: [
      { text: 'Pipa talang, kamar mandi & wastafel JANGAN dijadikan satu (agar air selokan tidak naik ke wastafel)', done: true },
      { text: 'Jarak AC dari plafon 15 cm', done: false },
      { text: 'Sisakan 10–12 cm bawah tidak diplester untuk plint lantai (agar plint rata tembok)', done: false },
      { text: 'Beri tali air di atas plint lantai', done: false },
      { text: 'Lapisi lantai kamar mandi dengan waterproofing sebelum keramik', done: false },
      { text: 'Waterproofing tembok kamar mandi naik 30 cm, area shower 1,8 m', done: false },
      { text: 'Solasi kertas sekitar keramik sebelum nat agar nat tidak mengotori keramik', done: false },
    ],
  },
  {
    kode: 'N03',
    judul: 'Daftar Material Sanitary, Plester & Kelistrikan',
    posKode: 'P07',
    sumber: 'scan_foto' as const,
    isiChecklist: [
      { text: 'Sanitary: P-Trap Rucika untuk sink', done: false },
      { text: 'Plester: Mesh Roll (anti retak rambut), TG 301, Skimwall', done: false },
      { text: 'Plester kering disiram dulu dengan campuran air + TG 301 + Skimwall', done: false },
      { text: 'Kelistrikan: Pipa conduit, saklar & stop kontak, T-dus kabel cabang', done: true },
      { text: 'Kabel tembaga murni 99,9% SNI & insulation pipe untuk jalur AC', done: false },
    ],
  },
];

async function seed() {
  console.log('Memulai seeding database Buku Renovasi Rumah...');

  // 1. Seed Users (idempotent via onConflictDoUpdate on username)
  const adminHash = await bcrypt.hash('admin1234', 10);
  const umumHash = await bcrypt.hash('renovasi123', 10);

  const [adminUser] = await db
    .insert(schema.users)
    .values({
      username: 'admin',
      nama: 'Admin Proyek',
      passwordHash: adminHash,
      role: 'admin',
    })
    .onConflictDoUpdate({
      target: schema.users.username,
      set: { nama: 'Admin Proyek', passwordHash: adminHash, role: 'admin' },
    })
    .returning();

  const [umumUser] = await db
    .insert(schema.users)
    .values({
      username: 'umum',
      nama: 'Pemilik Rumah',
      passwordHash: umumHash,
      role: 'umum',
    })
    .onConflictDoUpdate({
      target: schema.users.username,
      set: { nama: 'Pemilik Rumah', passwordHash: umumHash, role: 'umum' },
    })
    .returning();

  console.log(`Users siap: ${adminUser.username}, ${umumUser.username}`);

  // 2. Seed Pos Anggaran + Rincian Audit
  const posMap = new Map<string, number>();

  for (const pos of SEED_POS) {
    const [row] = await db
      .insert(schema.posAnggaran)
      .values({
        kode: pos.kode,
        nama: pos.nama,
        budgetRencana: pos.budgetRencana,
        ikon: pos.ikon,
        urutan: pos.urutan,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: schema.posAnggaran.kode,
        set: {
          nama: pos.nama,
          budgetRencana: pos.budgetRencana,
          ikon: pos.ikon,
          urutan: pos.urutan,
          isActive: true,
        },
      })
      .returning();

    posMap.set(pos.kode, row.id);

    // Idempotent rincian audit: hanya insert jika pos belum punya rincian
    const existingRincian = await db
      .select({ id: schema.rabRincianAudit.id })
      .from(schema.rabRincianAudit)
      .where(eq(schema.rabRincianAudit.posAnggaranId, row.id));

    if (existingRincian.length === 0) {
      await db.insert(schema.rabRincianAudit).values(
        pos.rincian.map((r) => ({
          posAnggaranId: row.id,
          uraian: r.uraian,
          volume: r.volume,
          satuan: r.satuan,
          hargaSatuan: r.hargaSatuan,
        }))
      );
    }
  }

  console.log(`Pos Anggaran (${SEED_POS.length}) & Rincian Audit siap.`);

  // 3. Seed Master Jenis Upah
  for (const wage of SEED_WAGES) {
    await db
      .insert(schema.masterJenisUpah)
      .values(wage)
      .onConflictDoUpdate({
        target: schema.masterJenisUpah.kode,
        set: {
          namaPeran: wage.namaPeran,
          tarifStandar: wage.tarifStandar,
          satuan: wage.satuan,
          defaultQty: wage.defaultQty,
          isActive: wage.isActive,
        },
      });
  }

  console.log(`Master Jenis Upah (${SEED_WAGES.length}) siap.`);

  // 4. Seed Transaksi Kas
  for (const tx of SEED_TRANSACTIONS) {
    const posId = tx.posKode ? posMap.get(tx.posKode) ?? null : null;
    await db
      .insert(schema.transaksiKas)
      .values({
        kode: tx.kode,
        tanggal: tx.tanggal,
        tipe: tx.tipe,
        posAnggaranId: posId,
        nominal: tx.nominal,
        uraian: tx.uraian,
        tokoPenerima: tx.tokoPenerima,
        caraBayar: tx.caraBayar,
        fotoNotaUrl: null,
        createdBy: umumUser.id,
      })
      .onConflictDoUpdate({
        target: schema.transaksiKas.kode,
        set: {
          tanggal: tx.tanggal,
          tipe: tx.tipe,
          posAnggaranId: posId,
          nominal: tx.nominal,
          uraian: tx.uraian,
          tokoPenerima: tx.tokoPenerima,
          caraBayar: tx.caraBayar,
        },
      });
  }

  console.log(`Transaksi Kas (${SEED_TRANSACTIONS.length}) siap.`);

  // 5. Seed Catatan Proyek
  for (const note of SEED_NOTES) {
    const posId = note.posKode ? posMap.get(note.posKode) ?? null : null;
    await db
      .insert(schema.catatanProyek)
      .values({
        kode: note.kode,
        judul: note.judul,
        posAnggaranId: posId,
        isiChecklist: note.isiChecklist,
        fotoAsliUrl: null,
        sumber: note.sumber,
        createdBy: umumUser.id,
      })
      .onConflictDoUpdate({
        target: schema.catatanProyek.kode,
        set: {
          judul: note.judul,
          posAnggaranId: posId,
          isiChecklist: note.isiChecklist,
          sumber: note.sumber,
        },
      });
  }

  console.log(`Catatan Proyek (${SEED_NOTES.length}) siap.`);
  console.log('Seeding selesai dengan sukses!');
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Gagal melakukan seeding:', err);
    process.exit(1);
  });
