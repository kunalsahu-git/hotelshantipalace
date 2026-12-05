'use client';
import { useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { signIn } from '@/lib/auth-client';
import { LoginFormSchema, type LoginFormData } from '@/lib/schemas';
import { Logo } from '@/components/logo';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// Client-side politeness lock; the real brute-force protection is Better Auth's server-side rate limit.
const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;
const STORAGE_KEY = 'admin_login_attempts';

function getAttemptData(): { count: number; lockUntil: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { count: 0, lockUntil: 0 };
    const data = JSON.parse(raw) as { count: number; lockUntil: number };
    // A lock that has run out starts a fresh set of attempts.
    if (data.lockUntil && data.lockUntil <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return { count: 0, lockUntil: 0 };
    }
    return data;
  } catch {
    return { count: 0, lockUntil: 0 };
  }
}

function recordFailedAttempt() {
  const data = getAttemptData();
  const count = data.count + 1;
  const lockUntil = count >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MINUTES * 60 * 1000 : data.lockUntil;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ count, lockUntil }));
}

const clearAttempts = () => localStorage.removeItem(STORAGE_KEY);

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<LoginFormData>({
    resolver: zodResolver(LoginFormSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  const onSubmit = async (data: LoginFormData) => {
    setError(null);

    const attempts = getAttemptData();
    if (attempts.lockUntil > Date.now()) {
      const remaining = Math.ceil((attempts.lockUntil - Date.now()) / 60000);
      setError(`Too many failed attempts. Please try again in ${remaining} minute${remaining > 1 ? 's' : ''}.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const { error: signInError } = await signIn.email({
        email: data.email,
        password: data.password,
        rememberMe: !!data.rememberMe,
      });

      if (!signInError) {
        clearAttempts();
        toast({ title: 'Login Successful', description: 'Welcome back!' });
        router.push('/admin/dashboard');
        return;
      }

      if (signInError.status === 429) {
        setError('Too many sign-in attempts. Please wait a moment and try again.');
      } else if (signInError.status === 401 || signInError.status === 400) {
        recordFailedAttempt();
        const updated = getAttemptData();
        const remaining = MAX_ATTEMPTS - updated.count;
        setError(
          updated.lockUntil > Date.now()
            ? `Too many failed attempts. Locked for ${LOCKOUT_MINUTES} minutes.`
            : `Invalid email or password. ${remaining > 0 ? `${remaining} attempt${remaining > 1 ? 's' : ''} remaining.` : ''}`
        );
      } else {
        setError(signInError.message || 'An unexpected error occurred. Please try again later.');
      }
    } catch {
      setError('Could not reach the server. Please check your connection.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="flex flex-col items-center text-center">
          <Logo />
          <h2 className="mt-6 text-3xl font-bold tracking-tight">Staff Panel Login</h2>
        </div>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="rounded-lg border bg-card p-6 shadow-sm space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertTitle>Login Failed</AlertTitle>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="username" placeholder="admin@shantipalace.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="current-password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="rememberMe"
                render={({ field }) => (
                  <FormItem className="flex items-center space-x-2 space-y-0">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="font-normal">Remember me</FormLabel>
                  </FormItem>
                )}
              />
              <p className="text-xs text-muted-foreground">
                Forgot your password? Ask the site owner to reset it (<code>npm run admin:create</code>).
              </p>
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>
        </FormProvider>
      </div>
    </div>
  );
}
