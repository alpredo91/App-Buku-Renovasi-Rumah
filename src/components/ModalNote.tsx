'use client';

import { useState, useTransition } from 'react';
import {
  X,
  NotebookPen,
  Camera,
  Save,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { PosAnggaranRow } from '@/db/schema';
import {
  createCatatanAction,
  scanCatatanFromImageAction,
} from '@/app/actions/catatan';
import { compressImageForUpload } from '@/lib/image-compression';

interface ModalNoteProps {
  open: boolean;
  mode: 'manual' | 'scan';
  posList: PosAnggaranRow[];
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function ModalNote({
  open,
  mode,
  posList,
  onClose,
  onSuccess,
  onError,
}: ModalNoteProps) {
  const [judul, setJudul] = useState('');
  const [posId, setPosId] = useState<string>('');
  const [content, setContent] = useState('');
  const [fotoAsliUrl, setFotoAsliUrl] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<string>(
    'AI akan otomatis membaca tulisan tangan menjadi poin rapi yang bisa diedit.'
  );
  const [scanning, setScanning] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (!open) return null;

  async function handleScanPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanning(true);
    setScanStatus('⏳ Mengompres foto & membaca tulisan tangan dengan AI Vision...');
    try {
      const compressed = await compressImageForUpload(file);
      const fd = new FormData();
      fd.set('fotoFile', compressed);

      const res = await scanCatatanFromImageAction(fd);
      if (res.ok && res.data) {
        setJudul(res.data.judul);
        setPosId(res.data.posId ? String(res.data.posId) : '');
        setContent(res.data.items.join('\n'));
        setFotoAsliUrl(res.data.fotoAsliUrl);
        setScanStatus(
          '✅ Berhasil dibaca! Silakan koreksi teks di bawah jika perlu, lalu klik Simpan.'
        );
      } else {
        setScanStatus(
          `⚠️ ${res.error ?? 'Gagal membaca foto. Anda tetap bisa mengetik manual di bawah.'}`
        );
      }
    } catch {
      setScanStatus('⚠️ Gagal memproses foto. Coba ulangi atau ketik manual.');
    } finally {
      setScanning(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (!judul.trim() || lines.length === 0) {
      onError('Judul dan isi catatan (minimal 1 baris) wajib diisi.');
      return;
    }

    startTransition(async () => {
      const res = await createCatatanAction({
        judul: judul.trim(),
        posAnggaranId: posId ? Number.parseInt(posId, 10) : null,
        items: lines,
        fotoAsliUrl,
        sumber: mode === 'scan' || fotoAsliUrl ? 'scan_foto' : 'manual',
      });

      if (res.ok) {
        setJudul('');
        setPosId('');
        setContent('');
        setFotoAsliUrl(null);
        setScanStatus(
          'AI akan otomatis membaca tulisan tangan menjadi poin rapi yang bisa diedit.'
        );
        onSuccess(res.message ?? 'Catatan lapangan berhasil disimpan!');
        onClose();
      } else {
        onError(res.error ?? 'Gagal menyimpan catatan.');
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-slide-up"
      >
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 bg-indigo-50">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <NotebookPen className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                {mode === 'scan'
                  ? 'Foto Kertas → Jadi Teks'
                  : 'Tulis Catatan Manual'}
              </h3>
              <p className="text-xs text-slate-600">
                Bisa ketik manual atau foto kertas tulisan tangan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal catatan"
            className="w-11 h-11 rounded-full bg-white flex items-center justify-center text-slate-600 border border-slate-200 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {mode === 'scan' && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 border-2 border-dashed border-indigo-300 space-y-3">
              <label className="w-full min-h-[52px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleScanPhoto}
                  disabled={scanning}
                />
                {scanning ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Membaca dengan Gemini AI...</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-5 h-5" />
                    <span>Pilih / Foto Catatan Kertas</span>
                    <Sparkles className="w-4 h-4" />
                  </>
                )}
              </label>
              <p className="text-xs text-indigo-900 text-center font-medium">
                {scanStatus}
              </p>
              {fotoAsliUrl && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-indigo-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={fotoAsliUrl}
                    alt="Foto Asli Catatan"
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200"
                  />
                  <span className="text-xs font-bold text-indigo-800">
                    Foto asli tersimpan di arsip catatan
                  </span>
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="note-title"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              Judul Catatan
            </label>
            <input
              id="note-title"
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Misal: Aturan Pasang Keramik Kamar Mandi"
              className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-300 focus:border-indigo-500 outline-none text-base font-semibold"
            />
          </div>

          <div>
            <label
              htmlFor="note-pos"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              Terkait Pos Anggaran (Opsional)
            </label>
            <select
              id="note-pos"
              value={posId}
              onChange={(e) => setPosId(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-300 bg-white font-semibold text-base text-slate-700 outline-none"
            >
              <option value="">Umum / Tanpa Pos Khusus</option>
              {posList
                .filter((p) => p.isActive)
                .map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.kode} - {p.nama}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="note-content"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              Isi Poin Catatan (1 baris = 1 poin checklist)
            </label>
            <textarea
              id="note-content"
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                'Ketik poin catatan di sini...\nContoh:\nJarak AC dari plafon 15 cm\nBeri tali air di atas plint lantai'
              }
              className="w-full p-4 rounded-2xl border border-slate-300 focus:border-indigo-500 outline-none text-base leading-relaxed"
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white">
          <button
            type="submit"
            disabled={isPending || scanning}
            className="w-full min-h-[56px] rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-lg flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            {isPending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            <span>{isPending ? 'Menyimpan...' : 'Simpan Catatan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
