'use client';

import { signIn } from 'next-auth/react';

export default function MapsKeyLoginPrompt() {
  return (
    <div className='rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-900/70 dark:bg-emerald-950/40'>
      <p className='text-zinc-800 dark:text-zinc-100'>
        Sign in to set your own Google Maps API key. The map still works without
        one, but it will show a &ldquo;For development purposes only&rdquo;
        watermark.
      </p>
      <button
        type='button'
        onClick={() => signIn()}
        className='mt-3 inline-flex rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700'
      >
        Sign In
      </button>
    </div>
  );
}
