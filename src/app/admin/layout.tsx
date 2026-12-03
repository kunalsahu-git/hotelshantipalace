import { FirebaseClientProvider } from "@/firebase/client-provider";
import { AdminProvider } from "@/components/admin/admin-provider";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <FirebaseClientProvider>
      <AdminProvider>
        <div className="flex min-h-dvh">
          <AdminSidebar />
          <main className="flex-1 bg-muted/40 pt-14 md:pt-0 min-w-0">{children}</main>
        </div>
      </AdminProvider>
    </FirebaseClientProvider>
  );
}
