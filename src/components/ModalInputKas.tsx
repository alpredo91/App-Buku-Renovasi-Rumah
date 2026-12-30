'use client';

import { useEffect, useState, useTransition } from 'react';
import {
  X,
  MinusCircle,
  PlusCircle,
  Camera,
  Trash2,
  Save,
  Loader2,
} from 'lucide-react';
import type { PosAnggaranRow } from '@/db/schema';
import {
  createTransaksiKasAction,
  updateTransaksiKasAction,
} from '@/app/actions/kas';
import { compressImageForUpload } from '@/lib/image-compression';
import { formatNumberInput, parseRupiahInput } from '@/lib/format';
import { PosIcon } from './PosIcon';

export interface EditingTransaksiKas {
  id: number;
  tipe: 'pengeluaran' | 'pemasukan';
  nominal: number;
  tanggal: string;
  posAnggaranId: number | null;
  uraian: string;
  tokoPenerima: string;
  caraBayar: string;
  fotoNotaUrl: string | null;
  items?: Array<{
    namaBarang: string;
    qty: string;
    satuan: string;
    hargaSatuan: number;
    subtotal: number;
  }>;
}

interface ModalInputKasProps {
  open: boolean;
  type: 'pengeluaran' | 'pemasukan';
  posList: PosAnggaranRow[];
  tokoSuggestions?: string[];
  editingTx?: EditingTransaksiKas | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

interface ExpenseItemDraft {
  id: string;
  namaBarang: string;
  qty: string;
  satuan: string;
  priceMode: 'unit' | 'subtotal';
  hargaSatuanText: string;
  subtotalText: string;
}

function createEmptyItem(): ExpenseItemDraft {
  return {
    id: Math.random().toString(36).slice(2, 9),
    namaBarang: '',
    qty: '1',
    satuan: 'pcs',
    priceMode: 'unit',
    hargaSatuanText: '',
    subtotalText: '',
  };
}

const PAYMENT_METHODS = ['Tunai', 'Transfer', 'QRIS', 'Debit'] as const;
const QUICK_CHIPS = ['Semen', 'Pasir', 'Keramik', 'Kopi & Gorengan'] as const;

export function ModalInputKas({
  open,
  type,
  posList,
  tokoSuggestions = [],
  editingTx = null,
  onClose,
  onSuccess,
  onError,
}: ModalInputKasProps) {
  const activePos = posList.filter((p) => p.isActive);
  const defaultPosId = activePos[1]?.id ?? activePos[0]?.id ?? null;

  const [nominalText, setNominalText] = useState('');
  const [tanggal, setTanggal] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [selectedPosId, setSelectedPosId] = useState<number | null>(
    defaultPosId
  );
  const [uraian, setUraian] = useState('');
  const [items, setItems] = useState<ExpenseItemDraft[]>(() => [
    createEmptyItem(),
  ]);
  const [tokoPenerima, setTokoPenerima] = useState('');
  const [showTokoSuggestions, setShowTokoSuggestions] = useState(false);
  const [caraBayar, setCaraBayar] = useState<string>('Tunai');
  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [removeExistingFoto, setRemoveExistingFoto] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    if (editingTx) {
      setNominalText(formatNumberInput(String(editingTx.nominal)));
      setTanggal(editingTx.tanggal);
      setSelectedPosId(editingTx.posAnggaranId ?? defaultPosId);
      setUraian(editingTx.uraian);
      setTokoPenerima(editingTx.tokoPenerima);
      setCaraBayar(editingTx.caraBayar || 'Tunai');
      setCompressedFile(null);
      setPreviewUrl(editingTx.fotoNotaUrl ?? '');
      setRemoveExistingFoto(false);
      if (editingTx.items && editingTx.items.length > 0) {
        setItems(
          editingTx.items.map((it) => ({
            id: Math.random().toString(36).slice(2, 9),
            namaBarang: it.namaBarang,
            qty: it.qty,
            satuan: it.satuan,
            priceMode: 'unit',
            hargaSatuanText: formatNumberInput(String(it.hargaSatuan)),
            subtotalText: formatNumberInput(String(it.subtotal)),
          }))
        );
      } else {
        setItems([createEmptyItem()]);
      }
    } else {
      setNominalText('');
      setTanggal(new Date().toISOString().slice(0, 10));
      setSelectedPosId(defaultPosId);
      setUraian('');
      setItems([createEmptyItem()]);
      setTokoPenerima('');
      setCaraBayar('Tunai');
      setCompressedFile(null);
      setPreviewUrl('');
      setRemoveExistingFoto(false);
    }
    setShowTokoSuggestions(false);
  }, [open, editingTx, defaultPosId]);

  if (!open) return null;

  const isMasuk = type === 'pemasukan';
  const isEditing = Boolean(editingTx);
  const effectivePosId = selectedPosId ?? defaultPosId;

  const parsedItems = items
    .map((item) => {
      const qty = Number.parseFloat(item.qty.replace(',', '.')) || 0;
      let hargaSatuan = 0;
      let subtotal = 0;
      if (item.priceMode === 'subtotal') {
        subtotal = parseRupiahInput(item.subtotalText);
        hargaSatuan = qty > 0 ? Math.round(subtotal / qty) : 0;
      } else {
        hargaSatuan = parseRupiahInput(item.hargaSatuanText);
        subtotal = Math.round(qty * hargaSatuan);
      }
      return {
        ...item,
        qtyNum: qty,
        hargaSatuan,
        subtotal,
      };
    })
    .filter((i) => i.namaBarang.trim().length > 0 && i.qtyNum > 0);

  const itemsTotal = parsedItems.reduce((sum, i) => sum + i.subtotal, 0);
  const useItemsTotal = !isMasuk && parsedItems.length > 0 && itemsTotal > 0;

  const filteredTokoSuggestions = tokoPenerima.trim()
    ? tokoSuggestions
        .filter((t) => {
          const q = tokoPenerima.trim().toLowerCase();
          return t.toLowerCase().includes(q) && t.toLowerCase() !== q;
        })
        .slice(0, 5)
    : [];

  function updateItem(
    id: string,
    field: keyof Omit<ExpenseItemDraft, 'id'>,
    value: string
  ) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  function addItemRow() {
    setItems((prev) => [...prev, createEmptyItem()]);
  }

  function removeItemRow(id: string) {
    setItems((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : prev
    );
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressImageForUpload(file);
      setCompressedFile(compressed);
      setPreviewUrl(URL.createObjectURL(compressed));
    } catch {
      onError('Gagal mengompres foto nota. Coba pilih gambar lain.');
    } finally {
      setCompressing(false);
    }
  }

  function clearPhoto() {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setCompressedFile(null);
    setPreviewUrl('');
    if (isEditing) {
      setRemoveExistingFoto(true);
    }
  }

  function appendChip(word: string) {
    setUraian((prev) => (prev.trim() ? `${prev.trim()}, ${word}` : word));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = useItemsTotal ? itemsTotal : parseRupiahInput(nominalText);
    if (!amount) {
      onError('Nominal uang atau rincian barang harus diisi.');
      return;
    }

    const fd = new FormData();
    fd.set('tipe', type);
    fd.set('nominal', String(amount));
    fd.set('tanggal', tanggal);
    if (!isMasuk && effectivePosId) {
      fd.set('posAnggaranId', String(effectivePosId));
    }
    if (!isMasuk && parsedItems.length > 0) {
      fd.set(
        'itemsJson',
        JSON.stringify(
          parsedItems.map((i) => ({
            namaBarang: i.namaBarang.trim(),
            qty: i.qtyNum,
            satuan: i.satuan.trim() || 'pcs',
            hargaSatuan: i.hargaSatuan,
            subtotal: i.subtotal,
          }))
        )
      );
    }
    fd.set('uraian', uraian);
    fd.set('tokoPenerima', tokoPenerima);
    fd.set('caraBayar', caraBayar);
    if (compressedFile) {
      fd.set('fotoFile', compressedFile);
    } else if (removeExistingFoto) {
      fd.set('removeFoto', 'true');
    }

    startTransition(async () => {
      const res = editingTx
        ? await updateTransaksiKasAction(editingTx.id, fd)
        : await createTransaksiKasAction(fd);
      if (res.ok) {
        setNominalText('');
        setUraian('');
        setItems([createEmptyItem()]);
        setTokoPenerima('');
        clearPhoto();
        onSuccess(res.message ?? 'Catatan kas berhasil disimpan!');
        onClose();
      } else {
        onError(res.error ?? 'Gagal menyimpan catatan kas.');
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-lg max-h-[92vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-slide-up"
      >
        <div
          className={`px-5 py-4 flex items-center justify-between border-b border-slate-100 ${
            isMasuk ? 'bg-emerald-50' : 'bg-rose-50'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-10 h-10 rounded-xl text-white flex items-center justify-center ${
                isMasuk ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              {isMasuk ? (
                <PlusCircle className="w-5 h-5" />
              ) : (
                <MinusCircle className="w-5 h-5" />
              )}
            </span>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                {isEditing
                  ? isMasuk
                    ? 'Edit Uang Masuk'
                    : 'Edit Pengeluaran'
                  : isMasuk
                    ? 'Catat Uang Masuk'
                    : 'Catat Pengeluaran'}
              </h3>
              <p className="text-xs text-slate-600">
                Isi nominal, pilih pos, lalu simpan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-11 h-11 rounded-full bg-white hover:bg-slate-100 flex items-center justify-center text-slate-600 border border-slate-200 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {!isMasuk && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-bold text-slate-700">
                  Daftar Barang & Kuantiti
                </label>
                <span className="text-xs font-semibold text-slate-500">
                  Total terhitung otomatis
                </span>
              </div>

              <div className="space-y-2.5">
                {items.map((item, idx) => {
                  const qty = Number.parseFloat(item.qty.replace(',', '.')) || 0;
                  const harga =
                    item.priceMode === 'subtotal'
                      ? qty > 0
                        ? Math.round(parseRupiahInput(item.subtotalText) / qty)
                        : 0
                      : parseRupiahInput(item.hargaSatuanText);
                  const sub =
                    item.priceMode === 'subtotal'
                      ? parseRupiahInput(item.subtotalText)
                      : Math.round(qty * harga);
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.namaBarang}
                          onChange={(e) =>
                            updateItem(item.id, 'namaBarang', e.target.value)
                          }
                          placeholder={`Nama barang #${idx + 1} (mis. Kayu 3x5)`}
                          className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:border-emerald-500 outline-none"
                        />
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItemRow(item.id)}
                            aria-label="Hapus barang"
                            className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-3">
                          <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                            Qty
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={item.qty}
                            onChange={(e) =>
                              updateItem(item.id, 'qty', e.target.value)
                            }
                            placeholder="1"
                            className="w-full min-h-[42px] px-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-center tabular-nums focus:border-emerald-500 outline-none"
                          />
                        </div>
                        <div className="col-span-3">
                          <label className="block text-[11px] font-bold text-slate-500 mb-0.5">
                            Satuan
                          </label>
                          <input
                            type="text"
                            value={item.satuan}
                            onChange={(e) =>
                              updateItem(item.id, 'satuan', e.target.value)
                            }
                            placeholder="pcs"
                            className="w-full min-h-[42px] px-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium text-center focus:border-emerald-500 outline-none"
                          />
                        </div>
                        <div className="col-span-6">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[11px] font-bold text-slate-500">
                              {item.priceMode === 'subtotal'
                                ? 'Jumlah (Rp)'
                                : 'Harga Satuan (Rp)'}
                            </span>
                            <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 text-[10px] font-bold">
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(item.id, 'priceMode', 'unit')
                                }
                                className={`px-1.5 py-0.5 rounded-md cursor-pointer transition ${
                                  item.priceMode === 'unit'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-500'
                                }`}
                              >
                                Satuan
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateItem(item.id, 'priceMode', 'subtotal')
                                }
                                className={`px-1.5 py-0.5 rounded-md cursor-pointer transition ${
                                  item.priceMode === 'subtotal'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-500'
                                }`}
                              >
                                Jumlah
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={
                              item.priceMode === 'subtotal'
                                ? item.subtotalText
                                : item.hargaSatuanText
                            }
                            onChange={(e) =>
                              updateItem(
                                item.id,
                                item.priceMode === 'subtotal'
                                  ? 'subtotalText'
                                  : 'hargaSatuanText',
                                formatNumberInput(e.target.value)
                              )
                            }
                            placeholder="0"
                            className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 bg-white text-sm font-bold text-right tabular-nums focus:border-emerald-500 outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end text-xs font-bold text-slate-600">
                        {item.priceMode === 'subtotal' ? (
                          <>
                            Harga Satuan:{' '}
                            <span className="ml-1 text-slate-900 tabular-nums">
                              Rp {formatNumberInput(String(harga))}
                            </span>
                          </>
                        ) : (
                          <>
                            Subtotal:{' '}
                            <span className="ml-1 text-slate-900 tabular-nums">
                              Rp {formatNumberInput(String(sub))}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addItemRow}
                className="w-full min-h-[46px] rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-700 font-bold text-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Tambah Barang
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="input-nominal"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              {useItemsTotal
                ? 'Total Pengeluaran (Otomatis)'
                : 'Berapa Uangnya? (Rupiah)'}
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-xl font-extrabold text-slate-400">
                Rp
              </span>
              <input
                id="input-nominal"
                type="text"
                inputMode="numeric"
                readOnly={useItemsTotal}
                value={
                  useItemsTotal
                    ? formatNumberInput(String(itemsTotal))
                    : nominalText
                }
                onChange={(e) =>
                  setNominalText(formatNumberInput(e.target.value))
                }
                placeholder="0"
                className={`w-full min-h-[64px] pl-14 pr-4 rounded-2xl border-2 outline-none text-[28px] font-extrabold tabular-nums transition ${
                  useItemsTotal
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 text-slate-900 bg-slate-50 focus:bg-white'
                }`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="input-tanggal"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              Tanggal Transaksi
            </label>
            <input
              id="input-tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-300 focus:border-emerald-500 outline-none text-base font-medium bg-white"
            />
          </div>

          {!isMasuk && (
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">
                Untuk Pos Anggaran Apa?
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {activePos.map((p) => {
                  const active = effectivePosId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPosId(p.id)}
                      className={`min-h-[54px] p-2.5 rounded-2xl border-2 text-left flex items-center gap-2 transition cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <PosIcon name={p.ikon} className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-bold leading-tight">
                        {p.nama}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1.5">
              Foto Nota / Struk (Opsional)
            </label>
            <label className="w-full min-h-[54px] px-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 text-slate-700 font-bold flex items-center justify-center gap-2.5 transition cursor-pointer">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
              {compressing ? (
                <>
                  <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
                  <span>Mengompres foto nota...</span>
                </>
              ) : (
                <>
                  <Camera className="w-6 h-6 text-emerald-600" />
                  <span>Ambil / Pilih Foto Nota</span>
                </>
              )}
            </label>
            {previewUrl && compressedFile && (
              <div className="mt-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Preview Nota"
                  className="w-16 h-16 rounded-xl object-cover border border-emerald-300"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-emerald-900 truncate">
                    {compressedFile ? 'Nota siap diunggah' : 'Foto nota tersimpan'}
                  </p>
                  {compressedFile && (
                    <p className="text-xs text-emerald-700 tabular-nums">
                      Ukuran terkompres:{' '}
                      {Math.round(compressedFile.size / 1024)} KB
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={clearPhoto}
                  aria-label="Hapus foto nota"
                  className="w-11 h-11 rounded-xl bg-white text-rose-600 flex items-center justify-center border border-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="input-uraian"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              Catatan Singkat
            </label>
            <input
              id="input-uraian"
              type="text"
              value={uraian}
              onChange={(e) => setUraian(e.target.value)}
              placeholder={
                isMasuk
                  ? 'Contoh: Transfer Modal Renovasi Tahap 4'
                  : 'Contoh: Beli semen 10 sak di TB Sumber Rejeki'
              }
              className="w-full min-h-[50px] px-4 rounded-2xl border border-slate-300 focus:border-emerald-500 outline-none text-base"
            />
            {!isMasuk && (
              <div className="flex flex-wrap gap-2 mt-2.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChip(chip)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <label
              htmlFor="input-toko"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              {isMasuk ? 'Sumber Dana' : 'Toko / Penerima (Opsional)'}
            </label>
            <input
              id="input-toko"
              type="text"
              value={tokoPenerima}
              onFocus={() => setShowTokoSuggestions(true)}
              onBlur={() => {
                setTimeout(() => setShowTokoSuggestions(false), 150);
              }}
              onChange={(e) => {
                setTokoPenerima(e.target.value);
                setShowTokoSuggestions(true);
              }}
              placeholder={
                isMasuk ? 'Contoh: Rekening Tabungan' : 'Contoh: TB Sumber Rejeki'
              }
              autoComplete="off"
              className="w-full min-h-[48px] px-4 rounded-2xl border border-slate-300 focus:border-emerald-500 outline-none text-base"
            />
            {showTokoSuggestions && filteredTokoSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 z-20 mt-1 rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden">
                {filteredTokoSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setTokoPenerima(s);
                      setShowTokoSuggestions(false);
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 border-b border-slate-100 last:border-b-0 cursor-pointer"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-2">
              Cara Bayar
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCaraBayar(m)}
                  className={`min-h-[48px] rounded-xl font-bold text-sm border-2 transition cursor-pointer ${
                    caraBayar === m
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-white">
          <button
            type="submit"
            disabled={isPending || compressing}
            className={`w-full min-h-[56px] rounded-2xl text-white font-bold text-lg flex items-center justify-center gap-2 shadow-md transition cursor-pointer disabled:opacity-60 ${
              isMasuk
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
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
