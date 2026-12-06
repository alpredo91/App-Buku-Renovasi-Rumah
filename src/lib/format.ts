export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  return `${rounded < 0 ? '-Rp ' : 'Rp '}${abs.toLocaleString('id-ID')}`;
}

export function formatNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number.parseInt(digits, 10).toLocaleString('id-ID');
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}

const BULAN_INDO = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agt',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatTanggalIndo(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const day = Number.parseInt(parts[2], 10);
  const monthIdx = Number.parseInt(parts[1], 10) - 1;
  const year = parts[0];
  if (Number.isNaN(day) || !BULAN_INDO[monthIdx]) return isoDate;
  return `${day} ${BULAN_INDO[monthIdx]} ${year}`;
}
