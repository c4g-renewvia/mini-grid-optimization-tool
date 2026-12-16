import type { ReactNode, Ref } from 'react';

interface SidebarDrawerProps {
  open: boolean;
  width: number;
  onResizeStart: (_e: React.MouseEvent) => void;
  header: ReactNode;
  footer: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}

/** Slide-in, resizable left drawer. Content is supplied by the caller. */
export default function SidebarDrawer({
  open,
  width,
  onResizeStart,
  header,
  footer,
  scrollRef,
  children,
}: SidebarDrawerProps) {
  return (
    <div
      className={`md:w-autoborder-r fixed top-0 left-0 z-40 h-full w-full max-w-[100vw] border-zinc-200 bg-white text-zinc-900 shadow-2xl transition-transform duration-300 ease-in-out md:max-w-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-white ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
      style={{ width: `${width}px` }}
    >
      <div
        className='absolute top-0 right-0 bottom-0 z-50 w-1.5 cursor-col-resize bg-zinc-300 transition-colors hover:bg-purple-500 active:bg-purple-600 dark:bg-zinc-700'
        onMouseDown={onResizeStart}
      />

      {header}

      <div ref={scrollRef} className='h-[calc(100%-4rem)] overflow-y-auto p-6'>
        <div className='space-y-12'>{children}</div>
        <br />
        <hr className='border-zinc-200 dark:border-zinc-700' />
        <br />
        {footer}
      </div>
    </div>
  );
}
