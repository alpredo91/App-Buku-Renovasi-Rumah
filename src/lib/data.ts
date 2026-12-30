import { asc, desc } from 'drizzle-orm';
import { db } from '@/db';
import {
  catatanProyek,
  masterJenisUpah,
  posAnggaran,
  rabRincianAudit,
  transaksiItem,
  transaksiKas,
  type TransaksiItemRow,
} from '@/db/schema';

export async function getAppDashboardData() {
  const [posList, rincianList, wageList, transactionsRaw, itemList, notes] =
    await Promise.all([
      db
        .select()
        .from(posAnggaran)
        .orderBy(asc(posAnggaran.urutan), asc(posAnggaran.id)),
      db.select().from(rabRincianAudit).orderBy(asc(rabRincianAudit.id)),
      db.select().from(masterJenisUpah).orderBy(asc(masterJenisUpah.id)),
      db
        .select()
        .from(transaksiKas)
        .orderBy(desc(transaksiKas.tanggal), desc(transaksiKas.id)),
      db.select().from(transaksiItem).orderBy(asc(transaksiItem.id)),
      db
        .select()
        .from(catatanProyek)
        .orderBy(desc(catatanProyek.createdAt), desc(catatanProyek.id)),
    ]);

  const itemsByTxId = new Map<number, TransaksiItemRow[]>();
  for (const item of itemList) {
    const arr = itemsByTxId.get(item.transaksiKasId) ?? [];
    arr.push(item);
    itemsByTxId.set(item.transaksiKasId, arr);
  }

  const transactions = transactionsRaw.map((tx) => ({
    ...tx,
    items: itemsByTxId.get(tx.id) ?? [],
  }));

  return {
    posList,
    rincianList,
    wageList,
    transactions,
    notes: notes.map((n) => ({
      ...n,
      createdAtIso: n.createdAt.toISOString().slice(0, 10),
    })),
  };
}

export type AppDashboardData = Awaited<ReturnType<typeof getAppDashboardData>>;
