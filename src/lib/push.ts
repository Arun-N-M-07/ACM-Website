/**
 * Whether a wheel's movement is somebody's hand, or what is left of a scroll. A trackpad goes on sending for a second or two after the
 * fingers have left it, and nothing in what it sends says so; but what is left of a scroll dies away, and a hand doesn't. So where a scroll
 * has got to its end, and the next one is to go on from there into something else, it is asked here whose it is.
 */

/**
 * It is a hand's again after this long without it (ms); or when it goes this many times as fast as it had come down to, and by this much
 * (px a ms, over the last WHILE); or when, so long after it got there, it is still nearly as fast. (Either for a moment, SURE, and not only
 * for one uneven movement; what it did meanwhile isn't lost.)
 */
export const PAUSE = 90;
const WHILE = 120;
const GROWS = 1.6;
const AND_BY = 0.2;
const STEADY = { after: 320, still: 0.88 };
const SURE = 40;

export class Push {
  /** Its last movements: when they were made, and how far they went. */
  private last: [number, number][] = [];
  private begun = 0;
  /** How slow it had come down to (px a ms); how fast it was as it got to the end, and when. */
  private low = 0;
  private then = 0;
  private there = 0;
  /** Since when it has looked like a hand's, and what that has done since (px). */
  private seems = 0;
  private owed = 0;

  /** When it last moved. */
  get at() {
    return this.last.at(-1)?.[0] ?? -1e9;
  }
  /** Nothing is known of it. */
  forget() {
    Object.assign(this, { last: [], begun: 0, low: 0, then: 0, there: 0, seems: 0, owed: 0 });
  }
  /** It has just got to where it can go no further: what comes next is the rest of it. */
  ends(now: number) {
    Object.assign(this, { last: [[now, 0]], begun: now, low: Infinity, there: 0, seems: 0, owed: 0 });
  }
  /** Moved again, `far` px, at the end or not: how far a hand that is another one has moved it since; 0, if it is still the same scroll. */
  another(made: number, far: number, atEnd: boolean) {
    const paused = made - this.at > PAUSE;
    if (paused) Object.assign(this, { last: [], begun: made, low: Infinity, there: 0, seems: 0, owed: 0 });
    this.last.push([made, far]);
    while (this.last[0][0] < made - WHILE) this.last.shift();
    // (Not told by its first few: they come unevenly.)
    if (made - this.begun < WHILE) return paused ? far : 0;
    const pace = this.last.reduce((sum, [, d]) => sum + d, 0) / WHILE;
    this.low = Math.min(pace, this.low);
    if (atEnd && !this.there) Object.assign(this, { there: made, then: pace });
    const grows = pace > this.low * GROWS + AND_BY;
    const steady = this.there > 0 && made - this.there > STEADY.after && pace > this.then * STEADY.still;
    if (!grows && !steady) return (this.seems = this.owed = 0);
    if (!this.seems) this.seems = made;
    this.owed += far;
    if (made - this.seems < SURE) return 0;
    const { owed } = this;
    Object.assign(this, { low: pace, seems: 0, owed: 0 });
    return owed;
  }
}

/** How far a wheel's event goes down the page (px); 0, if it is the browser's (a pinch), or goes across. */
export const wheeled = (e: WheelEvent) => (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) ? 0 : e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1));
