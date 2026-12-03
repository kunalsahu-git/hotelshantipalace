import { FirebaseClientProvider } from '@/firebase/client-provider';

export default function CheckinUploadLayout({ children }: { children: React.ReactNode }) {
  return <FirebaseClientProvider>{children}</FirebaseClientProvider>;
}
