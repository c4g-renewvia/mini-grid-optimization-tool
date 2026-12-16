'use client';

import { useEffect } from 'react';

const TEXT_INPUT_TAGS = [
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'GMP-PLACE-AUTOCOMPLETE',
];

interface Options {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

/** Cmd/Ctrl+Z undoes, Cmd/Ctrl+Shift+Z redoes — except while typing in a field. */
export function useUndoRedoShortcuts({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: Options) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isTyping = e
        .composedPath()
        .some(
          (target) =>
            target instanceof HTMLElement &&
            (TEXT_INPUT_TAGS.includes(target.tagName) ||
              target.isContentEditable)
        );
      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault(); // Stop the browser's default text undo behavior
        if (e.shiftKey) {
          if (canRedo) onRedo();
        } else if (canUndo) {
          onUndo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, onUndo, onRedo]);
}
