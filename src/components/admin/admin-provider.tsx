'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSession } from '@/lib/auth-client';
import type { User as StaffUser, StaffRole } from '@/lib/types';
import { Skeleton } from '../ui/skeleton';

interface AdminContextType {
  user: StaffUser | null;
  role: StaffRole | null;
  isStaffLoading: boolean;
}

const AdminContext = createContext<AdminContextType>({
  user: null,
  role: null,
  isStaffLoading: true,
});

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const { data: session, isPending } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const isLoginPage = pathname === '/admin/login';

  // Sign-up is disabled on the server, so any signed-in account is a staff admin.
  const staffInfo = useMemo<{ user: StaffUser | null; role: StaffRole | null }>(() => {
    if (!session) return { user: null, role: null };
    return {
      user: {
        id: session.user.id,
        name: session.user.name || session.user.email.split('@')[0] || 'Admin',
        email: session.user.email,
        role: 'admin',
        isActive: true,
        createdAt: new Date(session.user.createdAt).toISOString(),
      },
      role: 'admin',
    };
  }, [session]);
  const isStaffLoading = isPending;

  useEffect(() => {
    if (isPending) return;
    if (!session && !isLoginPage) router.replace('/admin/login');
    if (session && isLoginPage) router.replace('/admin/dashboard');
  }, [session, isPending, isLoginPage, router]);

  const contextValue = useMemo(() => ({ ...staffInfo, isStaffLoading }), [staffInfo, isStaffLoading]);

  // Gate the rendering of the children until authentication state is fully resolved.
  // This prevents any child component from attempting to fetch data before auth is ready.
  if ((isStaffLoading || !session) && !isLoginPage) {
     return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40">
        <div className="p-8 w-full">
          <h2 className="text-3xl font-bold tracking-tight mb-8">Dashboard</h2>
          <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-28" />)}
              </div>
               <Skeleton className="h-48" />
               <div className="grid gap-4 md:grid-cols-7">
                  <Skeleton className="h-80 md:col-span-4" />
                  <Skeleton className="h-80 md:col-span-3" />
              </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminContext.Provider value={contextValue}>
      {children}
    </AdminContext.Provider>
  );
}

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
