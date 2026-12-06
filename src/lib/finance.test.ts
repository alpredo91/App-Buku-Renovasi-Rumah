import { describe, it, expect } from 'vitest';
import {
  calculateCashSummary,
  calculateRunningBalances,
  evaluatePosRealization,
  calculateWeeklyWages,
  type PosBudgetInput,
  type CashTransactionInput,
} from './finance';

const SAMPLE_POS: PosBudgetInput[] = [
  { id: 1, kode: 'P01', nama: 'Persiapan & Bongkar', budgetRencana: 10_500_000, isActive: true },
  { id: 5, kode: 'P05', nama: 'Keramik & Lantai', budgetRencana: 18_250_000, isActive: true },
  { id: 6, kode: 'P06', nama: 'Pintu, Jendela & Railing', budgetRencana: 23_850_000, isActive: true },
  { id: 9, kode: 'P09', nama: 'Upah Tukang & Mandor', budgetRencana: 79_520_000, isActive: true },
  { id: 99, kode: 'P99', nama: 'Pos Nonaktif', budgetRencana: 5_000_000, isActive: false },
];

const SAMPLE_TX: CashTransactionInput[] = [
  { id: 1, tanggal: '2026-09-01', tipe: 'pemasukan', posAnggaranId: null, nominal: 100_000_000 },
  { id: 2, tanggal: '2026-09-05', tipe: 'pengeluaran', posAnggaranId: 1, nominal: 1_750_000 },
  { id: 3, tanggal: '2026-11-15', tipe: 'pengeluaran', posAnggaranId: 5, nominal: 6_300_000 },
  { id: 4, tanggal: '2026-11-18', tipe: 'pengeluaran', posAnggaranId: 6, nominal: 23_850_000 },
  { id: 5, tanggal: '2026-12-03', tipe: 'pengeluaran', posAnggaranId: 5, nominal: 12_250_000 },
];

describe('calculateCashSummary', () => {
  it('menghitung total RAB aktif, pemasukan, pengeluaran, dan sisa saldo kas dengan presisi integer', () => {
    const summary = calculateCashSummary(SAMPLE_POS, SAMPLE_TX);

    expect(summary.totalRab).toBe(132_120_000);
    expect(summary.totalMasuk).toBe(100_000_000);
    expect(summary.totalKeluar).toBe(44_150_000);
    expect(summary.sisaSaldoKas).toBe(55_850_000);
    expect(summary.sisaRab).toBe(87_970_000);
    expect(summary.persentaseRab).toBe(33);
    expect(summary.spentByPos[1]).toBe(1_750_000);
    expect(summary.spentByPos[5]).toBe(18_550_000);
    expect(summary.spentByPos[6]).toBe(23_850_000);
  });

  it('menghasilkan nilai 0 yang aman saat data transaksi dan pos kosong', () => {
    const summary = calculateCashSummary([], []);
    expect(summary.totalRab).toBe(0);
    expect(summary.totalMasuk).toBe(0);
    expect(summary.totalKeluar).toBe(0);
    expect(summary.sisaSaldoKas).toBe(0);
    expect(summary.persentaseRab).toBe(0);
  });
});

describe('calculateRunningBalances', () => {
  it('mengurutkan transaksi secara kronologis dan menghitung saldo berjalan per mutasi', () => {
    const unordered: CashTransactionInput[] = [
      { id: 3, tanggal: '2026-09-05', tipe: 'pengeluaran', posAnggaranId: 1, nominal: 2_000_000 },
      { id: 1, tanggal: '2026-09-01', tipe: 'pemasukan', posAnggaranId: null, nominal: 50_000_000 },
      { id: 2, tanggal: '2026-09-05', tipe: 'pemasukan', posAnggaranId: null, nominal: 10_000_000 },
    ];

    const withBalance = calculateRunningBalances(unordered);

    expect(withBalance.map((t) => t.id)).toEqual([1, 2, 3]);
    expect(withBalance.map((t) => t.saldoBerjalan)).toEqual([
      50_000_000,
      60_000_000,
      58_000_000,
    ]);
  });
});

describe('evaluatePosRealization', () => {
  it('menandai Aman jika pemakaian di bawah 90%', () => {
    const res = evaluatePosRealization(SAMPLE_POS[0], 1_750_000);
    expect(res.status).toBe('Aman');
    expect(res.selisih).toBe(8_750_000);
    expect(res.pesan).toContain('Sisa Rp');
  });

  it('menandai Hampir Habis jika pemakaian >= 90% dan <= 100%', () => {
    const res90 = evaluatePosRealization(
      { id: 10, kode: 'P10', nama: 'Test 90%', budgetRencana: 10_000_000 },
      9_000_000
    );
    expect(res90.status).toBe('Hampir Habis');
    expect(res90.persentase).toBe(90);

    const res100 = evaluatePosRealization(SAMPLE_POS[2], 23_850_000);
    expect(res100.status).toBe('Hampir Habis');
    expect(res100.pesan).toBe('Pas sesuai rencana (Sisa Rp 0)');
  });

  it('menandai Lewat Rencana jika pemakaian > 100%', () => {
    const res = evaluatePosRealization(SAMPLE_POS[1], 18_550_000);
    expect(res.status).toBe('Lewat Rencana');
    expect(res.selisih).toBe(-300_000);
    expect(res.pesan).toContain('Melebihi rencana');
    expect(res.pesan).toContain('300.000');
  });
});

describe('calculateWeeklyWages', () => {
  it('menghitung total Gaji Sabtu sesuai data dummy (12 Tukang, 12 Kenek, 1 Mandor = Rp 4.970.000)', () => {
    const result = calculateWeeklyWages([
      { id: 1, namaPeran: 'Tukang Batu', tarifStandar: 175_000, satuan: 'hari', qty: 12, isActive: true },
      { id: 2, namaPeran: 'Kenek / Kuli', tarifStandar: 135_000, satuan: 'hari', qty: 12, isActive: true },
      { id: 3, namaPeran: 'Mandor Proyek', tarifStandar: 1_250_000, satuan: 'minggu', qty: 1, isActive: true },
      { id: 4, namaPeran: 'Tukang Las (Nonaktif)', tarifStandar: 200_000, satuan: 'hari', qty: 5, isActive: false },
    ]);

    expect(result.total).toBe(4_970_000);
    expect(result.breakdown).toHaveLength(3);
    expect(result.rincianTeks).toBe('12 Tukang Batu, 12 Kenek / Kuli, 1 Mandor Proyek');
  });

  it('mengabaikan qty <= 0 dan peran nonaktif', () => {
    const result = calculateWeeklyWages([
      { id: 1, namaPeran: 'Tukang Batu', tarifStandar: 175_000, satuan: 'hari', qty: 0, isActive: true },
      { id: 2, namaPeran: 'Kenek / Kuli', tarifStandar: 135_000, satuan: 'hari', qty: -2, isActive: true },
    ]);

    expect(result.total).toBe(0);
    expect(result.breakdown).toHaveLength(0);
    expect(result.rincianTeks).toBe('Belum ada yang dipilih');
  });
});
