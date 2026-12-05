'use client';

import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api-client';

/** Shown instead of a misleading empty state when an admin list fails to load. */
export function LoadErrorAlert({
  error,
  onRetry,
  what = 'data',
}: {
  error: unknown;
  onRetry?: () => unknown;
  what?: string;
}) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Could not load {what}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
        <span>{errorMessage(error, 'Please check your connection and try again.')}</span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={() => void onRetry()}>
            Retry
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
