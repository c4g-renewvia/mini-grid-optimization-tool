'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
}

export interface PromptOptions extends ConfirmOptions {
  placeholder?: string;
  defaultValue?: string;
}

interface Dialogs {
  /** Resolves true when confirmed, false when dismissed. */
  confirm: (_options: ConfirmOptions) => Promise<boolean>;
  /** Resolves the entered text, or null when dismissed. */
  prompt: (_options: PromptOptions) => Promise<string | null>;
}

type Pending =
  | ({ kind: 'confirm' } & ConfirmOptions)
  | ({ kind: 'prompt' } & PromptOptions);

const DialogsContext = createContext<Dialogs | null>(null);

/** Promise-based replacements for window.confirm / window.prompt. */
export function useDialogs(): Dialogs {
  const ctx = useContext(DialogsContext);
  if (!ctx) throw new Error('useDialogs must be used within DialogsProvider');
  return ctx;
}

export function DialogsProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [value, setValue] = useState('');
  const resolver = useRef<((_result: unknown) => void) | null>(null);

  const open = useCallback(
    <T,>(next: Pending, initialValue = '') =>
      new Promise<T>((resolve) => {
        // A new request supersedes an unanswered one.
        resolver.current?.(next.kind === 'confirm' ? false : null);
        resolver.current = resolve as (_result: unknown) => void;
        setValue(initialValue);
        setPending(next);
      }),
    []
  );

  const confirm = useCallback(
    (options: ConfirmOptions) => open<boolean>({ kind: 'confirm', ...options }),
    [open]
  );
  const prompt = useCallback(
    (options: PromptOptions) =>
      open<string | null>(
        { kind: 'prompt', ...options },
        options.defaultValue ?? ''
      ),
    [open]
  );

  const settle = (result: unknown) => {
    resolver.current?.(result);
    resolver.current = null;
    setPending(null);
  };

  const dismissed = pending?.kind === 'prompt' ? null : false;
  const api = useMemo(() => ({ confirm, prompt }), [confirm, prompt]);

  return (
    <DialogsContext.Provider value={api}>
      {children}
      <Dialog
        open={pending !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) settle(dismissed);
        }}
      >
        <DialogContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              settle(pending?.kind === 'prompt' ? value : true);
            }}
          >
            <DialogHeader>
              <DialogTitle>{pending?.title}</DialogTitle>
              {pending?.description && (
                <DialogDescription>{pending.description}</DialogDescription>
              )}
            </DialogHeader>
            {pending?.kind === 'prompt' && (
              <Input
                autoFocus
                className='mt-4'
                value={value}
                placeholder={pending.placeholder}
                onChange={(e) => setValue(e.target.value)}
              />
            )}
            <DialogFooter className='mt-4'>
              <Button
                type='button'
                variant='outline'
                onClick={() => settle(dismissed)}
              >
                {pending?.cancelText ?? 'Cancel'}
              </Button>
              <Button
                type='submit'
                variant={pending?.destructive ? 'destructive' : 'default'}
              >
                {pending?.confirmText ?? 'OK'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </DialogsContext.Provider>
  );
}
