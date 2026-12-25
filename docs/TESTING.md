# Testing

Every test uses the real site in a real browser, the way a visitor would. They need Google Chrome, and the site running — the production build for preference:

```sh
npm run build && npm start                                   # in one terminal
npm run qa                                                   # in another: all of them (about 25 minutes)
npm run qa -- http://localhost:3000 pages controls           # or only these
```

Three run at a time; what each said is kept in `/tmp/acm-qa` (`OUT=…` for somewhere else). Any of them can be run by itself: `node scripts/qa/pages.mjs http://localhost:3000`.

| Test | What it goes through |
|---|---|
| `photos` | every photograph of the pages arrives, sharp, no larger than its place needs, only as it nears the screen, and nothing moves as it comes; WebP where AVIF isn't known |
| `pages` | each page by its own address on eight screen sizes, the tabs, Back / Forward / Reload, the phone's menu, the keyboard, without JavaScript; that nothing the chapter says was lost; that none of the journey is loaded |
| `event-pages` | all nine events: opened by their address, refreshed, shared (their own title, summary and picture), the report's button when there is a link and no dead one when there isn't |
| `returning` | a new visitor, one who finishes the journey, one who leaves before the end, one who comes back, one who asks for the journey, and one whose browser keeps nothing |
| `offer` | the front door: its film, its two ways, on every kind of screen |
| `controls` | the journey's controls: Space (held, doubled, with Shift, on a button, in a field), the cue, the sound, Skip, the progress, Explore and the mark from the first frame, no two of them touching on any screen |
| `rest` | nothing is drawn that nobody can see |
| `browsers` | the pages, the controls, the way in and the way back in Firefox — and in Safari's engine, where there is Playwright (the head of the file says how) |
| `interaction`, `site-refinements`, `opening-scroll`, `current-view-entry`, `explore-portal`, `events*`, `crew-portraits`, `editorial-crew`, `audio-lifecycle` | the journey's worlds, room by room, and the way through them |
| `mobile-stress` | the journey on seven phone shapes, by touch: turned round, frozen, reloaded, its graphics lost, over and over |

These measure, and have to be read: `loop-memory.mjs` (memory over whole journeys), `performance.mjs` (frame times), `audio.mjs` (levels and cues; it doesn't listen).

The plain-files site (`npm run build:files`, docs/HOSTING.md) takes `pages`, `event-pages`, `returning` and `photos` too.

What none of this can say: how a real phone feels in the hand — its speed after ten minutes, its heat, its battery — and how the sound is through its speaker. Try the site on one or two before it goes out.
