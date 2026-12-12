import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AdminSidebar from '@/components/AdminSidebar';
import BulkUploadWidget from '@/components/admin/BulkUploadWidget';
import { isBackOffice } from '@/lib/roles';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session || !isBackOffice(session.user.role)) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen">
      <AdminSidebar role={session.user.role} />
      <main className="flex-1 bg-cream overflow-auto">
        {children}
      </main>
      <BulkUploadWidget />
    </div>
  );
}
