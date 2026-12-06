import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getAppDashboardData } from '@/lib/data';
import { RenovasiApp } from '@/components/RenovasiApp';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }
  if (session.role !== 'admin') {
    redirect('/');
  }

  const data = await getAppDashboardData();

  return (
    <RenovasiApp session={session} initialData={data} initialTab="admin" />
  );
}
