'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  masterJenisUpah,
  posAnggaran,
  rabRincianAudit,
} from '@/db/schema';
import { requireAdmin } from '@/lib/auth';

export async function upsertPosAnggaranAction(payload: {
  id?: number;
  kode?: string;
  nama: string;
  budgetRencana: number;
  ikon?: string;
  urutan?: number;
  isActive?: boolean;
}) {
  try {
    await requireAdmin();

    const nama = payload.nama.trim();
    const budgetRencana = Math.round(payload.budgetRencana);
    if (!nama || budgetRencana <= 0) {
      return {
        ok: false,
        error: 'Nama pos dan budget rencana (> Rp 0) wajib diisi.',
      };
    }

    if (payload.id) {
      await db
        .update(posAnggaran)
        .set({
          nama,
          budgetRencana,
          ikon: payload.ikon?.trim() || 'folder',
          ...(payload.kode ? { kode: payload.kode.trim().toUpperCase() } : {}),
          ...(typeof payload.urutan === 'number' ? { urutan: payload.urutan } : {}),
          ...(typeof payload.isActive === 'boolean'
            ? { isActive: payload.isActive }
            : {}),
        })
        .where(eq(posAnggaran.id, payload.id));

      revalidatePath('/');
      return { ok: true, message: `Pos "${nama}" diperbarui.` };
    }

    const existing = await db.select().from(posAnggaran);
    const nextNum = existing.length + 1;
    const kode =
      payload.kode?.trim().toUpperCase() ||
      `P${String(nextNum).padStart(2, '0')}`;

    const [created] = await db
      .insert(posAnggaran)
      .values({
        kode,
        nama,
        budgetRencana,
        ikon: payload.ikon?.trim() || 'folder',
        urutan: payload.urutan ?? nextNum,
        isActive: true,
      })
      .returning();

    await db.insert(rabRincianAudit).values({
      posAnggaranId: created.id,
      uraian: `Estimasi awal ${nama}`,
      volume: '1.00',
      satuan: 'paket',
      hargaSatuan: budgetRencana,
    });

    revalidatePath('/');
    return { ok: true, message: `Pos "${nama}" berhasil ditambahkan!` };
  } catch (err) {
    console.error('upsertPosAnggaranAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menyimpan Pos Anggaran.',
    };
  }
}

export async function deletePosAnggaranAction(id: number) {
  try {
    await requireAdmin();
    await db.delete(posAnggaran).where(eq(posAnggaran.id, id));
    revalidatePath('/');
    return { ok: true, message: 'Pos anggaran dihapus.' };
  } catch (err) {
    console.error('deletePosAnggaranAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghapus Pos Anggaran.',
    };
  }
}

export async function addRabRincianAction(payload: {
  posAnggaranId: number;
  uraian: string;
  volume: string;
  satuan: string;
  hargaSatuan: number;
}) {
  try {
    await requireAdmin();
    const uraian = payload.uraian.trim();
    if (!uraian) {
      return { ok: false, error: 'Uraian rincian wajib diisi.' };
    }
    const volNum = Number.parseFloat(payload.volume.replace(',', '.'));
    const safeVol = Number.isNaN(volNum) || volNum <= 0 ? '1.00' : volNum.toFixed(2);

    await db.insert(rabRincianAudit).values({
      posAnggaranId: payload.posAnggaranId,
      uraian,
      volume: safeVol,
      satuan: payload.satuan.trim() || 'paket',
      hargaSatuan: Math.max(0, Math.round(payload.hargaSatuan)),
    });

    revalidatePath('/');
    return { ok: true, message: 'Rincian audit ditambahkan.' };
  } catch (err) {
    console.error('addRabRincianAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menambah rincian.',
    };
  }
}

export async function deleteRabRincianAction(id: number) {
  try {
    await requireAdmin();
    await db.delete(rabRincianAudit).where(eq(rabRincianAudit.id, id));
    revalidatePath('/');
    return { ok: true, message: 'Rincian audit dihapus.' };
  } catch (err) {
    console.error('deleteRabRincianAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghapus rincian.',
    };
  }
}

export async function upsertJenisUpahAction(payload: {
  id?: number;
  namaPeran: string;
  tarifStandar: number;
  satuan: 'hari' | 'minggu' | 'borongan';
  defaultQty?: number;
  isActive?: boolean;
}) {
  try {
    await requireAdmin();

    const namaPeran = payload.namaPeran.trim();
    const tarifStandar = Math.round(payload.tarifStandar);
    if (!namaPeran || tarifStandar <= 0) {
      return {
        ok: false,
        error: 'Nama peran dan tarif standar (> Rp 0) wajib diisi.',
      };
    }

    if (payload.id) {
      await db
        .update(masterJenisUpah)
        .set({
          namaPeran,
          tarifStandar,
          satuan: payload.satuan,
          defaultQty: Math.max(0, Math.floor(payload.defaultQty ?? 1)),
          ...(typeof payload.isActive === 'boolean'
            ? { isActive: payload.isActive }
            : {}),
        })
        .where(eq(masterJenisUpah.id, payload.id));

      revalidatePath('/');
      return { ok: true, message: `Jenis upah "${namaPeran}" diperbarui.` };
    }

    const existing = await db.select().from(masterJenisUpah);
    const kode = `W${String(existing.length + 1).padStart(2, '0')}`;

    await db.insert(masterJenisUpah).values({
      kode,
      namaPeran,
      tarifStandar,
      satuan: payload.satuan,
      defaultQty: Math.max(0, Math.floor(payload.defaultQty ?? 1)),
      isActive: true,
    });

    revalidatePath('/');
    return { ok: true, message: `Jenis upah "${namaPeran}" ditambahkan!` };
  } catch (err) {
    console.error('upsertJenisUpahAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menyimpan jenis upah.',
    };
  }
}

export async function deleteJenisUpahAction(id: number) {
  try {
    await requireAdmin();
    await db.delete(masterJenisUpah).where(eq(masterJenisUpah.id, id));
    revalidatePath('/');
    return { ok: true, message: 'Jenis upah dihapus.' };
  } catch (err) {
    console.error('deleteJenisUpahAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghapus jenis upah.',
    };
  }
}
