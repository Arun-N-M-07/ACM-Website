import { PAGES } from '@/components/page/pages';

/**
 * Any address the site doesn't have. In the pages' manner, with its few styles in it: what this file imports, Next sends
 * with every other page as well.
 */
const STYLE = `
.lost{display:flex;flex-direction:column;min-height:100vh;padding:8px max(20px,env(safe-area-inset-right,0px)) 28px max(20px,env(safe-area-inset-left,0px));background:#080808;color:#f1f0eb;font-family:-apple-system,BlinkMacSystemFont,var(--font-family);font-weight:600;letter-spacing:-.005em}
.lost header{display:flex;justify-content:space-between;align-items:center;min-height:46px}
.lost a{text-decoration:none}.lost a:focus-visible{outline:2px solid;outline-offset:3px}
.lost header a{display:flex;align-items:center;min-height:44px}
.lost main{flex:1;padding:44px 0}
.lost p{margin:0;color:#898883;font-size:17px;font-weight:500;line-height:1.2}
.lost h1{max-width:12ch;margin:8px 0 28px;font-size:clamp(34px,10vw,48px);font-weight:700;line-height:1.07;letter-spacing:-.028em;text-wrap:balance}
.lost ul{display:flex;flex-wrap:wrap;gap:10px;margin:0;padding:0;list-style:none}
.lost .act{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 20px;border-radius:25px;background:rgba(255,255,255,.11);line-height:1.15}
.lost header .act{padding:0 16px;font-size:15px}
.lost .act.first{background:#f1f0eb;color:#0b0b0c}
.lost nav{border-top:1px solid rgba(255,255,255,.1);padding-top:14px;font-weight:500;color:#c3c1ba}.lost nav ul{gap:0 26px}.lost nav a{display:inline-flex;align-items:center;min-height:44px}.lost nav a:hover{text-decoration:underline;text-underline-offset:.2em}
@media not all and (max-width:1000px){
.lost{--text:clamp(18px,calc(8px + 1vw),26px);padding:10px max(clamp(16px,1.5vw,32px),calc((100% - 1940px)/2)) 28px;font-size:calc(var(--text)/1.2)}
.lost main{display:grid;align-content:center;padding:64px 0}.lost p{font-size:calc(var(--text)*1.2);font-weight:400}
.lost h1{max-width:none;margin:12px 0 36px;font-size:calc(var(--text)*3.583);line-height:1.04;letter-spacing:-.034em}
.lost .act{min-height:calc(var(--text)*2.1);padding:0 calc(var(--text)*.85);border-radius:10px}.lost header .act{min-height:42px;padding:0 16px;font-size:clamp(15px,1.2vw,19px);font-weight:500}
.lost .act:hover{background:rgba(255,255,255,.18)}.lost .act.first:hover{background:#fff}
}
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
