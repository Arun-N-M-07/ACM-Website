/** Under every page: all of them at a glance, how to reach the chapter, and the other way round it. */
import { Credits, Out } from '@/components/archive/sections';
import { CHAPTER } from '@/content/chapter';
import { FRONT_DOOR } from '@/lib/visits';
import { PageLink } from './PageLink';
import { PAGES } from './pages';

export function SiteFoot() {
  return (
    <footer className="site-foot">
      <nav className="site-foot-pages" aria-label="Every page">
        {PAGES.slice(1).map((p) => <PageLink key={p.href} href={p.href}>{p.label}</PageLink>)}
      </nav>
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
