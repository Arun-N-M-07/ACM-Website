/** On the pages' home, for whoever has done the journey (page.css shows it: html[data-journey='done']): where they are, and the way back to it. */
export function Replay() {
  return (
    <aside className="page-replay" aria-label="The 3D journey">
      <p>Welcome back. You have travelled the journey; this is the chapter, page by page.</p>
      <a className="page-act" data-first="true" href="/journey">Replay the 3D journey →</a>
    </aside>
  );
}
