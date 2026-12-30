import {
  pgTable,
  serial,
  text,
  bigint,
  integer,
  boolean,
  numeric,
  date,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';

export interface ChecklistItem {
  text: string;
  done: boolean;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  nama: text('nama').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['umum', 'admin'] })
    .notNull()
    .default('umum'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const posAnggaran = pgTable('pos_anggaran', {
  id: serial('id').primaryKey(),
  kode: text('kode').notNull().unique(),
  nama: text('nama').notNull(),
  budgetRencana: bigint('budget_rencana', { mode: 'number' }).notNull(),
  ikon: text('ikon').notNull().default('folder'),
  urutan: integer('urutan').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
});

export const rabRincianAudit = pgTable('rab_rincian_audit', {
  id: serial('id').primaryKey(),
  posAnggaranId: integer('pos_anggaran_id')
    .notNull()
    .references(() => posAnggaran.id, { onDelete: 'cascade' }),
  uraian: text('uraian').notNull(),
  volume: numeric('volume', { precision: 12, scale: 2 }).notNull().default('1'),
  satuan: text('satuan').notNull().default('paket'),
  hargaSatuan: bigint('harga_satuan', { mode: 'number' }).notNull().default(0),
});

export const masterJenisUpah = pgTable('master_jenis_upah', {
  id: serial('id').primaryKey(),
  kode: text('kode').unique(),
  namaPeran: text('nama_peran').notNull(),
  tarifStandar: bigint('tarif_standar', { mode: 'number' }).notNull(),
  satuan: text('satuan', { enum: ['hari', 'minggu', 'borongan'] })
    .notNull()
    .default('hari'),
  defaultQty: integer('default_qty').notNull().default(1),
  isActive: boolean('is_active').notNull().default(true),
});

export const transaksiKas = pgTable('transaksi_kas', {
  id: serial('id').primaryKey(),
  kode: text('kode').unique(),
  tanggal: date('tanggal', { mode: 'string' }).notNull(),
  tipe: text('tipe', { enum: ['pemasukan', 'pengeluaran'] }).notNull(),
  posAnggaranId: integer('pos_anggaran_id').references(() => posAnggaran.id, {
    onDelete: 'set null',
  }),
  nominal: bigint('nominal', { mode: 'number' }).notNull(),
  uraian: text('uraian').notNull(),
  tokoPenerima: text('toko_penerima').notNull().default(''),
  caraBayar: text('cara_bayar').notNull().default('Tunai'),
  fotoNotaUrl: text('foto_nota_url'),
  createdBy: integer('created_by').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const transaksiItem = pgTable('transaksi_item', {
  id: serial('id').primaryKey(),
  transaksiKasId: integer('transaksi_kas_id')
    .notNull()
    .references(() => transaksiKas.id, { onDelete: 'cascade' }),
  namaBarang: text('nama_barang').notNull(),
  qty: numeric('qty', { precision: 12, scale: 2 }).notNull().default('1'),
  satuan: text('satuan').notNull().default('pcs'),
  hargaSatuan: bigint('harga_satuan', { mode: 'number' }).notNull(),
  subtotal: bigint('subtotal', { mode: 'number' }).notNull(),
});

export const catatanProyek = pgTable('catatan_proyek', {
  id: serial('id').primaryKey(),
  kode: text('kode').unique(),
  judul: text('judul').notNull(),
  posAnggaranId: integer('pos_anggaran_id').references(() => posAnggaran.id, {
    onDelete: 'set null',
  }),
  isiChecklist: jsonb('isi_checklist')
    .$type<ChecklistItem[]>()
    .notNull()
    .default([]),
  fotoAsliUrl: text('foto_asli_url'),
  sumber: text('sumber', { enum: ['manual', 'scan_foto'] })
    .notNull()
    .default('manual'),
  createdBy: integer('created_by').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type PosAnggaranRow = typeof posAnggaran.$inferSelect;
export type RabRincianAuditRow = typeof rabRincianAudit.$inferSelect;
export type MasterJenisUpahRow = typeof masterJenisUpah.$inferSelect;
export type TransaksiKasRow = typeof transaksiKas.$inferSelect;
export type TransaksiItemRow = typeof transaksiItem.$inferSelect;
export type CatatanProyekRow = typeof catatanProyek.$inferSelect;
