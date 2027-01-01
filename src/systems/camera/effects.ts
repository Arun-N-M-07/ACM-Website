/**
 * Screen-space effects driven by the camera system and applied by the DOM
 * overlay (CSS filter / vignette): cheaper and more controllable than a
 * post-processing pass for a brief, subtle moment.
 */
export const fx = {
  /** Canvas blur in px (impact). */
  blur: 0,
  /** Extra vignette 0..1 (impact, descent). */
  vignette: 0,
  /** Full-screen fade to black 0..1 (reduced-motion cuts, jumps). */
  fade: 0,
  /** White camera flash 0..1 (the VDM studio). */
  flash: 0,
  /** At the end of the journey, how much of the world the mosaic has closed over 0..1 (components/experience/passage; components/mosaic). */
  wall: 0,
  /** Original end-of-journey light-to-ink dissolve, composed over the finished frame. */
  dust: 0,
  /** The world isn't drawn: the mosaic is over all of it; or, on a phone, the whole of the GPU is wanted for that. What there is to be seen of it is the last picture there was. */
  still: false,
  /**
   * The dark between somewhere in the journey and the chapter's pages 0..1, over everything (components/experience/passage): it is the
   * page's own, so where one ends and the other begins there is nothing to see. (From its end it is the mosaic.)
   */
  dusk: 0,
  /** An event's record covers all of the world for now: it isn't drawn, and the grain over it rests. */
  under: false,
};
