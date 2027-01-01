/**
 * The intro, set going: plain DOM work on the markup in Offer.tsx. It picks the film for the shape of the
 * screen and the formats the browser plays, keeps the picture and the drawing fitted to the screen, and
 * moves the page through its states (data-state on .offer; offer.css does the rest from it):
 *
 *   wait      nothing yet
 *   film      the figure walks out of the doorway, stops, raises an arm and opens a hand
 *   choice    the film's last frame, held; the charge breaks out of the pills and the two ways in are written
 *   holding   red was taken before the journey behind this page was ready: the pill glows in the hand until it is
 *   leaving   the picture goes dark
 *   gone      into the journey behind it (red: World.tsx), or on to the page that was chosen
 *
 * The film never keeps anyone waiting. With reduced motion, a data saver or a very slow connection, after a
 * Skip (remembered until Replay), coming Back from the page that was chosen, or when the film can't start or
 * stops moving, it is the choice straight away.
 *
 * This function is also sent as text inside the page (OfferStart), so that the film starts as the page
 * arrives and not once the site's JavaScript has. So it uses nothing from outside itself, and no syntax the
 * oldest supported browsers lack (no `?.`, no `??`).
 */
import type { Pill, View } from './art';

export interface OfferSetup {
  /** Where the red pill leads, and the names it can be opened at (#events, #prodigy…). */
  journey: string;
  sections: string[];
  /** Where the blue pill leads. */
  archive: string;
}

/** `draw`: a pill's electricity, for a shape of screen (charge.ts). */
export function startOffer(setup: OfferSetup, draw: (view: View, pill: Pill) => string) {
  const root = document.querySelector<HTMLElement>('.offer');
  if (!root || root.hasAttribute('data-on')) return;
  root.setAttribute('data-on', '');

  // The journey used to live at /: addresses shared then (/#events, /#prodigy, /?debug) still lead into it.
  const name = location.hash.slice(1);
  if (setup.sections.indexOf(name) >= 0 || /[?&](debug|quality)\b/.test(location.search)) {
    location.replace(setup.journey + location.search + location.hash);
    return;
  }
  if (name === 'archive') {
    location.replace(setup.archive);
    return;
  }

  /** What it remembers, where storage is allowed: a Skip, for good; the page being left for, while this tab is open. */
  const SKIP = 'acm-ceg-intro';
  const GOING = 'acm-ceg-intro-going';
  /** (Set as the visitor comes Back from the journey opened in place: World.tsx.) */
  const BACK = 'acm-ceg-intro-back';
  const recall = (store: 'localStorage' | 'sessionStorage', key: string) => {
    try {
      return window[store].getItem(key);
    } catch (e) {
      return null;
    }
  };
  const keep = (store: 'localStorage' | 'sessionStorage', key: string, value: string | null) => {
    try {
      if (value === null) window[store].removeItem(key);
      else window[store].setItem(key, value);
    } catch (e) {
      // (Storage is off: nothing is remembered.)
    }
  };


  const video = root.querySelector('video') as HTMLVideoElement;
  const button = root.querySelector('.offer-skip') as HTMLButtonElement;
  const waiting = root.querySelector('.offer-wait');
  const electricity = root.querySelector('.offer-charges') as HTMLElement;
  const stills = Array.from(root.querySelectorAll<HTMLImageElement>('.offer-still'));
  const ways = Array.from(root.querySelectorAll<HTMLAnchorElement>('.offer-way'));

  const device = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
  const net = device.connection;
  const saver = !!net && (!!net.saveData || /(^|-)2g$/.test(net.effectiveType || ''));
  /**
   * The journey behind this page (World.tsx): '' on its way, building, ready; or none — its pill then leads to /journey.
   * (Not for someone saving data, nor a device with too little memory to hold it beside the film.)
   */
  const world = () => root.getAttribute('data-world') || '';
  if (saver || (device.deviceMemory || 8) <= 2) root.setAttribute('data-world', 'none');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Each film's shape, when its figure comes to a stop (s), and how wide its smaller version is. */
  const FILMS = {
    wide: { ratio: 2560 / 1440, stops: 3.85, small: 1920 },
    tall: { ratio: 1080 / 2304, stops: 3.85, small: 720 },
  };
  /** (The files are cached for a week: a new cut of the film or its stills takes a new number.) */
  const CUT = '?3';
  let view: View | '' = '';
  /** How many of the screen's own pixels the picture is across, as the film begins. */
  let across = 0;
  let reel = '';
  let offered = false;
  let played = false;

  const state = () => root.getAttribute('data-state');
  const go = (next: 'wait' | 'film' | 'choice' | 'holding' | 'leaving' | 'gone') => {
    root.setAttribute('data-state', next);
    if (!skyAt) skyAt = requestAnimationFrame(dawn);
  };

  // ── Behind a phone's clock ───────────────────────────────────────────────

  /**
   * The strip there is the browser's own, all of one colour: the one it finds in a bar along the top of the page (iPhones from
   * iOS 26), or the page's theme-color (before that, and Android). It is given the film's, as it is along its top edge at
   * each moment, and the film comes out of that under it (offer.css, .offer-sky).
   */
  const sky = root.querySelector<HTMLElement>('.offer-sky');
  const bars = Array.from(root.querySelectorAll<HTMLElement>('.offer-bar'));
  /** How light the film is there (0 to 255) at each second of it, 0.114 of the way down; and what is kept over the open hand, where the figure is dark and the haze about it isn't. (Measured from the film: a new cut of it has its own.) */
  const LIGHT = [[0.4, 0], [1, 9], [1.4, 17], [2.1, 24], [4, 23], [5.2, 12]];
  const HAND = 12;
  /** How much lighter or darker than that the film is at the top of this screen; and whether it ends in the dark before it, at rest. */
  let lighter = 1;
  let ends = false;
  let skyAt = 0;
  let bright = 0;
  let painted = -1;
  let paintedAt = 0;
  let turn = 0;
  let theme: HTMLMetaElement | null = null;
  const lightAt = (t: number) => {
    let i = 0;
    while (i < LIGHT.length - 1 && LIGHT[i + 1][0] < t) i++;
    if (i === LIGHT.length - 1) return LIGHT[i][1];
    const from = LIGHT[i];
    const to = LIGHT[i + 1];
    return from[1] + (to[1] - from[1]) * Math.max(0, Math.min(1, (t - from[0]) / (to[0] - from[0])));
  };
  const paint = (to: number) => {
    const c = 'rgb(' + Math.round(to * 0.93) + ',' + to + ',' + Math.round(to * 0.985) + ')';
    if (sky && bars.length > 1) {
      turn = 1 - turn;
      sky.style.backgroundColor = bars[turn].style.backgroundColor = c;
      bars[turn].setAttribute('data-now', '');
      bars[1 - turn].removeAttribute('data-now');
    }
    // (Its own, before the page's: that one is React's.)
    if (!theme) {
      theme = document.createElement('meta');
      theme.name = 'theme-color';
      document.head.insertBefore(theme, document.head.firstChild);
    }
    theme.content = c;
  };
  const dawn = (now: number) => {
    const s = state();
    let want = ends ? 0 : HAND;
    if (s === 'film') want = Math.min(70, lightAt(video.currentTime) * lighter);
    // (Into the dark of what comes next: .offer-next.)
    else if (s === 'leaving' || s === 'gone') want = root.getAttribute('data-lit') === 'blue' ? 8 : 5;
    else if (s === 'wait') want = 0;
    bright += Math.max(-1.5, Math.min(1.5, want - bright));
    if (Math.round(bright) !== painted && now - paintedAt > 40) {
      paintedAt = now;
      paint((painted = Math.round(bright)));
    }
    skyAt = s === 'film' || bright !== want || painted !== Math.round(want) ? requestAnimationFrame(dawn) : 0;
    if (skyAt || s !== 'gone') return;
    // (The journey has a colour of its own for it: components/experience/ClockStrip.)
    bars.forEach((bar) => bar.removeAttribute('data-now'));
    if (theme) theme.remove();
    theme = null;
  };

  // ── The picture ──────────────────────────────────────────────────────────

  /** The stills for this shape of screen: the plain one first; the two lit ones after it, once the hand is open. */
  const pictures = () => {
    stills.forEach((img, i) => {
      const src = '/offer/hold-' + view + '-' + img.getAttribute('data-still') + '.webp' + CUT;
      if (img.getAttribute('src') === src) return;
      img.removeAttribute('data-here');
      if (i === 0 || (offered && stills[0].hasAttribute('data-here'))) img.setAttribute('src', src);
    });
  };
  // (Each is shown once it is all there: on a slow line a picture arrives a strip at a time.)
  stills.forEach((img) =>
    img.addEventListener('load', () => {
      img.setAttribute('data-here', '');
      pictures();
    }),
  );

  /** Everything is placed from the real size of the screen: phones, folding phones, tablets, laptops, ultrawides. */
  const fit = () => {
    // (Without the small viewport unit, the height the screen really has.)
    if (!(window.CSS && CSS.supports && CSS.supports('height', '100svh'))) root.style.height = window.innerHeight + 'px';
    const W = root.clientWidth;
    const H = root.clientHeight;
    const side = W / H >= 1.2;
    const shape: View = side ? 'wide' : 'tall';
    const film = FILMS[shape];
    // Where the picture comes to rest.
    let h: number;
    let y: number;
    if (side) {
      // All of it, leaving the words their room; in a squarer window, where that leaves much over, lowered towards the middle.
      h = Math.min(H, W / 1.69);
      y = H - h > H * 0.1 ? (H * 0.94 - h) * 0.65 : 0;
    } else {
      // Upright it stands on the bottom of the screen: the words end (0.861 of the way down it) a thumb's width above
      // that, and over the hand there is as much of the figure as there is room for. It fills the screen's width, or more
      // if it takes more to reach the top; less only where the words would touch the sides, or the chest be cut off.
      const floor = H - Math.max(30, Math.min(H * 0.06, 64));
      h = Math.min(Math.max(W / film.ratio, floor / 0.861), (W - 36) / 0.778 / film.ratio, floor / 0.694);
      y = floor - h * 0.861;
    }
    const w = h * film.ratio;
    // It starts as large as it takes to fill the screen (upright, around the doorway: 0.477 of the way down).
    const door = y + h * 0.477;
    const cover = side ? Math.max(W / w, H / h) : Math.max(W / w, door / (h * 0.477), (H - door) / (h * 0.523));
    across = w * cover * (window.devicePixelRatio || 1);
    lighter = Math.exp((Math.max(0, h * 0.477 * cover - door) / (h * cover) - 0.114) * 7.5);
    ends = y > 1;
    const place = (left: number, top: number, k: number) => 'translate(' + left.toFixed(1) + 'px,' + top.toFixed(1) + 'px) scale(' + k.toFixed(4) + ')';
    const put = (key: string, value: string) => root.style.setProperty(key, value);
    put('--w', w.toFixed(2) + 'px');
    put('--h', h.toFixed(2) + 'px');
    put('--x', ((W - w) / 2).toFixed(2) + 'px');
    put('--y', y.toFixed(2) + 'px');
    put('--cover', place((W - w * cover) / 2, side ? (H - h * cover) / 2 : door - h * 0.477 * cover, cover));
    put('--rest', place((W - w) / 2, y, 1));
    // How much of it is below the screen: it is dark by the time it gets there.
    put('--below', (Math.max(0, (y + h - H) / h) * 100).toFixed(2) + '%');
    // A phone on its side has room to spare beside the picture: the words are written a little larger there.
    put('--hand', side ? Math.max(1, Math.min(470 / H, 1 + ((W - w) / w) * 1.6, 1.32)).toFixed(3) : '1');
    put('--logo', Math.max(26, Math.min(Math.min(W, H) * 0.05, 40)).toFixed(1) + 'px');
    // Where the picture ends before the screen does, at the sides or at the top, it ends in the dark (offer.css).
    const flag = (key: string, on: boolean) => (on ? root.setAttribute(key, '') : root.removeAttribute(key));
    flag('data-bars', w < W - 2);
    flag('data-head', y > 1);
    if (shape !== view) {
      view = shape;
      root.setAttribute('data-view', shape);
      if (offered) grow(true);
      pictures();
    }
  };

  // ── The charge ───────────────────────────────────────────────────────────

  /**
   * The electricity (charge.ts), kept in check. Now and then a pulse runs out along a pill's arc (data-run), and as it
   * arrives the arc jumps to another way (data-strike), which burns white for an instant (data-hit) and lights the hand
   * (data-flash). Every few seconds and at no set time; again and again while someone reaches for that pill, and not for
   * the other one meanwhile; never in a tab nobody is looking at. How all that looks is in offer.css.
   */
  interface Charge {
    pill: Pill;
    /** Which of its three strikes stands; -1 before the first. */
    strike: number;
    timer: number;
  }
  const charges: Charge[] = [
    { pill: 'red', strike: -1, timer: 0 },
    { pill: 'blue', strike: -1, timer: 0 },
  ];
  const arcs = (c: Charge) => root.querySelector('.offer-charge[data-pill=' + c.pill + ']');
  /** Sets one of a drawing's marks, or clears it. (There may be none to mark: see surge.) */
  const mark = (c: Charge, name: string, value: string | null) => {
    const own = arcs(c);
    if (!own) return;
    if (value === null) own.removeAttribute(name);
    else own.setAttribute(name, value);
  };
  const strike = (c: Charge, n: number) => {
    c.strike = n;
    mark(c, 'data-strike', String(n));
  };
  let grown: View | '' = '';
  /** (Some milliseconds of work: done while the film runs, one pill at a time; at the latest when it is wanted.) */
  const grow = (both: boolean) => {
    if (!view) return;
    if (grown !== view) electricity.innerHTML = '';
    grown = view;
    for (let i = 0; i < charges.length; i++) {
      const c = charges[i];
      if (arcs(c)) continue;
      electricity.insertAdjacentHTML('beforeend', draw(view, c.pill));
      if (c.strike >= 0) strike(c, c.strike);
      if (!both) return;
    }
  };
  const rest = (c: Charge) => {
    const reached = root.getAttribute('data-lit') === c.pill;
    c.timer = window.setTimeout(() => surge(c), reached ? 250 + Math.random() * 500 : c.pill === 'red' ? 3600 + Math.random() * 4200 : 2800 + Math.random() * 3400);
  };
  const surge = (c: Charge) => {
    window.clearTimeout(c.timer);
    if (state() !== 'choice') return;
    const lit = root.getAttribute('data-lit');
    if (document.hidden || (lit && lit !== c.pill)) return rest(c);
    // (The drawing, if it has gone: React empties what it is kept in when it draws this page again, as it does after every
    // change to the code while the site is being worked on.)
    grow(true);
    mark(c, 'data-run', String(Math.max(c.strike, 0)));
    c.timer = window.setTimeout(() => {
      strike(c, (c.strike + 1) % 3);
      mark(c, 'data-hit', String(c.strike));
      root.setAttribute('data-flash', c.pill);
      c.timer = window.setTimeout(() => {
        mark(c, 'data-hit', null);
        c.timer = window.setTimeout(() => {
          mark(c, 'data-run', null);
          root.removeAttribute('data-flash');
          rest(c);
        }, 460);
      }, 240);
    }, 430);
  };
  const quiet = (c: Charge) => {
    window.clearTimeout(c.timer);
    c.strike = -1;
    ['data-run', 'data-hit', 'data-strike'].forEach((name) => mark(c, name, null));
  };
  /** The first strike: a moment before its words are written (art.ts). */
  const wake = (c: Charge) => {
    if (calm) strike(c, 0);
    else c.timer = window.setTimeout(() => surge(c), c.pill === 'red' ? 420 : 1300);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) root.setAttribute('data-away', '');
    else root.removeAttribute('data-away');
  });
  window.setTimeout(() => grow(false), 900);
  window.setTimeout(() => grow(false), 1200);

  // ── The film ─────────────────────────────────────────────────────────────

  let fading = 0;
  /** The charge is out, and its light on the hand. */
  const dark = () => {
    window.clearTimeout(fading);
    root.removeAttribute('data-again');
    root.removeAttribute('data-flash');
    charges.forEach(quiet);
  };

  const choice = () => {
    if (state() !== 'film' && state() !== 'wait') return;
    dark();
    video.pause();
    // (A film that never got going stops arriving too, and leaves a slow line to the pictures.)
    if (!played && reel) {
      reel = '';
      video.removeAttribute('src');
      video.load();
    }
    offered = true;
    root.setAttribute('data-near', '');
    grow(true);
    go('choice');
    charges.forEach(wake);
    pictures();
    button.textContent = played ? 'Replay' : 'Play intro';
  };

  /**
   * The smallest file this browser says it plays: AV1, or H.264 (everything). AV1 is there in two sizes, of much the same
   * weight: the larger for a screen with the pixels to show it, on a device with the strength to play it while the
   * journey is being built.
   */
  const best = () => {
    const large = !!view && across > FILMS[view].small * 1.1 && (device.hardwareConcurrency || 8) >= 4 && (device.deviceMemory || 8) >= 4;
    const kinds = [
      large ? ['.webm', 'video/webm; codecs="av01.0.12M.08"'] : ['-small.webm', 'video/webm; codecs="av01.0.08M.08"'],
      ['.mp4', 'video/mp4; codecs="avc1.640028"'],
    ];
    for (let i = 0; i < kinds.length; i++) if (video.canPlayType(kinds[i][1])) return kinds[i][0];
    return '';
  };

  // A phone may refuse to start any film (low power mode): then it is the choice at once. (A file that can't be
  // played is another matter: the error below.)
  const roll = () => {
    const started = video.play() as Promise<void> | undefined;
    if (started) {
      started.catch((e) => {
        if (e && e.name === 'NotAllowedError') choice();
      });
    }
  };

  const film = () => {
    root.removeAttribute('data-lit');
    root.removeAttribute('data-rolling');
    const kind = best();
    if (!kind) return choice();
    button.textContent = 'Skip intro';
    // Asked for over the open hand, the words, the charge and the hand first go out together, where they are, while the film
    // goes back to its start (its first moments are dark); only then is the picture as large as the film begins.
    const begin = () => {
      if (video.seeking) {
        fading = window.setTimeout(begin, 40);
        return;
      }
      dark();
      root.removeAttribute('data-near');
    };
    window.clearTimeout(fading);
    if (state() === 'choice' && !calm) {
      root.setAttribute('data-again', '');
      fading = window.setTimeout(begin, 320);
    } else begin();
    go('film');
    const src = '/offer/film-' + view + kind + CUT;
    if (reel !== src) {
      reel = src;
      video.src = src;
    } else video.currentTime = 0;
    roll();
  };

  video.muted = true;
  video.addEventListener('playing', () => {
    played = true;
    root.setAttribute('data-rolling', '');
  });
  video.addEventListener('timeupdate', () => {
    if (state() === 'film' && view && video.currentTime > FILMS[view].stops) root.setAttribute('data-near', '');
  });
  video.addEventListener('ended', choice);
  // A format that fails after all: once more in the one everything plays, then without the film.
  video.addEventListener('error', () => {
    const plain = '/offer/film-' + view + '.mp4' + CUT;
    if (state() === 'film' && reel !== plain) {
      reel = plain;
      video.src = plain;
      roll();
    } else choice();
  });
  // Nobody waits on it: three seconds without a new frame, and it is the choice.
  let last = -1;
  let still = 0;
  const watch = window.setInterval(() => {
    if (!document.documentElement.contains(root)) return window.clearInterval(watch);
    if (state() !== 'film' || document.hidden) {
      still = 0;
      return;
    }
    still = video.currentTime === last ? still + 1 : 0;
    last = video.currentTime;
    if (still > 5) choice();
  }, 500);

  // ── The two ways in ──────────────────────────────────────────────────────

  const light = (pill: string | null) => {
    if (state() !== 'choice' || root.getAttribute('data-lit') === pill) return;
    if (pill) root.setAttribute('data-lit', pill);
    else root.removeAttribute('data-lit');
    // (Reached for, its charge answers at once.)
    if (!calm) charges.forEach((c) => c.pill === pill && c.strike >= 0 && !root.querySelector('.offer-charge[data-pill=' + c.pill + '][data-run]') && surge(c));
  };
  // The page a pill leads to is fetched as soon as someone reaches for it.
  const fetched: Record<string, boolean> = {};
  const fetchAhead = (href: string) => {
    if (saver || fetched[href]) return;
    fetched[href] = true;
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = href;
    document.head.appendChild(link);
  };

  let leaving = 0;
  let holding = 0;
  /** The picture goes dark, and then. */
  const leave = (then: () => void) => {
    window.clearTimeout(holding);
    go('leaving');
    leaving = window.setTimeout(then, calm ? 60 : 800);
  };
  const travel = (href: string) => {
    keep('sessionStorage', GOING, href);
    leave(() => location.assign(href));
  };
  const enter = () =>
    leave(() => {
      // (Nobody took it: the world has gone since. Its own page, then.)
      if (root.dispatchEvent(new Event('entered', { cancelable: true }))) return location.assign(setup.journey);
      go('gone');
      video.removeAttribute('src');
      video.load();
    });
  root.addEventListener('world', () => {
    if (state() !== 'holding') return;
    if (world() === 'ready') enter();
    else if (world() === 'none') travel(setup.journey);
  });
  /** Red, before the journey is ready: held in the hand until it is. If there is no sign of it, or no end to it, its own page, which counts. */
  const hold = () => {
    go('holding');
    const from = Date.now();
    const look = () => {
      if (Date.now() - from > (world() ? 60000 : 10000)) return travel(setup.journey);
      if (waiting && Date.now() - from > 500 && !waiting.textContent) waiting.textContent = 'Opening the journey…';
      holding = window.setTimeout(look, 500);
    };
    look();
  };

  ways.forEach((way) => {
    const pill = way.getAttribute('data-pill');
    const reach = () => {
      if (state() === 'choice' && (pill === 'blue' || world() === 'none')) fetchAhead(way.href);
      light(pill);
    };
    const letGo = () => light(null);
    // (Not mouseover: a browser also sends that by itself, for a pointer that hasn't moved, as this appears under it or on
    // coming Back to it.)
    way.addEventListener('mousemove', reach);
    way.addEventListener('focus', reach);
    way.addEventListener('touchstart', reach, { passive: true });
    way.addEventListener('mouseout', letGo);
    way.addEventListener('blur', letGo);
    way.addEventListener('touchcancel', letGo);
    // (A finger that slid off chose nothing; one that didn't is a click by then.)
    way.addEventListener('touchend', () => window.setTimeout(letGo, 400));
    way.addEventListener('click', (e) => {
      // (A click that asks for a new tab or window is the browser's.)
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (state() !== 'choice') return;
      reach();
      root.setAttribute('data-taken', '');
      if (pill === 'blue' || world() === 'none') return travel(way.href);
      root.dispatchEvent(new Event('enter'));
      if (world() === 'ready') enter();
      else hold();
    });
  });

  // ── Skip, and coming back ────────────────────────────────────────────────

  button.addEventListener('click', (e) => {
    // (Pressed by hand it keeps no focus, or its ring would stand over the film at the next key.)
    if (e.detail) button.blur();
    if (state() === 'film') {
      keep('localStorage', SKIP, 'skip');
      choice();
    } else if (state() === 'choice') {
      keep('localStorage', SKIP, null);
      film();
    }
  });
  // Back from the page that was chosen, with this one kept as it was left: the open hand again, not the exit.
  window.addEventListener('pageshow', (e) => {
    // (Kept with the journey open in it, it is still open.)
    if (!e.persisted || state() === 'gone') return;
    window.clearTimeout(leaving);
    window.clearTimeout(holding);
    keep('sessionStorage', GOING, null);
    root.removeAttribute('data-near');
    root.removeAttribute('data-lit');
    root.removeAttribute('data-taken');
    go('wait');
    fit();
    void root.offsetWidth;
    choice();
  });

  // (Turned over during the film, the screen is a different shape from the film: the choice, in the new one.)
  let settle = 0;
  const resized = () => {
    window.clearTimeout(settle);
    settle = window.setTimeout(() => {
      if (state() === 'gone') return;
      const was = view;
      fit();
      if (was !== view && state() === 'film') choice();
    }, 60);
  };
  window.addEventListener('resize', resized);
  window.addEventListener('orientationchange', resized);
  // (And the box itself: an iPhone already on its side widens the page as it opens, and announces nothing.)
  if (window.ResizeObserver) new ResizeObserver(resized).observe(root);

  fit();
  const visits = performance.getEntriesByType ? performance.getEntriesByType('navigation') : [];
  const visit = visits.length ? (visits[0] as PerformanceNavigationTiming).type : '';
  const going = recall('sessionStorage', GOING);
  const back = visit === 'back_forward' || (visit === 'reload' && !!recall('sessionStorage', BACK));
  keep('sessionStorage', GOING, null);
  keep('sessionStorage', BACK, null);
  if (going && visit === 'reload') {
    // Reloaded on its way out (by an impatient visitor; in development, by the server, as it builds the page that was
    // chosen), it goes on its way. (Not before it has loaded, or Back from there would pass over it.)
    window.addEventListener('load', () => {
      leaving = window.setTimeout(() => location.assign(going), 0);
    });
  } else if (calm || saver || back || recall('localStorage', SKIP) === 'skip') choice();
  else film();
}
