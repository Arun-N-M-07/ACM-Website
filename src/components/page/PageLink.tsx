'use client';
import Link from 'next/link';
import { useState, type ComponentProps } from 'react';

/** A link between the pages. Its page is fetched when somebody reaches for it — not all of them for everybody — and is there at the press. */
export function PageLink(props: Omit<ComponentProps<typeof Link>, 'prefetch'>) {
  const [wanted, setWanted] = useState(false);
  const want = () => setWanted(true);
  return <Link {...props} prefetch={wanted ? null : false} onPointerEnter={want} onTouchStart={want} onFocus={want} />;
}
