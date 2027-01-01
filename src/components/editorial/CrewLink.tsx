'use client';
/**
 * The crew's names and their photographs are two views of the same people: pointing at one, tapping it or reaching it by
 * keyboard lights both ([data-person] is who). The names and photographs themselves are the server's, and stay out of the
 * page's script.
 *
 * And a domain asked for by the page's address (/team#marketing) is shown here, where this is what is shown: the address is the
 * small screen's list's, in the page itself.
 */
import { useEffect, useRef, type ReactNode } from 'react';

export function CrewLink({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  const region = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = region.current;
    if (!root) return;
    const people = [...root.querySelectorAll<HTMLElement>('[data-person]')];
    const who = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('[data-person]')?.dataset.person ?? null : null);
    let active: string | null = null;
    const show = (id: string | null) => {
      if (id === active) return;
      active = id;
      root.dataset.hasActive = String(id !== null);
      for (const el of people) {
        el.dataset.active = String(el.dataset.person === id);
        el.setAttribute('aria-pressed', String(el.dataset.person === id));
      }
    };
    /** Nobody: and the keyboard's place let go of, if it was here. */
    const clear = () => {
      if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      show(null);
    };
    const off = new AbortController();
    const sentTo = () => {
      const domain = location.hash.length > 1 && root.checkVisibility?.() !== false && root.querySelector(`[data-domain="${CSS.escape(decodeURIComponent(location.hash.slice(1)))}"]`);
      if (domain) domain.scrollIntoView();
    };
    sentTo();
    window.addEventListener('hashchange', sentTo, { signal: off.signal });
    const on = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void) => root.addEventListener(type, f, { signal: off.signal });
    on('pointerover', (e) => { const id = who(e.target); if (e.pointerType === 'mouse' && id) show(id); });
    on('pointerleave', (e) => { if (e.pointerType === 'mouse') show(who(root.contains(document.activeElement) ? document.activeElement : null)); });
    on('pointerdown', (e) => { if (!who(e.target)) clear(); });
    on('focusin', (e) => { const id = who(e.target); if (id) show(id); });
    on('focusout', (e) => { if (!root.contains(e.relatedTarget as Node | null)) show(null); });
    on('click', (e) => { const id = who(e.target); if (id) show(id); });
    on('keydown', (e) => { if (e.key === 'Escape') clear(); });
    document.addEventListener('pointerdown', (e) => { if (e.target instanceof Node && !root.contains(e.target)) show(null); }, { passive: true, signal: off.signal });
    return () => off.abort();
  }, []);
  return (
    <section ref={region} className="crew-people" data-has-active="false" aria-labelledby={labelledBy}>
      {children}
    </section>
  );
}
