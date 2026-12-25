import { PAGES } from '@/components/page/pages';

/**
 * Any address the site doesn't have. In the pages' manner, with its few styles in it: what this file imports, Next sends
 * with every other page as well.
 */
const STYLE = `
.lost{display:flex;flex-direction:column;min-height:100vh;padding:14px max(16px,1.5vw) 28px;background:#080808;color:#d2d0c9;font-weight:600;letter-spacing:-.01em}
.lost header{display:flex;justify-content:space-between;align-items:center;min-height:46px}
.lost a{text-decoration:none}.lost a:focus-visible{outline:2px solid;outline-offset:3px}
.lost main{flex:1;padding:clamp(40px,9vw,150px) 0}
.lost p{margin:0;color:#898883;font-size:clamp(16px,1.35vw,24px);line-height:1.2}
.lost h1{max-width:12ch;margin:18px 0 34px;font-size:clamp(50px,9.4vw,170px);font-weight:600;line-height:.9;letter-spacing:-.06em}
.lost ul{display:flex;flex-wrap:wrap;gap:10px;margin:0;padding:0;list-style:none}
.lost .act{display:inline-flex;align-items:center;min-height:48px;padding:0 18px;border:1px solid #55544f;line-height:1.15}
.lost .act:hover{border-color:#d2d0c9}.lost .act.first{background:#d2d0c9;border-color:#d2d0c9;color:#080808}
.lost nav{border-top:1px solid #30302d;padding-top:8px}.lost nav ul{gap:0 26px}.lost nav a{display:inline-flex;align-items:center;min-height:44px}.lost nav a:hover{text-decoration:underline;text-underline-offset:.2em}
`;

export default function NotFound() {
  return (
    <div className="lost">
      <style dangerouslySetInnerHTML={{ __html: STYLE }} />
      <header>
        <a href="/archive" aria-label="ACM-CEG Student Chapter — home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/offer/logo.webp" alt="" width={74} height={40} />
        </a>
        <a className="act" href="/journey">3D journey →</a>
      </header>
      <main>
        <p>404 · Off the map</p>
        <h1>This room doesn’t exist.</h1>
        <ul aria-label="Where to go">
          <li><a className="act first" href="/events">All events</a></li>
          <li><a className="act" href="/archive">The chapter in print</a></li>
          <li><a className="act" href="/journey">Back to the red building</a></li>
        </ul>
      </main>
      <nav aria-label="Every page">
        <ul>{PAGES.map((p) => <li key={p.href}><a href={p.href}>{p.label}</a></li>)}</ul>
      </nav>
    </div>
  );
}
