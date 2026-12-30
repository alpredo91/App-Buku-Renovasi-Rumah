import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { asc, desc } from 'drizzle-orm';
import { db } from '@/db';
import { posAnggaran, transaksiItem, transaksiKas } from '@/db/schema';
import { getSession } from '@/lib/auth';
import {
  calculateCashSummary,
  calculateRunningBalances,
  evaluatePosRealization,
} from '@/lib/finance';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Belum login.' }, { status: 401 });
  }
  if (session.role !== 'admin') {
    return NextResponse.json(
      { error: 'Akses ditolak. Ekspor khusus Admin.' },
      { status: 403 }
    );
  }

  const format = request.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';

  const [posList, txList, itemList] = await Promise.all([
    db.select().from(posAnggaran).orderBy(asc(posAnggaran.urutan), asc(posAnggaran.id)),
    db.select().from(transaksiKas).orderBy(desc(transaksiKas.tanggal), desc(transaksiKas.id)),
    db.select().from(transaksiItem).orderBy(asc(transaksiItem.id)),
  ]);

  const posMap = new Map(posList.map((p) => [p.id, p]));
  const summary = calculateCashSummary(posList, txList);
  const running = calculateRunningBalances(txList);

  const anggaranRows = posList.map((pos) => {
    const r = evaluatePosRealization(pos, summary.spentByPos[pos.id] ?? 0);
    return {
      Kode: pos.kode,
      'Nama Pos': pos.nama,
      'Budget Rencana (Rp)': pos.budgetRencana,
      'Terpakai (Rp)': r.terpakai,
      'Sisa / Selisih (Rp)': r.selisih,
      'Pemakaian (%)': r.persentase,
      Status: r.status,
    };
  });

  const kasRows = running.map((tx) => {
    const pos = tx.posAnggaranId ? posMap.get(tx.posAnggaranId) : null;
    return {
      Tanggal: tx.tanggal,
      Tipe: tx.tipe,
      'Kode Pos': pos ? pos.kode : '-',
      'Nama Pos': pos ? pos.nama : '-',
      'Uraian / Catatan': tx.uraian,
      'Toko / Penerima': tx.tokoPenerima,
      'Cara Bayar': tx.caraBayar,
      'Nominal (Rp)': tx.nominal,
      'Saldo Berjalan (Rp)': tx.saldoBerjalan,
      'Foto Nota': tx.fotoNotaUrl ?? '',
    };
  });

  const txMap = new Map(txList.map((tx) => [tx.id, tx]));
  const itemRows = itemList.map((item) => {
    const tx = txMap.get(item.transaksiKasId);
    const pos = tx?.posAnggaranId ? posMap.get(tx.posAnggaranId) : null;
    return {
      Tanggal: tx?.tanggal ?? '-',
      'Nama Pos': pos ? pos.nama : '-',
      'Toko / Penerima': tx?.tokoPenerima ?? '-',
      'Nama Barang': item.namaBarang,
      Qty: Number(item.qty),
      Satuan: item.satuan,
      'Harga Satuan (Rp)': item.hargaSatuan,
      'Subtotal (Rp)': item.subtotal,
    };
  });

  const workbook = XLSX.utils.book_new();
  const wsKas = XLSX.utils.json_to_sheet(kasRows);
  const wsAnggaran = XLSX.utils.json_to_sheet(anggaranRows);
  const wsItems = XLSX.utils.json_to_sheet(itemRows);

  XLSX.utils.book_append_sheet(workbook, wsKas, 'Kas_Harian');
  XLSX.utils.book_append_sheet(workbook, wsAnggaran, 'Rekap_Anggaran');
  XLSX.utils.book_append_sheet(workbook, wsItems, 'Rincian_Item');

  const dateTag = new Date().toISOString().slice(0, 10);

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(wsKas);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="buku-renovasi-kas-${dateTag}.csv"`,
      },
    });
  }

  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="buku-renovasi-rekap-${dateTag}.xlsx"`,
    },
  });
}
