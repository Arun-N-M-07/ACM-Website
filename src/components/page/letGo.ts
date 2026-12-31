/**
 * What is pressed with the mouse, or a finger, keeps no focus: its ring would come up round it later, at the next key or on
 * coming back to the window, as if something were wrong with it. (By keyboard, one's place is kept, and shown.)
 */
export function letGoOfWhatIsPressed(within: Document | Element) {
  const pressed = (e: Event) => {
    if (!(e as MouseEvent).detail) return;
    // (After this press: a choice of the gallery's is given the focus once its label has been told of it.)
    window.setTimeout(() => document.activeElement?.closest<HTMLElement>('a, button, summary, input')?.blur());
  };
  // (`auxclick`: with the other buttons, which open a menu, or a new tab.)
  for (const type of ['click', 'auxclick']) within.addEventListener(type, pressed);
  return () => {
    for (const type of ['click', 'auxclick']) within.removeEventListener(type, pressed);
  };
}
