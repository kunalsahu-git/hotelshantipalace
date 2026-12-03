import { FirebaseClientProvider } from '@/firebase/client-provider';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <FirebaseClientProvider>{children}</FirebaseClientProvider>;
}
