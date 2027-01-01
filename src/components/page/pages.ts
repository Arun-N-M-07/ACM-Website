/** Read as Page: its home, and the pages, in order. The tabs, the index and the way on from each are all made from this. */
export const HOME = '/archive';
export const PAGES = [
  { href: HOME, label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/events', label: 'Events' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/team', label: 'Team' },
  { href: '/alumni', label: 'Alumni' },
  { href: '/newsletter', label: 'Newsletter' },
  { href: '/faq', label: 'FAQ' },
  { href: '/contact', label: 'Contact' },
] as const;

/** The page an address belongs to (an event's is one of the events). */
export const pageAt = (path: string) => PAGES.find((p) => path === p.href || path.startsWith(`${p.href}/`));
