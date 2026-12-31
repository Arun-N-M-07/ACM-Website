/**
 * Whether this visitor hears the site. It is silent until somebody asks for its sound: at one of its speakers (the front door, the journey's bar, the pages'),
 * or by going into the journey, whose score is part of it. What was said last goes for as long as this tab is open, from one page of the site to the next; and
 * that somebody wants it is remembered for the next visit, too.
 *
 * Whatever makes sound is fetched only then: this is all that the front door and the pages carry of it.
 */
const KEY = 'acm-ceg-sound';
const kept = (store: 'sessionStorage' | 'localStorage') => {
  try {
    return window[store].getItem(KEY);
  } catch {
    return null;
  }
};

/** What was said: yes, no, or nothing yet. */
export function asked(): boolean | null {
  const said = kept('sessionStorage') ?? kept('localStorage');
  return said === null ? null : said === 'on';
}
/** `atSpeaker`: in so many words, and so for the next visit as well. */
export function say(on: boolean, atSpeaker = true) {
  try {
    sessionStorage.setItem(KEY, on ? 'on' : 'off');
    if (atSpeaker && on) localStorage.setItem(KEY, 'on');
    else if (atSpeaker) localStorage.removeItem(KEY);
  } catch {
    // (It is asked for again on the next page.)
  }
}

/** (One for the page, however often it is switched.) */
let made: AudioContext | undefined;
/** Inside the press that asks for it, where alone a browser lets sound begin: what it will be played in, going already as the rest is fetched. */
export function begin(): AudioContext | undefined {
  try {
    if (made && made.state !== 'closed') {
      void made.resume().catch(() => undefined);
      return made;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    made = new Ctx();
    void made.resume().catch(() => undefined);
    return made;
  } catch {
    return undefined;
  }
}
