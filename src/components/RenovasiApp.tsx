'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Home,
  LayoutDashboard,
  PieChart,
  Receipt,
  HardHat,
  NotebookPen,
  Settings,
  MinusCircle,
  PlusCircle,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  ChevronRight,
  Search,
  Camera,
  Trash2,
  CheckCircle2,
  ScanText,
  PenLine,
  Share2,
  Plus,
  Pencil,
  LogOut,
  ShieldCheck,
  User,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
} from 'lucide-react';
import type { SessionPayload } from '@/lib/auth';
import type { AppDashboardData } from '@/lib/data';
import {
  calculateCashSummary,
  calculateRunningBalances,
  calculateWeeklyWages,
  evaluatePosRealization,
} from '@/lib/finance';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import { logoutAction } from '@/app/actions/auth';
import {
  deleteTransaksiKasAction,
  saveGajiMingguanAction,
} from '@/app/actions/kas';
import {
  deleteCatatanAction,
  toggleCatatanItemAction,
} from '@/app/actions/catatan';
import {
  deleteJenisUpahAction,
  deletePosAnggaranAction,
} from '@/app/actions/admin';
import type { MasterJenisUpahRow, PosAnggaranRow } from '@/db/schema';
import { PosIcon } from './PosIcon';
import { ModalInputKas, type EditingTransaksiKas } from './ModalInputKas';
import { ModalNote } from './ModalNote';
import { ModalAuditPos } from './ModalAuditPos';
import {
  ModalAdminPos,
  ModalAdminWage,
  ModalDeleteConfirm,
  ModalPhotoViewer,
} from './CommonModals';

export type AppTab =
  | 'ringkasan'
  | 'anggaran'
  | 'kas'
  | 'gaji'
  | 'catatan'
  | 'admin';

interface RenovasiAppProps {
  session: SessionPayload;
  initialData: AppDashboardData;
  initialTab?: AppTab;
}

const BASE_NAV_ITEMS: Array<{
  id: Exclude<AppTab, 'admin'>;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'anggaran', label: 'Anggaran', icon: PieChart },
  { id: 'kas', label: 'Kas', icon: Receipt },
  { id: 'gaji', label: 'Upah', icon: HardHat },
  { id: 'catatan', label: 'Catatan', icon: NotebookPen },
];

type DeleteTarget =
  | { kind: 'tx'; id: number; desc: string }
  | { kind: 'note'; id: number; desc: string }
  | { kind: 'pos'; id: number; desc: string }
  | { kind: 'wage'; id: number; desc: string };

export function RenovasiApp({
  session,
  initialData,
  initialTab = 'ringkasan',
}: RenovasiAppProps) {
  const router = useRouter();
  const isAdmin = session.role === 'admin';

  const [currentTab, setCurrentTab] = useState<AppTab>(
    initialTab === 'admin' && !isAdmin ? 'ringkasan' : initialTab
  );

  // Filters
  const [kasSearch, setKasSearch] = useState('');
  const [kasTypeFilter, setKasTypeFilter] = useState<
    'semua' | 'pengeluaran' | 'pemasukan'
  >('semua');
  const [kasPosFilter, setKasPosFilter] = useState<string>('semua');
  const [noteSearch, setNoteSearch] = useState('');

  // Wage calculator quantities
  const [wageQtyMap, setWageQtyMap] = useState<Record<number, number>>(() => {
    const initial: Record<number, number> = {};
    for (const w of initialData.wageList) {
      initial[w.id] = w.defaultQty;
    }
    return initial;
  });
  const [gajiTanggal, setGajiTanggal] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [gajiMetode, setGajiMetode] = useState('Tunai');

  // Optimistic checklist override
  const [optimisticDone, setOptimisticDone] = useState<
    Record<string, boolean>
  >({});

  // Modals
  const [inputModal, setInputModal] = useState<{
    open: boolean;
    type: 'pengeluaran' | 'pemasukan';
    editingTx?: EditingTransaksiKas | null;
  }>({ open: false, type: 'pengeluaran', editingTx: null });

  const tokoSuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const t of initialData.transactions) {
      const val = t.tokoPenerima?.trim();
      if (val && val !== 'Catatan Lapangan' && val !== 'Sumber Dana') {
        set.add(val);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [initialData.transactions]);

  const [noteModal, setNoteModal] = useState<{
    open: boolean;
    mode: 'manual' | 'scan';
  }>({ open: false, mode: 'manual' });

  const [auditPosId, setAuditPosId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [photoViewer, setPhotoViewer] = useState<{
    url: string | null;
    title: string;
  }>({ url: null, title: '' });

  const [adminPosModal, setAdminPosModal] = useState<{
    open: boolean;
    editing: PosAnggaranRow | null;
  }>({ open: false, editing: null });

  const [adminWageModal, setAdminWageModal] = useState<{
    open: boolean;
    editing: MasterJenisUpahRow | null;
  }>({ open: false, editing: null });

  const [toast, setToast] = useState<{
    msg: string;
    isError?: boolean;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function showToast(msg: string, isError = false) {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
  }

  function handleActionSuccess(msg: string) {
    showToast(msg, false);
    router.refresh();
  }

  function handleActionError(msg: string) {
    showToast(msg, true);
  }

  const posMap = useMemo(() => {
    const map = new Map<number, PosAnggaranRow>();
    for (const p of initialData.posList) {
      map.set(p.id, p);
    }
    return map;
  }, [initialData.posList]);

  const activePosList = useMemo(
    () => initialData.posList.filter((p) => p.isActive),
    [initialData.posList]
  );

  const summary = useMemo(
    () => calculateCashSummary(initialData.posList, initialData.transactions),
    [initialData.posList, initialData.transactions]
  );

  const runningBalanceById = useMemo(() => {
    const withBal = calculateRunningBalances(initialData.transactions);
    const map = new Map<number, number>();
    for (const tx of withBal) {
      map.set(tx.id, tx.saldoBerjalan);
    }
    return map;
  }, [initialData.transactions]);

  const posRealizations = useMemo(
    () =>
      activePosList.map((pos) =>
        evaluatePosRealization(pos, summary.spentByPos[pos.id] ?? 0)
      ),
    [activePosList, summary.spentByPos]
  );

  const overBudgetList = useMemo(
    () => posRealizations.filter((p) => p.status === 'Lewat Rencana'),
    [posRealizations]
  );

  const filteredKas = useMemo(() => {
    const q = kasSearch.trim().toLowerCase();
    return initialData.transactions.filter((t) => {
      if (kasTypeFilter !== 'semua' && t.tipe !== kasTypeFilter) return false;
      if (
        kasPosFilter !== 'semua' &&
        String(t.posAnggaranId ?? '') !== kasPosFilter
      ) {
        return false;
      }
      if (q) {
        const pos = t.posAnggaranId ? posMap.get(t.posAnggaranId) : null;
        const hay = `${t.uraian} ${t.tokoPenerima} ${t.caraBayar} ${
          pos ? `${pos.kode} ${pos.nama}` : ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    initialData.transactions,
    kasSearch,
    kasTypeFilter,
    kasPosFilter,
    posMap,
  ]);

  const activeWages = useMemo(
    () => initialData.wageList.filter((w) => w.isActive),
    [initialData.wageList]
  );

  const wageCalculation = useMemo(
    () =>
      calculateWeeklyWages(
        activeWages.map((w) => ({
          id: w.id,
          namaPeran: w.namaPeran,
          tarifStandar: w.tarifStandar,
          satuan: w.satuan,
          qty: wageQtyMap[w.id] ?? w.defaultQty,
          isActive: w.isActive,
        }))
      ),
    [activeWages, wageQtyMap]
  );

  const posUpah = useMemo(
    () =>
      activePosList.find((p) => p.kode === 'P09') ??
      activePosList.find((p) => p.nama.toLowerCase().includes('upah')) ??
      null,
    [activePosList]
  );

  const gajiHistory = useMemo(() => {
    if (!posUpah) return [];
    return initialData.transactions.filter(
      (t) => t.posAnggaranId === posUpah.id && t.tipe === 'pengeluaran'
    );
  }, [initialData.transactions, posUpah]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return initialData.notes;
    return initialData.notes.filter((n) => {
      const pos = n.posAnggaranId ? posMap.get(n.posAnggaranId) : null;
      const text = `${n.judul} ${pos ? pos.nama : ''} ${n.isiChecklist
        .map((i) => i.text)
        .join(' ')}`.toLowerCase();
      return text.includes(q);
    });
  }, [initialData.notes, noteSearch, posMap]);

  function adjustWageQty(wageId: number, defaultQty: number, delta: number) {
    setWageQtyMap((prev) => {
      const current = prev[wageId] ?? defaultQty;
      return { ...prev, [wageId]: Math.max(0, current + delta) };
    });
  }

  function handleSaveGaji() {
    if (wageCalculation.total <= 0) {
      showToast('Jumlah gaji masih Rp 0.', true);
      return;
    }

    startTransition(async () => {
      const res = await saveGajiMingguanAction({
        tanggal: gajiTanggal,
        caraBayar: gajiMetode,
        items: activeWages.map((w) => ({
          wageId: w.id,
          qty: wageQtyMap[w.id] ?? w.defaultQty,
        })),
      });
      if (res.ok) {
        showToast(
          `Gaji ${formatRupiah(res.data?.total ?? wageCalculation.total)} berhasil dicatat!`
        );
        router.refresh();
      } else {
        showToast(res.error ?? 'Gagal menyimpan gaji mingguan.', true);
      }
    });
  }

  function handleToggleNoteItem(
    noteId: number,
    idx: number,
    currentDone: boolean
  ) {
    const key = `${noteId}-${idx}`;
    setOptimisticDone((prev) => ({ ...prev, [key]: !currentDone }));
    startTransition(async () => {
      const res = await toggleCatatanItemAction(noteId, idx);
      if (res.ok) {
        router.refresh();
      } else {
        setOptimisticDone((prev) => ({ ...prev, [key]: currentDone }));
        showToast(res.error ?? 'Gagal memperbarui checklist.', true);
      }
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    startTransition(async () => {
      let res: { ok: boolean; message?: string; error?: string };
      if (target.kind === 'tx') {
        res = await deleteTransaksiKasAction(target.id);
      } else if (target.kind === 'note') {
        res = await deleteCatatanAction(target.id);
      } else if (target.kind === 'pos') {
        res = await deletePosAnggaranAction(target.id);
      } else {
        res = await deleteJenisUpahAction(target.id);
      }

      setDeleteTarget(null);
      if (res.ok) {
        showToast(res.message ?? 'Data berhasil dihapus.');
        router.refresh();
      } else {
        showToast(res.error ?? 'Gagal menghapus data.', true);
      }
    });
  }

  function shareNoteWA(noteId: number) {
    const note = initialData.notes.find((n) => n.id === noteId);
    if (!note) return;
    const lines = note.isiChecklist
      .map((item, idx) => {
        const done = optimisticDone[`${note.id}-${idx}`] ?? item.done;
        return `${done ? '✅' : '▫️'} ${item.text}`;
      })
      .join('\n');
    const msg = `*${note.judul}*\n\n${lines}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  function switchTab(tab: AppTab) {
    if (tab === 'admin' && !isAdmin) return;
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const auditPos = auditPosId ? posMap.get(auditPosId) ?? null : null;

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* SIDEBAR KIRI (Desktop) */}
      <aside className="hidden md:flex md:flex-col md:w-72 bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-30">
        <div className="p-5 border-b border-slate-100 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Home className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg leading-tight text-slate-900">
                Buku Renovasi
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                Rumah 2 Lantai (6x8m)
              </p>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isAdmin
                    ? 'bg-slate-900 text-white'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {isAdmin ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {session.nama}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                  {isAdmin ? 'Role Admin' : 'Role Umum'}
                </p>
              </div>
            </div>
            <form action={logoutAction}>
              <button
                type="submit"
                title="Keluar dari akun"
                aria-label="Keluar dari akun"
                className="w-9 h-9 rounded-xl bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 flex items-center justify-center transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {BASE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`w-full min-h-[48px] px-4 rounded-2xl flex items-center gap-3 font-bold text-base transition cursor-pointer ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => switchTab('admin')}
              className={`w-full min-h-[48px] px-4 rounded-2xl flex items-center gap-3 font-bold text-base transition cursor-pointer ${
                currentTab === 'admin'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings
                className={`w-5 h-5 ${
                  currentTab === 'admin' ? 'text-white' : 'text-slate-400'
                }`}
              />
              <span>Admin / Master</span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <button
            type="button"
            onClick={() =>
              setInputModal({ open: true, type: 'pengeluaran' })
            }
            className="w-full min-h-[48px] px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
          >
            <MinusCircle className="w-5 h-5" />
            <span>Catat Pengeluaran</span>
          </button>
          <button
            type="button"
            onClick={() => setInputModal({ open: true, type: 'pemasukan' })}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
          >
            <PlusCircle className="w-5 h-5" />
            <span>Catat Uang Masuk</span>
          </button>
        </div>
      </aside>

      {/* HEADER MOBILE */}
      <header className="md:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Home className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold text-base leading-tight text-slate-900 truncate">
              Buku Renovasi
            </h1>
            <p className="text-xs text-slate-500 font-medium truncate">
              {session.nama} • {isAdmin ? 'Admin' : 'Umum'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
              isAdmin
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {isAdmin ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <User className="w-3.5 h-3.5" />
            )}
            <span>{isAdmin ? 'Admin' : 'Umum'}</span>
          </span>

          {isAdmin && (
            <button
              type="button"
              onClick={() => switchTab('admin')}
              title="Menu Admin"
              aria-label="Menu Admin"
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
                currentTab === 'admin'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-900 text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
          )}

          <form action={logoutAction}>
            <button
              type="submit"
              title="Keluar"
              aria-label="Keluar dari akun"
              className="w-10 h-10 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center border border-slate-200 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </form>
        </div>
      </header>

      {/* KONTEN UTAMA */}
      <main className="flex-1 md:ml-72 pb-28 md:pb-12">
        <div className="max-w-3xl mx-auto px-4 py-5 md:py-8">
          {/* TAB 1: RINGKASAN */}
          {currentTab === 'ringkasan' && (
            <section className="space-y-6">
              <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-lg relative overflow-hidden">
                <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-emerald-500/15 pointer-events-none" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-slate-300 font-semibold text-sm uppercase tracking-wide">
                      Sisa Uang di Tangan
                    </p>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300">
                      Kas Aktif
                    </span>
                  </div>
                  <p className="text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight mb-5">
                    {formatRupiah(summary.sisaSaldoKas)}
                  </p>

                  <div className="grid grid-cols-2 gap-3 mb-5">
                    <div className="bg-white/10 rounded-2xl p-3.5">
                      <div className="flex items-center gap-1.5 text-emerald-300 text-xs sm:text-sm font-semibold mb-1">
                        <ArrowDownLeft className="w-4 h-4" />
                        <span>Total Uang Masuk</span>
                      </div>
                      <p className="text-base sm:text-lg font-bold tabular-nums text-white">
                        {formatRupiah(summary.totalMasuk)}
                      </p>
                    </div>
                    <div className="bg-white/10 rounded-2xl p-3.5">
                      <div className="flex items-center gap-1.5 text-rose-300 text-xs sm:text-sm font-semibold mb-1">
                        <ArrowUpRight className="w-4 h-4" />
                        <span>Sudah Dipakai</span>
                      </div>
                      <p className="text-base sm:text-lg font-bold tabular-nums text-white">
                        {formatRupiah(summary.totalKeluar)}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10">
                    <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
                      <span className="text-slate-300 font-medium">
                        Pemakaian dari Total Rencana
                      </span>
                      <span className="font-bold text-emerald-300 tabular-nums">
                        {summary.persentaseRab}%
                      </span>
                    </div>
                    <div className="w-full h-3 bg-slate-700 rounded-full overflow-hidden mb-2">
                      <div
                        className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, summary.persentaseRab)}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums gap-2 flex-wrap">
                      <span>
                        Total Rencana:{' '}
                        <strong className="text-slate-200">
                          {formatRupiah(summary.totalRab)}
                        </strong>
                      </span>
                      <span>
                        {summary.sisaRab >= 0
                          ? `Sisa rencana: ${formatRupiah(summary.sisaRab)}`
                          : `Melebihi rencana: ${formatRupiah(
                              Math.abs(summary.sisaRab)
                            )}`}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2 Tombol Aksi Besar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setInputModal({ open: true, type: 'pengeluaran' })
                  }
                  className="min-h-[60px] px-5 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white font-bold text-lg flex items-center justify-center gap-2.5 shadow-md shadow-rose-600/20 transition cursor-pointer"
                >
                  <MinusCircle className="w-6 h-6" />
                  <span>Catat Pengeluaran</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInputModal({ open: true, type: 'pemasukan' })
                  }
                  className="min-h-[60px] px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-lg flex items-center justify-center gap-2.5 shadow-md shadow-emerald-600/20 transition cursor-pointer"
                >
                  <PlusCircle className="w-6 h-6" />
                  <span>Catat Uang Masuk</span>
                </button>
              </div>

              {/* Peringatan Over Budget */}
              {overBudgetList.length > 0 && (
                <div className="space-y-2.5">
                  {overBudgetList.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAuditPosId(p.id)}
                      className="w-full text-left bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 rounded-3xl p-4 flex items-center justify-between gap-3 transition cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                          <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="text-xs font-extrabold uppercase text-rose-700">
                            Perlu Diperhatikan
                          </span>
                          <p className="font-extrabold text-slate-900 text-base">
                            {p.nama}
                          </p>
                          <p className="text-sm font-bold text-rose-700 tabular-nums">
                            {p.pesan} — Ketuk cek nota
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-6 h-6 text-rose-500 shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {/* 5 Catatan Kas Terakhir */}
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    5 Catatan Kas Terakhir
                  </h2>
                  <button
                    type="button"
                    onClick={() => switchTab('kas')}
                    className="min-h-[44px] text-sm font-bold text-emerald-700 hover:text-emerald-800 px-3 py-1.5 rounded-xl hover:bg-emerald-50 transition cursor-pointer"
                  >
                    Lihat Semua →
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {initialData.transactions.slice(0, 5).map((t) => {
                    const isMasuk = t.tipe === 'pemasukan';
                    const pos = t.posAnggaranId
                      ? posMap.get(t.posAnggaranId)
                      : null;
                    return (
                      <div
                        key={t.id}
                        className="py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              isMasuk
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {isMasuk ? (
                              <ArrowDownLeft className="w-5 h-5" />
                            ) : (
                              <PosIcon
                                name={pos?.ikon ?? 'shopping-bag'}
                                className="w-5 h-5"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-base truncate">
                              {t.uraian}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatTanggalIndo(t.tanggal)} •{' '}
                              {isMasuk
                                ? 'Uang Masuk'
                                : pos
                                  ? pos.nama
                                  : 'Pengeluaran'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={`font-extrabold tabular-nums text-base ${
                              isMasuk ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isMasuk ? '+' : '-'}
                            {formatRupiah(t.nominal)}
                          </p>
                          <span className="text-xs text-slate-400">
                            {t.caraBayar}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: ANGGARAN */}
          {currentTab === 'anggaran' && (
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Anggaran Renovasi
                  </h2>
                  <p className="text-slate-600 text-base">
                    Ketuk pos untuk cek riwayat belanja &amp; rincian awal.
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => switchTab('admin')}
                    className="min-h-[48px] px-4 rounded-xl bg-slate-900 text-white font-bold text-sm inline-flex items-center gap-2 self-start cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Kelola Pos
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 text-xs sm:text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />{' '}
                  Aman
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />{' '}
                  Hampir Habis (≥90%)
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />{' '}
                  Lewat Rencana
                </span>
              </div>

              <div className="space-y-3.5">
                {posRealizations.map((p) => {
                  const posObj = posMap.get(p.id)!;
                  const pctBar = Math.min(100, p.persentase);

                  let barColor = 'bg-emerald-500';
                  let badgeClass = 'bg-emerald-100 text-emerald-800';
                  let humanColor = 'text-emerald-700';
                  let border = 'border-slate-200';

                  if (p.status === 'Lewat Rencana') {
                    barColor = 'bg-rose-600';
                    badgeClass = 'bg-rose-100 text-rose-800';
                    humanColor = 'text-rose-700';
                    border = 'border-rose-300 bg-rose-50/30';
                  } else if (p.status === 'Hampir Habis') {
                    barColor = 'bg-amber-500';
                    badgeClass = 'bg-amber-100 text-amber-800';
                    humanColor = 'text-amber-700';
                  }

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAuditPosId(p.id)}
                      className={`w-full text-left bg-white rounded-3xl border ${border} p-4 sm:p-5 shadow-sm hover:shadow-md transition cursor-pointer`}
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                            <PosIcon name={posObj.ikon} className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-xs font-bold text-slate-400">
                              {p.kode}
                            </span>
                            <h3 className="font-extrabold text-slate-900 text-base sm:text-lg leading-snug">
                              {p.nama}
                            </h3>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-extrabold px-2.5 py-1 rounded-full shrink-0 ${badgeClass}`}
                        >
                          {p.status}
                        </span>
                      </div>

                      <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden mb-2.5">
                        <div
                          className={`h-full ${barColor} rounded-full transition-all duration-500`}
                          style={{ width: `${pctBar}%` }}
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                        <p className={`font-extrabold tabular-nums ${humanColor}`}>
                          {p.pesan}
                        </p>
                        <p className="text-slate-500 tabular-nums text-xs sm:text-sm">
                          Terpakai{' '}
                          <strong className="text-slate-800">
                            {formatRupiah(p.terpakai)}
                          </strong>{' '}
                          dari {formatRupiah(p.budgetRencana)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB 3: CATATAN KAS */}
          {currentTab === 'kas' && (
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Catatan Kas Harian
                  </h2>
                  <p className="text-slate-600 text-base">
                    Semua uang masuk dan belanja tercatat di sini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setInputModal({ open: true, type: 'pengeluaran' })
                  }
                  className="md:hidden min-h-[48px] px-4 rounded-2xl bg-rose-600 text-white font-bold text-sm inline-flex items-center gap-2 self-start cursor-pointer"
                >
                  <MinusCircle className="w-4 h-4" /> Catat Pengeluaran
                </button>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm space-y-3">
                <div className="relative">
                  <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={kasSearch}
                    onChange={(e) => setKasSearch(e.target.value)}
                    placeholder="Cari catatan, toko, atau barang..."
                    className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-base"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex gap-2">
                    {(
                      [
                        { id: 'semua', label: 'Semua' },
                        { id: 'pengeluaran', label: 'Keluar' },
                        { id: 'pemasukan', label: 'Masuk' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setKasTypeFilter(opt.id)}
                        className={`flex-1 sm:flex-none min-h-[48px] px-4 rounded-xl font-bold text-sm transition cursor-pointer ${
                          kasTypeFilter === opt.id
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <select
                    value={kasPosFilter}
                    onChange={(e) => setKasPosFilter(e.target.value)}
                    className="flex-1 min-h-[48px] px-3.5 rounded-xl border border-slate-300 bg-white font-semibold text-base text-slate-700 outline-none focus:border-emerald-500"
                  >
                    <option value="semua">Semua Pos Anggaran</option>
                    {initialData.posList.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.kode} - {p.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {filteredKas.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-slate-500 font-bold">
                    Tidak ada catatan yang cocok.
                  </div>
                ) : (
                  filteredKas.map((t) => {
                    const isMasuk = t.tipe === 'pemasukan';
                    const pos = t.posAnggaranId
                      ? posMap.get(t.posAnggaranId)
                      : null;
                    const saldoAfter = runningBalanceById.get(t.id) ?? 0;

                    return (
                      <div
                        key={t.id}
                        className="bg-white rounded-3xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                              isMasuk
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-50 text-rose-600'
                            }`}
                          >
                            {isMasuk ? (
                              <ArrowDownLeft className="w-5 h-5" />
                            ) : (
                              <PosIcon
                                name={pos?.ikon ?? 'shopping-bag'}
                                className="w-5 h-5"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded-lg ${
                                  isMasuk
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {isMasuk
                                  ? 'Uang Masuk'
                                  : pos
                                    ? `${pos.kode} • ${pos.nama}`
                                    : 'Pengeluaran'}
                              </span>
                              <span className="text-xs text-slate-500">
                                {formatTanggalIndo(t.tanggal)}
                              </span>
                            </div>
                            <p className="font-bold text-slate-900 text-base mt-1">
                              {t.uraian}
                            </p>
                            {t.items && t.items.length > 0 && (
                              <ul className="mt-1.5 space-y-0.5 bg-slate-50 rounded-xl p-2 border border-slate-100">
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
                            <p className="text-sm text-slate-500 mt-0.5">
                              {t.tokoPenerima || '-'} •{' '}
                              <span className="font-semibold text-slate-700">
                                {t.caraBayar}
                              </span>{' '}
                              •{' '}
                              <span className="tabular-nums text-xs text-slate-500">
                                Saldo: {formatRupiah(saldoAfter)}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                          <p
                            className={`font-extrabold tabular-nums text-lg ${
                              isMasuk ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isMasuk ? '+' : '-'}
                            {formatRupiah(t.nominal)}
                          </p>
                          <div className="flex items-center gap-1.5">
                            {t.fotoNotaUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoViewer({
                                    url: t.fotoNotaUrl,
                                    title: t.uraian,
                                  })
                                }
                                aria-label="Lihat foto nota"
                                className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200 cursor-pointer"
                              >
                                <Camera className="w-5 h-5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setInputModal({
                                  open: true,
                                  type: t.tipe === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
                                  editingTx: {
                                    id: t.id,
                                    tipe: t.tipe === 'pemasukan' ? 'pemasukan' : 'pengeluaran',
                                    nominal: t.nominal,
                                    tanggal: t.tanggal,
                                    posAnggaranId: t.posAnggaranId,
                                    uraian: t.uraian,
                                    tokoPenerima: t.tokoPenerima,
                                    caraBayar: t.caraBayar,
                                    fotoNotaUrl: t.fotoNotaUrl,
                                    items: t.items,
                                  },
                                })
                              }
                              aria-label="Edit catatan kas"
                              className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-emerald-100 text-slate-500 hover:text-emerald-700 flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-5 h-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'tx',
                                  id: t.id,
                                  desc: `"${t.uraian}" (${formatRupiah(
                                    t.nominal
                                  )}) akan dihapus permanen.`,
                                })
                              }
                              aria-label="Hapus catatan kas"
                              className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* TAB 4: UPAH MINGGUAN */}
          {currentTab === 'gaji' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900">
                    Gaji Tukang Mingguan
                  </h2>
                  <p className="text-slate-600 text-base">
                    Daftar peran tukang otomatis mengikuti pengaturan Admin.
                  </p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => switchTab('admin')}
                    className="min-h-[48px] px-4 rounded-xl bg-slate-900 text-white font-bold text-sm inline-flex items-center gap-2 self-start cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Tambah Jenis Upah
                  </button>
                )}
              </div>

              <div className="bg-white rounded-3xl border-2 border-emerald-200 p-5 sm:p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <HardHat className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Catat Gaji Sabtu (Cepat)
                    </h3>
                    <p className="text-sm text-slate-500">
                      Tekan (−) atau (+) untuk ubah jumlah hari/minggu.
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {activeWages.length === 0 ? (
                    <p className="text-slate-500 text-base py-4 text-center">
                      Belum ada master jenis upah aktif.
                    </p>
                  ) : (
                    activeWages.map((w) => {
                      const qty = wageQtyMap[w.id] ?? w.defaultQty;
                      return (
                        <div
                          key={w.id}
                          className="flex items-center justify-between gap-3 py-3"
                        >
                          <div>
                            <p className="font-bold text-slate-900 text-base">
                              {w.namaPeran}
                            </p>
                            <p className="text-sm text-slate-500 tabular-nums">
                              {formatRupiah(w.tarifStandar)} / {w.satuan}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                adjustWageQty(w.id, w.defaultQty, -1)
                              }
                              aria-label={`Kurangi ${w.namaPeran}`}
                              className="w-12 h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-800 font-bold text-xl border border-slate-300 cursor-pointer"
                            >
                              −
                            </button>
                            <div className="w-14 text-center">
                              <span className="text-xl font-extrabold tabular-nums">
                                {qty}
                              </span>
                              <span className="block text-xs text-slate-500 font-medium">
                                {w.satuan}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                adjustWageQty(w.id, w.defaultQty, 1)
                              }
                              aria-label={`Tambah ${w.namaPeran}`}
                              className="w-12 h-12 rounded-2xl bg-emerald-100 hover:bg-emerald-200 flex items-center justify-center text-emerald-800 font-bold text-xl border border-emerald-300 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Tanggal Bayar
                    </label>
                    <input
                      type="date"
                      value={gajiTanggal}
                      onChange={(e) => setGajiTanggal(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-base bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Cara Bayar
                    </label>
                    <select
                      value={gajiMetode}
                      onChange={(e) => setGajiMetode(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-300 text-base bg-white font-semibold"
                    >
                      <option value="Tunai">Tunai</option>
                      <option value="Transfer">Transfer</option>
                    </select>
                  </div>
                </div>

                <div className="bg-emerald-50 rounded-2xl p-4 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-emerald-800">
                      Total Gaji Minggu Ini
                    </p>
                    <p className="text-xs text-emerald-700 mt-0.5 truncate">
                      {wageCalculation.rincianTeks}
                    </p>
                  </div>
                  <p className="text-2xl font-extrabold text-emerald-900 tabular-nums shrink-0">
                    {formatRupiah(wageCalculation.total)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSaveGaji}
                  disabled={isPending}
                  className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 active:scale-[0.98] text-white font-bold text-lg flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  <span>
                    {isPending ? 'Menyimpan...' : 'Simpan Gaji Minggu Ini'}
                  </span>
                </button>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-lg font-extrabold text-slate-900 mb-4">
                  Riwayat Pembayaran Gaji
                </h3>
                <div className="divide-y divide-slate-100">
                  {gajiHistory.length === 0 ? (
                    <p className="text-slate-500 text-base py-4 text-center">
                      Belum ada riwayat pembayaran upah.
                    </p>
                  ) : (
                    gajiHistory.map((t) => (
                      <div
                        key={t.id}
                        className="py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-base">
                            {t.uraian}
                          </p>
                          <p className="text-xs sm:text-sm text-slate-500">
                            {formatTanggalIndo(t.tanggal)} • {t.caraBayar}
                          </p>
                        </div>
                        <p className="font-extrabold text-rose-600 tabular-nums text-base shrink-0">
                          -{formatRupiah(t.nominal)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          )}

          {/* TAB 5: CATATAN LAPANGAN */}
          {currentTab === 'catatan' && (
            <section className="space-y-5">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Catatan &amp; SOP Lapangan
                </h2>
                <p className="text-slate-600 text-base">
                  Simpan ide, aturan tukang, atau foto coretan kertas jadi teks
                  rapi.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setNoteModal({ open: true, mode: 'scan' })}
                  className="min-h-[58px] px-4 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white font-bold text-base flex items-center justify-center gap-2.5 shadow-md shadow-indigo-600/20 transition cursor-pointer"
                >
                  <ScanText className="w-6 h-6" />
                  <span>Foto Kertas → Jadi Teks</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNoteModal({ open: true, mode: 'manual' })}
                  className="min-h-[58px] px-4 py-3 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 border-2 border-slate-300 font-bold text-base flex items-center justify-center gap-2.5 transition cursor-pointer"
                >
                  <PenLine className="w-5 h-5 text-emerald-600" />
                  <span>Tulis Catatan Manual</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                  placeholder="Cari catatan (misal: saklar, plint, waterproofing)..."
                  className="w-full min-h-[48px] pl-11 pr-4 rounded-2xl border border-slate-300 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-base"
                />
              </div>

              <div className="space-y-4">
                {filteredNotes.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-slate-500 font-bold">
                    Catatan tidak ditemukan.
                  </div>
                ) : (
                  filteredNotes.map((n) => {
                    const pos = n.posAnggaranId
                      ? posMap.get(n.posAnggaranId)
                      : null;
                    return (
                      <div
                        key={n.id}
                        className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3.5"
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              {pos && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                                  {pos.nama}
                                </span>
                              )}
                              <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded-lg ${
                                  n.sumber === 'scan_foto'
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {n.sumber === 'scan_foto'
                                  ? '📷 Hasil Scan Foto'
                                  : '✍️ Tulis Manual'}
                              </span>
                            </div>
                            <h3 className="text-lg font-extrabold text-slate-900">
                              {n.judul}
                            </h3>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {n.fotoAsliUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoViewer({
                                    url: n.fotoAsliUrl,
                                    title: `Foto Asli: ${n.judul}`,
                                  })
                                }
                                title="Lihat foto asli"
                                className="min-h-[44px] px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center gap-1.5 border border-indigo-200 cursor-pointer"
                              >
                                <ImageIcon className="w-4 h-4" />
                                <span>Foto</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => shareNoteWA(n.id)}
                              className="min-h-[44px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center gap-1.5 border border-emerald-200 cursor-pointer"
                            >
                              <Share2 className="w-4 h-4" />
                              <span>WA Mandor</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: 'note',
                                  id: n.id,
                                  desc: `Catatan "${n.judul}" akan dihapus permanen.`,
                                })
                              }
                              aria-label="Hapus catatan"
                              className="w-11 h-11 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {n.isiChecklist.map((item, idx) => {
                            const done =
                              optimisticDone[`${n.id}-${idx}`] ?? item.done;
                            return (
                              <label
                                key={idx}
                                className="flex items-start gap-3 p-2.5 rounded-2xl hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-100"
                              >
                                <input
                                  type="checkbox"
                                  checked={done}
                                  onChange={() =>
                                    handleToggleNoteItem(n.id, idx, done)
                                  }
                                  className="w-5 h-5 mt-0.5 rounded accent-emerald-600 shrink-0 cursor-pointer"
                                />
                                <span
                                  className={`text-base leading-snug ${
                                    done
                                      ? 'line-through text-slate-400'
                                      : 'text-slate-800 font-medium'
                                  }`}
                                >
                                  {item.text}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* TAB 6: ADMIN / MASTER */}
          {currentTab === 'admin' && isAdmin && (
            <section className="space-y-6">
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-slate-900 text-white">
                  Khusus Admin
                </span>
                <h2 className="text-2xl font-extrabold text-slate-900 mt-2">
                  Pengaturan Master &amp; Ekspor
                </h2>
                <p className="text-slate-600 text-base">
                  Kelola Pos Anggaran, Jenis Upah Tukang, dan unduh laporan
                  Excel/CSV.
                </p>
              </div>

              {/* Ekspor Laporan */}
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Ekspor Laporan Kas &amp; Anggaran
                  </h3>
                  <p className="text-sm text-slate-500">
                    Unduh rekap mutasi kas lengkap beserta saldo berjalan dan
                    realisasi pos.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <a
                    href="/api/export?format=xlsx"
                    className="min-h-[48px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                    <span>Unduh Excel (.xlsx)</span>
                  </a>
                  <a
                    href="/api/export?format=csv"
                    className="min-h-[48px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm flex items-center justify-center gap-2 transition"
                  >
                    <Download className="w-5 h-5" />
                    <span>Unduh CSV (.csv)</span>
                  </a>
                </div>
              </div>

              {/* Card 1: Master Pos Anggaran */}
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      1. Master Pos Anggaran
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500">
                      Muncul di Anggaran, Filter Kas &amp; Form Pengeluaran.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAdminPosModal({ open: true, editing: null })
                    }
                    className="min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Tambah Pos
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {initialData.posList.map((p) => (
                    <div
                      key={p.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                          <PosIcon name={p.ikon} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {p.kode} • {p.nama}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            Rencana: {formatRupiah(p.budgetRencana)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAdminPosModal({ open: true, editing: p })
                          }
                          aria-label={`Edit ${p.nama}`}
                          className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'pos',
                              id: p.id,
                              desc: `Pos "${p.kode} - ${p.nama}" dan rincian auditnya akan dihapus.`,
                            })
                          }
                          className="min-h-[44px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Card 2: Master Jenis Upah / Tukang */}
              <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      2. Master Jenis Upah / Tukang
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-500">
                      Muncul otomatis di kalkulator Gaji Tukang Mingguan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAdminWageModal({ open: true, editing: null })
                    }
                    className="min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Tambah Upah
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {initialData.wageList.map((w) => (
                    <div
                      key={w.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {w.namaPeran}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatRupiah(w.tarifStandar)} / {w.satuan} • Default:{' '}
                          {w.defaultQty}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setAdminWageModal({ open: true, editing: w })
                          }
                          className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              kind: 'wage',
                              id: w.id,
                              desc: `Jenis upah "${w.namaPeran}" akan dihapus dari master.`,
                            })
                          }
                          className="min-h-[44px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* BOTTOM NAVIGATION BAR (Mobile - 5 Menu Utama) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-30 shadow-[0_-4px_16px_rgba(0,0,0,0.05)]">
        <div className="grid grid-cols-5 h-[72px]">
          {BASE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                  active
                    ? 'text-emerald-700 font-extrabold'
                    : 'text-slate-500 font-medium'
                }`}
              >
                <div
                  className={`px-2.5 py-1 rounded-full ${
                    active ? 'bg-emerald-100' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* MODALS */}
      <ModalInputKas
        key={`input-${inputModal.type}-${inputModal.open}-${inputModal.editingTx?.id ?? 'new'}`}
        open={inputModal.open}
        type={inputModal.type}
        posList={initialData.posList}
        tokoSuggestions={tokoSuggestions}
        editingTx={inputModal.editingTx ?? null}
        onClose={() =>
          setInputModal((prev) => ({ ...prev, open: false, editingTx: null }))
        }
        onSuccess={handleActionSuccess}
        onError={handleActionError}
      />

      <ModalNote
        key={`note-${noteModal.mode}-${noteModal.open}`}
        open={noteModal.open}
        mode={noteModal.mode}
        posList={initialData.posList}
        onClose={() => setNoteModal((prev) => ({ ...prev, open: false }))}
        onSuccess={handleActionSuccess}
        onError={handleActionError}
      />

      <ModalAuditPos
        pos={auditPos}
        spent={auditPos ? summary.spentByPos[auditPos.id] ?? 0 : 0}
        transactions={initialData.transactions}
        rincianList={initialData.rincianList}
        isAdmin={isAdmin}
        onClose={() => setAuditPosId(null)}
        onViewPhoto={(url, title) => setPhotoViewer({ url, title })}
        onNotify={(msg, isErr) => {
          showToast(msg, isErr);
          if (!isErr) router.refresh();
        }}
      />

      <ModalAdminPos
        key={`admin-pos-${adminPosModal.editing?.id ?? 'new'}-${adminPosModal.open}`}
        open={adminPosModal.open}
        editing={adminPosModal.editing}
        onClose={() => setAdminPosModal({ open: false, editing: null })}
        onSuccess={handleActionSuccess}
        onError={handleActionError}
      />

      <ModalAdminWage
        key={`admin-wage-${adminWageModal.editing?.id ?? 'new'}-${adminWageModal.open}`}
        open={adminWageModal.open}
        editing={adminWageModal.editing}
        onClose={() => setAdminWageModal({ open: false, editing: null })}
        onSuccess={handleActionSuccess}
        onError={handleActionError}
      />

      <ModalDeleteConfirm
        open={Boolean(deleteTarget)}
        title="Yakin mau hapus data ini?"
        description={deleteTarget?.desc ?? ''}
        isPending={isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <ModalPhotoViewer
        url={photoViewer.url}
        title={photoViewer.title}
        onClose={() => setPhotoViewer({ url: null, title: '' })}
      />

      {/* TOAST */}
      {toast && (
        <div
          role="status"
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-[60] px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 max-w-[90vw] ${
            toast.isError
              ? 'bg-rose-700 text-white'
              : 'bg-slate-900 text-white'
          }`}
        >
          <CheckCircle2
            className={`w-5 h-5 shrink-0 ${
              toast.isError ? 'text-rose-200' : 'text-emerald-400'
            }`}
          />
          <span className="font-semibold text-sm sm:text-base">
            {toast.msg}
          </span>
        </div>
      )}
    </div>
  );
}
