'use client';

import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { logger } from '@/lib/logger';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error(error);
  }, [error]);

  return (
    <div className='flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center'>
      <h1 className='text-2xl font-bold'>Something went wrong</h1>
      <p className='text-zinc-500 dark:text-zinc-400'>
        An unexpected error occurred. Your saved runs are not affected.
      </p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
