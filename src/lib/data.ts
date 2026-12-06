import { asc, desc } from 'drizzle-orm';
import { db } from '@/db';
import {
  catatanProyek,
  masterJenisUpah,
  posAnggaran,
  rabRincianAudit,
  transaksiKas,
} from '@/db/schema';

export async function getAppDashboardData() {
  const [posList, rincianList, wageList, transactions, notes] =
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
      db
        .select()
        .from(catatanProyek)
        .orderBy(desc(catatanProyek.createdAt), desc(catatanProyek.id)),
    ]);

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
