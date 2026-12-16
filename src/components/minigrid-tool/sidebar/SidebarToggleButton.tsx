interface SidebarToggleButtonProps {
  open: boolean;
  onToggle: () => void;
}

export default function SidebarToggleButton({
  open,
  onToggle,
}: SidebarToggleButtonProps) {
  return (
    <button
      onClick={onToggle}
      className='fixed top-4 left-4 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-2xl transition-all hover:scale-110 hover:bg-emerald-500 active:scale-95'
      aria-label='Toggle Sidebar'
    >
      <svg
        className='h-6 w-6'
        fill='none'
        stroke='currentColor'
        viewBox='0 0 24 24'
        strokeWidth={2.5}
      >
        <path
          strokeLinecap='round'
          strokeLinejoin='round'
          d={open ? 'M6 18L18 6' : 'M4 6h16M4 12h16M4 18h16'}
        />
      </svg>
    </button>
  );
}
