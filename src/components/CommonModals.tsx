'use client';

import { useState, useTransition } from 'react';
import { Trash2, X, Loader2 } from 'lucide-react';
import type { MasterJenisUpahRow, PosAnggaranRow } from '@/db/schema';
import {
  upsertJenisUpahAction,
  upsertPosAnggaranAction,
} from '@/app/actions/admin';
import { formatNumberInput, parseRupiahInput } from '@/lib/format';
import { AVAILABLE_POS_ICONS, PosIcon } from './PosIcon';

export function ModalDeleteConfirm({
  open,
  title,
  description,
  isPending,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  isPending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl animate-slide-up text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <Trash2 className="w-7 h-7" />
        </div>
        <div>
          <h3 className="text-xl font-extrabold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-600 mt-1.5">{description}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className="min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-700 font-bold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Ya, Hapus</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ModalPhotoViewer({
  url,
  title,
  onClose,
}: {
  url: string | null;
  title: string;
  onClose: () => void;
}) {
  if (!url) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white max-w-md w-full rounded-3xl overflow-hidden shadow-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 flex items-center justify-between border-b border-slate-100">
          <h4 className="font-bold text-slate-900 truncate pr-2">{title}</h4>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup foto"
            className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 bg-slate-50 flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={title}
            className="max-h-[65vh] rounded-2xl object-contain border border-slate-200"
          />
        </div>
      </div>
    </div>
  );
}

export function ModalAdminPos({
  open,
  editing,
  onClose,
  onSuccess,
  onError,
}: {
  open: boolean;
  editing: PosAnggaranRow | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [kode, setKode] = useState(editing?.kode ?? '');
  const [nama, setNama] = useState(editing?.nama ?? '');
  const [budgetText, setBudgetText] = useState(
    editing ? editing.budgetRencana.toLocaleString('id-ID') : ''
  );
  const [ikon, setIkon] = useState(editing?.ikon ?? 'folder');
  const [isPending, startTransition] = useTransition();

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const budgetRencana = parseRupiahInput(budgetText);
    if (!nama.trim() || budgetRencana <= 0) {
      onError('Nama pos dan budget rencana wajib diisi.');
      return;
    }

    startTransition(async () => {
      const res = await upsertPosAnggaranAction({
        id: editing?.id,
        kode: kode.trim() || undefined,
        nama: nama.trim(),
        budgetRencana,
        ikon,
      });
      if (res.ok) {
        onSuccess(res.message ?? 'Pos anggaran tersimpan.');
        onClose();
      } else {
        onError(res.error ?? 'Gagal menyimpan Pos Anggaran.');
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl animate-slide-up space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <h3 className="text-xl font-extrabold text-slate-900">
          {editing ? 'Ubah Pos Anggaran' : 'Tambah Pos Anggaran Baru'}
        </h3>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">
              Kode
            </label>
            <input
              type="text"
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="P11"
              className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 outline-none uppercase font-bold"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-bold text-slate-700 mb-1">
              Nama Pos
            </label>
            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Taman & Pagar Depan"
              className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">
            Budget Rencana (Rp)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={budgetText}
            onChange={(e) => setBudgetText(formatNumberInput(e.target.value))}
            placeholder="15.000.000"
            className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 outline-none font-bold tabular-nums"
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1.5">
            Pilih Ikon
          </label>
          <div className="grid grid-cols-4 gap-2">
            {AVAILABLE_POS_ICONS.map((ic) => (
              <button
                key={ic.value}
                type="button"
                onClick={() => setIkon(ic.value)}
                className={`min-h-[44px] px-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 cursor-pointer ${
                  ikon === ic.value
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <PosIcon name={ic.value} className="w-4 h-4" />
                <span className="truncate max-w-full">{ic.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-slate-100 font-bold text-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="min-h-[48px] rounded-xl bg-emerald-600 font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {isPending ? 'Menyimpan...' : 'Simpan Pos'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ModalAdminWage({
  open,
  editing,
  onClose,
  onSuccess,
  onError,
}: {
  open: boolean;
  editing: MasterJenisUpahRow | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [namaPeran, setNamaPeran] = useState(editing?.namaPeran ?? '');
  const [rateText, setRateText] = useState(
    editing ? editing.tarifStandar.toLocaleString('id-ID') : ''
  );
  const [satuan, setSatuan] = useState<'hari' | 'minggu' | 'borongan'>(
    editing?.satuan ?? 'hari'
  );
  const [defaultQty, setDefaultQty] = useState(
    String(editing?.defaultQty ?? 1)
  );
  const [isPending, startTransition] = useTransition();

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const tarifStandar = parseRupiahInput(rateText);
    if (!namaPeran.trim() || tarifStandar <= 0) {
      onError('Nama peran dan tarif standar wajib diisi.');
      return;
    }

    startTransition(async () => {
      const res = await upsertJenisUpahAction({
        id: editing?.id,
        namaPeran: namaPeran.trim(),
        tarifStandar,
        satuan,
        defaultQty: Number.parseInt(defaultQty, 10) || 1,
      });
      if (res.ok) {
        onSuccess(res.message ?? 'Jenis upah tersimpan.');
        onClose();
      } else {
        onError(res.error ?? 'Gagal menyimpan jenis upah.');
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl animate-slide-up space-y-4"
      >
        <h3 className="text-xl font-extrabold text-slate-900">
          {editing ? 'Ubah Jenis Upah / Tukang' : 'Tambah Jenis Upah / Tukang'}
        </h3>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">
            Nama Peran
          </label>
          <input
            type="text"
            value={namaPeran}
            onChange={(e) => setNamaPeran(e.target.value)}
            placeholder="Contoh: Tukang Listrik / Tukang Las"
            className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-1">
            Tarif Standar (Rp)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={rateText}
            onChange={(e) => setRateText(formatNumberInput(e.target.value))}
            placeholder="200.000"
            className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 outline-none font-bold tabular-nums"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">
              Satuan
            </label>
            <select
              value={satuan}
              onChange={(e) =>
                setSatuan(e.target.value as 'hari' | 'minggu' | 'borongan')
              }
              className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              <option value="hari">Per Hari (HOK)</option>
              <option value="minggu">Per Minggu</option>
              <option value="borongan">Borongan</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">
              Default Qty
            </label>
            <input
              type="number"
              min={0}
              value={defaultQty}
              onChange={(e) => setDefaultQty(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 outline-none font-bold tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-slate-100 font-bold text-slate-700 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="min-h-[48px] rounded-xl bg-emerald-600 font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {isPending ? 'Menyimpan...' : 'Simpan Upah'}
          </button>
        </div>
      </form>
    </div>
  );
}
