/** On the pages' home, for whoever has done the journey, or comes straight from its end (page.css shows it: html[data-journey='done'], [data-from='end']): where they are, and the way back to it. */
export function Replay() {
  return (
    <aside className="page-replay" aria-label="The 3D journey">
      <p className="if-back">Welcome back. You have travelled the journey; this is the chapter, page by page.</p>
      <p className="if-just">That was the journey. This is the chapter, page by page. To go back, scroll up.</p>
      <a className="page-act" data-first="true" href="/journey">Replay the 3D journey →</a>
    </aside>
  );
}
