'use client';
/**
 * The bar over every page: the chapter's mark (home), the tabs — which one this is, always shown — and the way into the 3D
 * journey. The pages are silent. Where they don't fit, the tabs are a menu behind one button that says where you are; the browser's own popover
 * opens and closes it (a press outside, or Escape, too). One that has none shows the tabs as a strip under the bar.
 */
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { letGoOfWhatIsPressed } from './letGo';
import { PageLink } from './PageLink';
import { HOME, pageAt, PAGES } from './pages';

export function SiteBar() {
  // (With no slash at its end, as the pages are listed: the site as plain files has one.)
  const path = usePathname().replace(/(.)\/$/, '$1');
  const here = pageAt(path);
  const tabs = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  // (On the whole page: this is on every one of them.)
  useEffect(() => letGoOfWhatIsPressed(document), []);
  // The next page opens at its very top. (From one that was only a little way down, the router leaves it as far down.)
  const was = useRef(path);
  useEffect(() => {
    if (was.current !== path && window.scrollY < 64) window.scrollTo(0, 0);
    was.current = path;
  }, [path]);
  return (
    <header className="site-bar">
      <PageLink className="site-mark" href={HOME} aria-label="ACM-CEG Student Chapter — home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/offer/logo.webp" alt="" width={243} height={132} />
      </PageLink>
      <nav
        ref={tabs}
        id="site-tabs"
        className="site-tabs"
        aria-label="Pages"
        popover="auto"
        onToggle={(e) => setOpen(e.newState === 'open')}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest('a') && tabs.current?.matches(':popover-open')) tabs.current.hidePopover();
        }}
      >
        <ul>
          {PAGES.map((p) => (
            <li key={p.href}><PageLink href={p.href} aria-current={p === here ? (p.href === path ? 'page' : 'true') : undefined}>{p.label}</PageLink></li>
          ))}
        </ul>
      </nav>
      <a className="site-journey" href="/journey"><b className="if-done">Replay </b>3D journey<span aria-hidden="true"> →</span></a>
      <button className="site-menu" type="button" popoverTarget="site-tabs" aria-label={open ? 'Close the menu' : `Menu${here ? `: you are in ${here.label}` : ''}`}>
        <span aria-hidden="true">{open ? 'Close' : (here?.label ?? 'Menu')}</span>
        <i aria-hidden="true" data-open={open} />
      </button>
    </header>
  );
}
