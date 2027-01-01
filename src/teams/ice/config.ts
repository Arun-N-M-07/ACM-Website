/**
 * The ice of the Crew's cards, CORE's and the six domains', in numbers. Whatever about it can be turned is turned here, and only here.
 *
 * They were measured on the block of ice at igloo.inc, filmed at sixty pictures a second while a cursor went over it in every way it can
 * (docs/TEAMS_WORLD.md, 12). Lengths there were taken in heights of the window; a window is four metres high where a card of ours hangs
 * (layout.ts), so what is a length here is on the screen what it is there.
 */
export const ICE = {
  /** The net in it: how far from one knot to the next (m), and how far a knot is off its place at most (of that). */
  net: { cell: 0.047, stray: 0.42 },

  /**
   * The cursor: how fast it goes before anything answers and when all of it does (heights of the window a second), over how long that is
   * taken (s), and how broad it is itself (m from its middle).
   */
  hand: { still: 0.03, full: 0.2, over: 0.04, broad: 0.018 },

  /**
   * The wave that runs out from its way: how fast (m/s), in how long it fades as it goes (s), and how uneven its front is (of its way);
   * and in how long a place it has been through is rested (s): until then that only answers what is stronger than what it had.
   */
  wave: { pace: 0.6, fade: 0.36, uneven: 0.16, rested: 0.8 },

  /**
   * The light in the net, as bright as it is on the screen (0..1): how long before the front a place begins to glow and how fast it is over
   * (s); what is left of it then, and for how long (s). How strong all of it is in the scene's own light; how thick a thread is and how far
   * its glow goes (CSS px), and how much glow there is.
   */
  light: { before: 0.055, flash: 0.055, left: 0.24, leftFor: 0.6, strength: 2.4, thread: 0.55, glow: 6, glows: 0.16 },

  /**
   * The frost where the wave has been: how rough the glass still is there, how much of its frosted look it keeps all the same (it is a card,
   * not a hole in one), how long the frost stays away and how long it takes to come back (s).
   */
  frost: { bare: 0.05, veil: 0.35, away: 0.7, back: 1.6 },

  /**
   * What is heard: how loud all of it is (a layer's level: systems/audio/sfx); the cursor's pace that is well on the way to that (heights of
   * the window a second) and how steeply it comes; how fast it rises, for a cursor that takes a second for the height of the window (a
   * second: twice as fast, twice as soon); and in how long it dies away (s).
   */
  sound: { pace: 0.15, bend: 1.4, rise: 2.2, fall: 0.31 },
};
