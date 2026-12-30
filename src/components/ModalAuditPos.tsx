'use client';

import { useState, useTransition } from 'react';
import { X, CheckCircle2, Camera, Plus, Trash2 } from 'lucide-react';
import type {
  PosAnggaranRow,
  RabRincianAuditRow,
  TransaksiItemRow,
  TransaksiKasRow,
} from '@/db/schema';
import { evaluatePosRealization } from '@/lib/finance';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import {
  addRabRincianAction,
  deleteRabRincianAction,
} from '@/app/actions/admin';

interface ModalAuditPosProps {
  pos: PosAnggaranRow | null;
  spent: number;
  transactions: (TransaksiKasRow & { items?: TransaksiItemRow[] })[];
  rincianList: RabRincianAuditRow[];
  isAdmin: boolean;
  onClose: () => void;
  onViewPhoto: (url: string, title: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ModalAuditPos({
  pos,
  spent,
  transactions,
  rincianList,
  isAdmin,
  onClose,
  onViewPhoto,
  onNotify,
}: ModalAuditPosProps) {
  const [activeTab, setActiveTab] = useState<'riwayat' | 'rincian'>('riwayat');
  const [uraian, setUraian] = useState('');
  const [volume, setVolume] = useState('1');
  const [satuan, setSatuan] = useState('paket');
  const [hargaSatuan, setHargaSatuan] = useState('');
  const [isPending, startTransition] = useTransition();

  if (!pos) return null;

  const realization = evaluatePosRealization(pos, spent);
  const posTxs = transactions.filter(
    (t) => t.posAnggaranId === pos.id && t.tipe === 'pengeluaran'
  );
  const posRincian = rincianList.filter((r) => r.posAnggaranId === pos.id);

  function handleAddRincian(e: React.FormEvent) {
    e.preventDefault();
    if (!pos) return;
    const harga = Number.parseInt(hargaSatuan.replace(/\D/g, ''), 10) || 0;
    startTransition(async () => {
      const res = await addRabRincianAction({
        posAnggaranId: pos.id,
        uraian,
        volume,
        satuan,
        hargaSatuan: harga,
      });
      if (res.ok) {
        setUraian('');
        setVolume('1');
        setSatuan('paket');
        setHargaSatuan('');
        onNotify(res.message ?? 'Rincian ditambahkan.');
      } else {
        onNotify(res.error ?? 'Gagal menambah rincian.', true);
      }
    });
  }

  function handleDeleteRincian(id: number) {
    startTransition(async () => {
      const res = await deleteRabRincianAction(id);
      if (res.ok) {
        onNotify(res.message ?? 'Rincian dihapus.');
      } else {
        onNotify(res.error ?? 'Gagal menghapus rincian.', true);
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
              {pos.kode}
            </span>
            <h3 className="text-xl font-extrabold text-slate-900 mt-1.5">
              {pos.nama}
            </h3>
            <p
              className={`text-sm font-bold mt-1 tabular-nums ${
                realization.status === 'Lewat Rencana'
                  ? 'text-rose-600'
                  : realization.status === 'Hampir Habis'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {realization.pesan}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup audit pos"
            className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-100 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-slate-500 font-medium">Rencana Awal</p>
            <p className="text-base font-extrabold text-slate-900 tabular-nums">
              {formatRupiah(pos.budgetRencana)}
            </p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Sudah Terpakai</p>
            <p className="text-base font-extrabold text-slate-900 tabular-nums">
              {formatRupiah(spent)}
            </p>
          </div>
        </div>

        <div className="px-5 pt-3 flex gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('riwayat')}
            className={`flex-1 pb-3 text-sm sm:text-base font-bold border-b-2 cursor-pointer ${
              activeTab === 'riwayat'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500'
            }`}
          >
            Riwayat Belanja ({posTxs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rincian')}
            className={`flex-1 pb-3 text-sm sm:text-base font-bold border-b-2 cursor-pointer ${
              activeTab === 'rincian'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500'
            }`}
          >
            Rincian Estimasi ({posRincian.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === 'riwayat' ? (
            <div className="space-y-3">
              {posTxs.length === 0 ? (
                <p className="text-slate-500 text-base text-center py-6">
                  Belum ada belanja untuk pos ini.
                </p>
              ) : (
                posTxs.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-base">
                        {t.uraian}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatTanggalIndo(t.tanggal)} •{' '}
                        {t.tokoPenerima || '-'} • {t.caraBayar}
                      </p>
                      {t.items && t.items.length > 0 && (
                        <ul className="mt-2 space-y-1 border-t border-slate-200 pt-2">
                          {t.items.map((item) => (
                            <li
                              key={item.id}
                              className="text-xs text-slate-700 flex items-center justify-between gap-2"
                            >
                              <span className="truncate">
                                • {item.namaBarang} ({item.qty} {item.satuan} @{' '}
                                {formatRupiah(item.hargaSatuan)})
                              </span>
                              <span className="font-semibold tabular-nums shrink-0">
                                {formatRupiah(item.subtotal)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <p className="font-extrabold text-rose-600 tabular-nums text-sm sm:text-base">
                        -{formatRupiah(t.nominal)}
                      </p>
                      {t.fotoNotaUrl && (
                        <button
                          type="button"
                          onClick={() => onViewPhoto(t.fotoNotaUrl!, t.uraian)}
                          aria-label="Lihat foto nota"
                          className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {posRincian.length === 0 ? (
                <p className="text-slate-500 text-base text-center py-4">
                  Belum ada rincian estimasi awal.
                </p>
              ) : (
                posRincian.map((r) => {
                  const vol = Number.parseFloat(r.volume) || 0;
                  const sub = Math.round(vol * r.hargaSatuan);
                  return (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-white flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-base font-semibold text-slate-900">
                            {r.uraian}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                            {vol.toLocaleString('id-ID')} {r.satuan} ×{' '}
                            {formatRupiah(r.hargaSatuan)} ={' '}
                            <strong className="text-slate-700">
                              {formatRupiah(sub)}
                            </strong>
                          </p>
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDeleteRincian(r.id)}
                          aria-label="Hapus rincian estimasi"
                          className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}

              {isAdmin && (
                <form
                  onSubmit={handleAddRincian}
                  className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <p className="text-sm font-extrabold text-slate-800">
                    Tambah Rincian Estimasi (Admin)
                  </p>
                  <input
                    type="text"
                    required
                    value={uraian}
                    onChange={(e) => setUraian(e.target.value)}
                    placeholder="Uraian pekerjaan / material"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm outline-none"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={volume}
                      onChange={(e) => setVolume(e.target.value)}
                      placeholder="Vol (48)"
                      className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm tabular-nums outline-none"
                    />
                    <input
                      type="text"
                      value={satuan}
                      onChange={(e) => setSatuan(e.target.value)}
                      placeholder="Satuan (m²)"
                      className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm outline-none"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={hargaSatuan}
                      onChange={(e) => setHargaSatuan(e.target.value)}
                      placeholder="Harga (Rp)"
                      className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm tabular-nums outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Baris Estimasi</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
