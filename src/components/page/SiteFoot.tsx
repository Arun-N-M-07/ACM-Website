/** Under every page: all of them at a glance, how to reach the chapter, and the other way round it. */
import { Credits, Out, pad2 } from '@/components/archive/sections';
import { CHAPTER } from '@/content/chapter';
import { FRONT_DOOR } from '@/lib/visits';
import { PageLink } from './PageLink';
import { PAGES } from './pages';

/** The numbered index of the pages. */
export function PageIndex({ label }: { label: string }) {
  return (
    <nav className="editorial-index" aria-label={label}>
      {PAGES.slice(1).map((p, i) => <PageLink key={p.href} href={p.href}><span>{pad2(i + 1)}</span>{p.label}</PageLink>)}
    </nav>
  );
}

export function SiteFoot() {
  return (
    <footer className="site-foot">
      <PageIndex label="Every page" />
      <ul className="site-foot-ways">
        <li><a href={`mailto:${CHAPTER.contact.email}`}>{CHAPTER.contact.email}</a></li>
        {CHAPTER.socials.map((s) => <li key={s.href}><Out href={s.href}>{s.label}</Out></li>)}
        <li><a href={FRONT_DOOR}>The front door</a></li>
        <li><a href="/journey">Experience the 3D World →</a></li>
      </ul>
      <div className="chapter-foot"><Credits /></div>
    </footer>
  );
}
