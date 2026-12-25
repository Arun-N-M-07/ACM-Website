import { SiteFoot } from '@/components/page/SiteFoot';
import '@/components/page/page.css';

/** Any address the site doesn't have. */
export default function NotFound() {
  return (
    <div className="publication page chapter-edition">
      <header className="site-bar">
        <a className="site-mark" href="/archive" aria-label="ACM-CEG Student Chapter — home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/offer/logo.webp" alt="" width={243} height={132} />
        </a>
        <a className="site-journey" href="/journey">3D journey<span aria-hidden="true"> →</span></a>
      </header>
      <main className="chapter-body page-body">
        <header className="chapter-section-head page-head">
          <p className="publication-label">404 · Off the map</p>
          <h1>This room doesn’t exist.</h1>
        </header>
        <ul className="event-acts" aria-label="Where to go">
          <li><a className="page-act" data-first="true" href="/events">All events</a></li>
          <li><a className="page-act" href="/archive">The chapter in print</a></li>
          <li><a className="page-act" href="/journey">Back to the red building</a></li>
        </ul>
      </main>
      <SiteFoot />
    </div>
  );
}
