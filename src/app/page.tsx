import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getAppDashboardData } from '@/lib/data';
import { RenovasiApp, type AppTab } from '@/components/RenovasiApp';

export const dynamic = 'force-dynamic';

const VALID_TABS: AppTab[] = [
  'ringkasan',
  'anggaran',
  'kas',
  'gaji',
  'catatan',
  'admin',
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const params = await searchParams;
  const requestedTab = VALID_TABS.includes(params.tab as AppTab)
    ? (params.tab as AppTab)
    : 'ringkasan';

  const initialTab =
    requestedTab === 'admin' && session.role !== 'admin'
      ? 'ringkasan'
      : requestedTab;

  const data = await getAppDashboardData();

  return (
    <RenovasiApp
      session={session}
      initialData={data}
      initialTab={initialTab}
    />
  );
}
