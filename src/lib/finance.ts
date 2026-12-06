import { formatRupiah } from './format';

export type BudgetStatus = 'Aman' | 'Hampir Habis' | 'Lewat Rencana';

export interface PosBudgetInput {
  id: number;
  kode: string;
  nama: string;
  budgetRencana: number;
  isActive?: boolean;
}

export interface CashTransactionInput {
  id: number;
  tanggal: string;
  tipe: 'pemasukan' | 'pengeluaran';
  posAnggaranId: number | null;
  nominal: number;
}

export interface CashSummary {
  totalRab: number;
  totalMasuk: number;
  totalKeluar: number;
  sisaSaldoKas: number;
  sisaRab: number;
  persentaseRab: number;
  spentByPos: Record<number, number>;
}

export interface PosRealization {
  id: number;
  kode: string;
  nama: string;
  budgetRencana: number;
  terpakai: number;
  selisih: number;
  persentase: number;
  status: BudgetStatus;
  pesan: string;
}

export interface WageItemInput {
  id: number;
  namaPeran: string;
  tarifStandar: number;
  satuan: 'hari' | 'minggu' | 'borongan';
  qty: number;
  isActive?: boolean;
}

export interface WageCalculationResult {
  total: number;
  rincianTeks: string;
  breakdown: Array<{
    id: number;
    namaPeran: string;
    qty: number;
    tarifStandar: number;
    satuan: 'hari' | 'minggu' | 'borongan';
    subtotal: number;
  }>;
}

/**
 * Menghitung ringkasan total RAB, pemasukan, pengeluaran, sisa saldo kas, dan realisasi per pos.
 */
export function calculateCashSummary(
  posList: PosBudgetInput[],
  transactions: CashTransactionInput[]
): CashSummary {
  const spentByPos: Record<number, number> = {};
  let totalRab = 0;

  for (const pos of posList) {
    if (pos.isActive === false) continue;
    totalRab += pos.budgetRencana;
    spentByPos[pos.id] = 0;
  }

  let totalMasuk = 0;
  let totalKeluar = 0;

  for (const tx of transactions) {
    if (tx.tipe === 'pemasukan') {
      totalMasuk += tx.nominal;
    } else {
      totalKeluar += tx.nominal;
      if (tx.posAnggaranId !== null) {
        spentByPos[tx.posAnggaranId] =
          (spentByPos[tx.posAnggaranId] ?? 0) + tx.nominal;
      }
    }
  }

  const sisaSaldoKas = totalMasuk - totalKeluar;
  const sisaRab = totalRab - totalKeluar;
  const persentaseRab =
    totalRab > 0 ? Math.round((totalKeluar / totalRab) * 100) : 0;

  return {
    totalRab,
    totalMasuk,
    totalKeluar,
    sisaSaldoKas,
    sisaRab,
    persentaseRab,
    spentByPos,
  };
}

/**
 * Menghitung saldo berjalan kronologis untuk setiap transaksi kas.
 */
export function calculateRunningBalances<T extends CashTransactionInput>(
  transactions: T[]
): Array<T & { saldoBerjalan: number }> {
  const chronological = [...transactions].sort((a, b) => {
    const dateDiff = a.tanggal.localeCompare(b.tanggal);
    if (dateDiff !== 0) return dateDiff;
    return a.id - b.id;
  });

  let running = 0;
  return chronological.map((tx) => {
    running += tx.tipe === 'pemasukan' ? tx.nominal : -tx.nominal;
    return {
      ...tx,
      saldoBerjalan: running,
    };
  });
}

/**
 * Mengevaluasi status dan sisa/selisih satu Pos Anggaran.
 */
export function evaluatePosRealization(
  pos: PosBudgetInput,
  terpakai: number
): PosRealization {
  const selisih = pos.budgetRencana - terpakai;
  const ratio =
    pos.budgetRencana > 0
      ? terpakai / pos.budgetRencana
      : terpakai > 0
        ? Number.POSITIVE_INFINITY
        : 0;
  const persentase =
    pos.budgetRencana > 0
      ? Math.round((terpakai / pos.budgetRencana) * 100)
      : terpakai > 0
        ? 100
        : 0;

  let status: BudgetStatus = 'Aman';
  let pesan = `Sisa ${formatRupiah(selisih)}`;

  if (terpakai > pos.budgetRencana) {
    status = 'Lewat Rencana';
    pesan = `Melebihi rencana ${formatRupiah(Math.abs(selisih))}`;
  } else if (ratio >= 0.9) {
    status = 'Hampir Habis';
    pesan =
      selisih === 0 && pos.budgetRencana > 0
        ? 'Pas sesuai rencana (Sisa Rp 0)'
        : `Sisa ${formatRupiah(selisih)}`;
  }

  return {
    id: pos.id,
    kode: pos.kode,
    nama: pos.nama,
    budgetRencana: pos.budgetRencana,
    terpakai,
    selisih,
    persentase,
    status,
    pesan,
  };
}

/**
 * Menghitung total Gaji Sabtu secara dinamis dari daftar Master Jenis Upah aktif.
 */
export function calculateWeeklyWages(
  items: WageItemInput[]
): WageCalculationResult {
  const breakdown: WageCalculationResult['breakdown'] = [];
  let total = 0;

  for (const item of items) {
    if (item.isActive === false) continue;
    const safeQty = Math.max(0, Math.floor(item.qty));
    if (safeQty === 0) continue;

    const subtotal = item.tarifStandar * safeQty;
    total += subtotal;
    breakdown.push({
      id: item.id,
      namaPeran: item.namaPeran,
      qty: safeQty,
      tarifStandar: item.tarifStandar,
      satuan: item.satuan,
      subtotal,
    });
  }

  const rincianTeks =
    breakdown.length > 0
      ? breakdown.map((b) => `${b.qty} ${b.namaPeran}`).join(', ')
      : 'Belum ada yang dipilih';

  return {
    total,
    rincianTeks,
    breakdown,
  };
}
