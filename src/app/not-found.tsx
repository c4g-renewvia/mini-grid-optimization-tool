import Link from 'next/link';

export default function NotFound() {
  return (
    <div className='flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center'>
      <h1 className='text-2xl font-bold'>Page not found</h1>
      <Link href='/' className='text-purple-600 underline'>
        Back to the mini-grid tool
      </Link>
    </div>
  );
}
