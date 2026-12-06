'use server';

import { GoogleGenAI, Type } from '@google/genai';
import { revalidatePath } from 'next/cache';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { catatanProyek, posAnggaran, type ChecklistItem } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { deleteBlobIfExists, uploadImageToBlob } from '@/lib/blob';

export interface ScanCatatanResult {
  ok: boolean;
  error?: string;
  data?: {
    judul: string;
    posId: number | null;
    items: string[];
    fotoAsliUrl: string;
  };
}

export async function scanCatatanFromImageAction(
  formData: FormData
): Promise<ScanCatatanResult> {
  try {
    await requireSession();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return {
        ok: false,
        error:
          'GEMINI_API_KEY belum disetel di .env.local. Tambahkan API key Gemini untuk memakai fitur Foto → Jadi Teks.',
      };
    }

    const fotoFile = formData.get('fotoFile');
    if (!(fotoFile instanceof File) || fotoFile.size === 0) {
      return { ok: false, error: 'Pilih atau ambil foto catatan terlebih dahulu.' };
    }

    // 1. Upload foto terkompresi ke Vercel Blob sebagai arsip foto asli
    const fotoAsliUrl = await uploadImageToBlob(fotoFile, 'catatan');

    // 2. Ambil daftar Pos Anggaran aktif untuk saran otomatis
    const posList = await db
      .select({
        id: posAnggaran.id,
        kode: posAnggaran.kode,
        nama: posAnggaran.nama,
      })
      .from(posAnggaran)
      .where(eq(posAnggaran.isActive, true))
      .orderBy(asc(posAnggaran.urutan));

    const posPromptList = posList
      .map((p) => `- ${p.kode}: ${p.nama}`)
      .join('\n');

    const bytes = await fotoFile.arrayBuffer();
    const base64Data = Buffer.from(bytes).toString('base64');

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                mimeType: fotoFile.type || 'image/jpeg',
                data: base64Data,
              },
            },
            {
              text: `Kamu adalah asisten mandor dan pemilik rumah untuk proyek renovasi rumah di Indonesia.
Baca foto catatan tulisan tangan, coretan lapangan, daftar belanja material, atau struk ini dengan teliti.
Ekstrak menjadi:
1. "judul": Judul singkat dan jelas dalam Bahasa Indonesia sehari-hari.
2. "posKode": Pilih SATU kode pos anggaran yang paling relevan dari daftar di bawah (atau null jika umum):
${posPromptList}
3. "items": Daftar poin checklist yang rapi, ringkas, dan mudah dibaca tukang/mandor.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            judul: { type: Type.STRING },
            posKode: { type: Type.STRING, nullable: true },
            items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['judul', 'items'],
        },
      },
    });

    const rawText = response.text ?? '';
    const parsed = JSON.parse(rawText) as {
      judul?: string;
      posKode?: string | null;
      items?: string[];
    };

    const matchedPos = parsed.posKode
      ? posList.find(
          (p) => p.kode.toUpperCase() === parsed.posKode?.toUpperCase()
        )
      : undefined;

    const cleanItems = (parsed.items ?? [])
      .map((item) => item.trim())
      .filter(Boolean);

    return {
      ok: true,
      data: {
        judul:
          parsed.judul?.trim() || 'Catatan Lapangan (Hasil Scan Foto)',
        posId: matchedPos ? matchedPos.id : null,
        items:
          cleanItems.length > 0
            ? cleanItems
            : ['Periksa ulang detail catatan dari foto'],
        fotoAsliUrl,
      },
    };
  } catch (err) {
    console.error('scanCatatanFromImageAction error:', err);
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Gagal membaca foto catatan dengan AI Vision.',
    };
  }
}

export async function createCatatanAction(payload: {
  judul: string;
  posAnggaranId: number | null;
  items: string[];
  fotoAsliUrl?: string | null;
  sumber: 'manual' | 'scan_foto';
}) {
  try {
    const session = await requireSession();
    const judul = payload.judul.trim();
    const checklist: ChecklistItem[] = payload.items
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text) => ({ text, done: false }));

    if (!judul || checklist.length === 0) {
      return { ok: false, error: 'Judul dan minimal 1 poin catatan wajib diisi.' };
    }

    await db.insert(catatanProyek).values({
      judul,
      posAnggaranId: payload.posAnggaranId,
      isiChecklist: checklist,
      fotoAsliUrl: payload.fotoAsliUrl ?? null,
      sumber: payload.sumber,
      createdBy: session.userId,
    });

    revalidatePath('/');
    return { ok: true, message: 'Catatan lapangan berhasil disimpan!' };
  } catch (err) {
    console.error('createCatatanAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menyimpan catatan.',
    };
  }
}

export async function toggleCatatanItemAction(
  noteId: number,
  itemIndex: number
) {
  try {
    await requireSession();

    const [note] = await db
      .select()
      .from(catatanProyek)
      .where(eq(catatanProyek.id, noteId))
      .limit(1);

    if (!note) {
      return { ok: false, error: 'Catatan tidak ditemukan.' };
    }

    const updated = note.isiChecklist.map((item, idx) =>
      idx === itemIndex ? { ...item, done: !item.done } : item
    );

    await db
      .update(catatanProyek)
      .set({
        isiChecklist: updated,
        updatedAt: new Date(),
      })
      .where(eq(catatanProyek.id, noteId));

    revalidatePath('/');
    return { ok: true };
  } catch (err) {
    console.error('toggleCatatanItemAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memperbarui checklist.',
    };
  }
}

export async function deleteCatatanAction(noteId: number) {
  try {
    await requireSession();

    const [note] = await db
      .select()
      .from(catatanProyek)
      .where(eq(catatanProyek.id, noteId))
      .limit(1);

    if (!note) {
      return { ok: false, error: 'Catatan tidak ditemukan.' };
    }

    await db.delete(catatanProyek).where(eq(catatanProyek.id, noteId));
    await deleteBlobIfExists(note.fotoAsliUrl);

    revalidatePath('/');
    return { ok: true, message: 'Catatan lapangan dihapus.' };
  } catch (err) {
    console.error('deleteCatatanAction error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghapus catatan.',
    };
  }
}
