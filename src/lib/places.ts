/**
 * Where this tab has been on this site, as far as the browser tells (the Navigation API: not every browser has it). The journey
 * and the pages are each kept by the browser when the visitor goes over to the other; gone back to, rather than opened anew, they
 * are there at once, as they were.
 */
interface Entry {
  key: string;
  url: string | null;
}
interface Places {
  entries: () => Entry[];
  currentEntry: (Entry & { index: number }) | null;
  traverseTo: (key: string) => { committed: Promise<unknown>; finished: Promise<unknown> };
}
const places = () => (window as unknown as { navigation?: Places }).navigation;
/** Whether the browser tells. */
export const tells = () => !!places()?.currentEntry;

const isAt = (path: string) => (e: Entry | undefined) => !!e?.url && new URL(e.url).pathname.replace(/(.)\/$/, '$1') === path;

/** To the page at `path` that this tab was last on `before` this one, or that is the very next `after` it; or else opens `address`. */
export function goTo(path: string, which: 'before' | 'after', address = path) {
  const open = () => window.location.assign(address);
  const all = places();
  const here = all?.currentEntry?.index ?? -1;
  const seen = here < 0 ? [] : all!.entries();
  const place = which === 'before' ? seen.slice(0, here).reverse().find(isAt(path)) : [seen[here + 1]].find(isAt(path));
  if (!place) return open();
  const going = all!.traverseTo(place.key);
  going.committed.catch(open);
  going.finished.catch(() => undefined);
}
