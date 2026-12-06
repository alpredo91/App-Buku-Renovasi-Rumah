'use server';

import { revalidatePath } from 'next/cache';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { masterJenisUpah, posAnggaran, transaksiKas } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { deleteBlobIfExists, uploadImageToBlob } from '@/lib/blob';
import { calculateWeeklyWages } from '@/lib/finance';

export interface ActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  error?: string;
  data?: T;
}

export async function createTransaksiKasAction(
  formData: FormData
): Promise<ActionResult> {
  try {
    const session = await requireSession();

    const tipeRaw = String(formData.get('tipe') ?? 'pengeluaran');
    const tipe = tipeRaw === 'pemasukan' ? 'pemasukan' : 'pengeluaran';
    const nominalRaw = String(formData.get('nominal') ?? '').replace(/\D/g, '');
    const nominal = Number.parseInt(nominalRaw, 10);

    if (!nominal || Number.isNaN(nominal) || nominal <= 0) {
      return { ok: false, error: 'Nominal uang harus lebih dari Rp 0.' };
    }

    const tanggalRaw = String(formData.get('tanggal') ?? '').trim();
    const tanggal =
      /^\d{4}-\d{2}-\d{2}$/.test(tanggalRaw)
        ? tanggalRaw
        : new Date().toISOString().slice(0, 10);

    const posIdRaw = String(formData.get('posAnggaranId') ?? '').trim();
    const posAnggaranId =
      tipe === 'pengeluaran' && posIdRaw
        ? Number.parseInt(posIdRaw, 10)
        : null;

    if (tipe === 'pengeluaran' && (!posAnggaranId || Number.isNaN(posAnggaranId))) {
      return { ok: false, error: 'Pilih Pos Anggaran untuk pengeluaran ini.' };
    }

    const uraianInput = String(formData.get('uraian') ?? '').trim();
    const tokoPenerima = String(formData.get('tokoPenerima') ?? '').trim();
    const caraBayar = String(formData.get('caraBayar') ?? 'Tunai').trim() || 'Tunai';

    let uraian = uraianInput;
    if (!uraian) {
      if (tipe === 'pemasukan') {
        uraian = 'Uang Masuk';
      } else if (posAnggaranId) {
        const [pos] = await db
          .select({ nama: posAnggaran.nama })
          .from(posAnggaran)
          .where(eq(posAnggaran.id, posAnggaranId))
          .limit(1);
        uraian = pos ? `Belanja ${pos.nama}` : 'Pengeluaran Renovasi';
      } else {
        uraian = 'Pengeluaran Renovasi';
      }
    }

    let fotoNotaUrl: string | null = null;
    const fotoFile = formData.get('fotoFile');
    if (fotoFile instanceof File && fotoFile.size > 0) {
      fotoNotaUrl = await uploadImageToBlob(fotoFile, 'nota');
    }

    await db.insert(transaksiKas).values({
      tanggal,
      tipe,
      posAnggaranId,
      nominal,
      uraian,
      tokoPenerima: tokoPenerima || (tipe === 'pemasukan' ? 'Sumber Dana' : 'Catatan Lapangan'),
      caraBayar,
      fotoNotaUrl,
      createdBy: session.userId,
    });

    revalidatePath('/');
    return { ok: true, message: 'Catatan kas berhasil disimpan!' };
  } catch (err) {
    console.error('createTransaksiKasAction error:', err);
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi kas.',
    };
  }
}

export async function deleteTransaksiKasAction(
  id: number
): Promise<ActionResult> {
  try {
    await requireSession();

    const [existing] = await db
      .select()
      .from(transaksiKas)
      .where(eq(transaksiKas.id, id))
      .limit(1);

    if (!existing) {
      return { ok: false, error: 'Catatan kas tidak ditemukan.' };
    }

    await db.delete(transaksiKas).where(eq(transaksiKas.id, id));
    await deleteBlobIfExists(existing.fotoNotaUrl);

    revalidatePath('/');
    return { ok: true, message: 'Catatan kas berhasil dihapus.' };
  } catch (err) {
    console.error('deleteTransaksiKasAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghapus catatan kas.',
    };
  }
}

export interface SaveGajiInput {
  tanggal?: string;
  caraBayar?: string;
  items: Array<{ wageId: number; qty: number }>;
}

export async function saveGajiMingguanAction(
  payload: SaveGajiInput
): Promise<ActionResult<{ total: number }>> {
  try {
    const session = await requireSession();

    const activeWages = await db
      .select()
      .from(masterJenisUpah)
      .where(eq(masterJenisUpah.isActive, true))
      .orderBy(asc(masterJenisUpah.id));

    const qtyMap = new Map<number, number>();
    for (const item of payload.items) {
      qtyMap.set(item.wageId, Math.max(0, Math.floor(item.qty)));
    }

    const calc = calculateWeeklyWages(
      activeWages.map((w) => ({
        id: w.id,
        namaPeran: w.namaPeran,
        tarifStandar: w.tarifStandar,
        satuan: w.satuan,
        qty: qtyMap.get(w.id) ?? 0,
        isActive: w.isActive,
      }))
    );

    if (calc.total <= 0 || calc.breakdown.length === 0) {
      return { ok: false, error: 'Jumlah gaji masih Rp 0.' };
    }

    const allPos = await db
      .select()
      .from(posAnggaran)
      .where(eq(posAnggaran.isActive, true))
      .orderBy(asc(posAnggaran.urutan));

    const posUpah =
      allPos.find((p) => p.kode === 'P09') ??
      allPos.find((p) => p.nama.toLowerCase().includes('upah')) ??
      allPos[0] ??
      null;

    const tanggal =
      payload.tanggal && /^\d{4}-\d{2}-\d{2}$/.test(payload.tanggal)
        ? payload.tanggal
        : new Date().toISOString().slice(0, 10);
    const caraBayar = payload.caraBayar?.trim() || 'Tunai';

    const rowsToInsert = calc.breakdown.map((b) => ({
      tanggal,
      tipe: 'pengeluaran' as const,
      posAnggaranId: posUpah ? posUpah.id : null,
      nominal: b.subtotal,
      uraian: `Gaji Sabtu: ${b.namaPeran} (${b.qty} ${b.satuan})`,
      tokoPenerima: 'Tim Tukang',
      caraBayar,
      fotoNotaUrl: null,
      createdBy: session.userId,
    }));

    await db.insert(transaksiKas).values(rowsToInsert);

    revalidatePath('/');
    return {
      ok: true,
      message: `Gaji Sabtu berhasil dicatat (${rowsToInsert.length} item).`,
      data: { total: calc.total },
    };
  } catch (err) {
    console.error('saveGajiMingguanAction error:', err);
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Gagal menyimpan gaji mingguan.',
    };
  }
}
