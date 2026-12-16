const LINKS = [
  {
    label: 'User Manual',
    href: 'https://docs.google.com/document/d/1pUWcXN9O8WqFoxtYhJPWGU3ujsP9fYLeI0qmc3sjQdc/edit?usp=sharing',
  },
  { label: 'Give Feedback', href: 'https://forms.gle/8raMH5mGBkNRZuUb7' },
  {
    label: 'Contribute to the Project',
    href: 'https://github.com/c4g-renewvia/mini-grid-optimization-tool',
  },
];

export default function SidebarLinks() {
  return (
    <p className='text-center text-xs text-zinc-500 dark:text-zinc-400'>
      {LINKS.map((link, i) => (
        <span key={link.href}>
          {i > 0 && ' | '}
          <a href={link.href} target='_blank' rel='noopener noreferrer'>
            {link.label}
          </a>
        </span>
      ))}
    </p>
  );
}
