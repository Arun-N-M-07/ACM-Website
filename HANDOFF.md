# HANDOFF: ACM-CEG website

Latest continuity refinement (after commit `47ddf0e`, not yet committed): `src/lib/picture.ts` installs a small, inert-by-default native cross-document snapshot bridge through the root layout. Only the existing passage's `close`/`stand` and incoming `SHOW` opt in; `away`/page arrival remove the opt-in. The browser retains the covered credit picture across the document swap. **The snapshot is visual-only:** on `pagereveal`, once the incoming markup is present (`DOMContentLoaded` if needed), explicitly end its animation via `skipTransition()` and let the existing covered DOM surface take over. Never await native `.finished` or gate passage/input on native completion: regression tests reproduce a permanent lock with an unresolved completion promise in both directions. Same routes, lightweight pages, authored transitions, BFCache, camera/audio and unsupported-browser fallback remain. The URL can still change; this is visual continuity, not an SPA/router rewrite.

Current iPhone Brave fix: a fresh touchstart clears a stale inherited arrival contact before processing that gesture; touchcancel always clears the passage's contact even with an obsolete touch list. The journey's existing handoff handler may prevent default only on the forward vertical swipe at the Marketing boundary, avoiding native overscroll competition. Its 16 px activation clears the cards' 12 px tap tolerance. No normal journey scroll gain or visual transition timing changed. Regression checks in `scripts/qa/ending.mjs` cover missing touchend, unfinished native completion, held gestures spanning both documents, repeated trips and rotation; `scripts/qa/browsers.mjs` adds phone-sized WebKit touch-event round trips. Physical iPhone Brave remains a hardware verification limit.

Credit-screen follow-up: user confirmed the stuck return still shows `/archive`. The remaining unbounded wait was `mosaic.close('down')` awaiting CSS `Animation.finished` before navigation/recovery could start. `mosaic/wall.ts: done` now bounds that presentation wait by the animations' actual finite remaining CSS timing (including reversed playback), clearing its one deadline when normal completion wins. The lost-signal regression reproduced the exact covered-credit failure before the fix. Phone handwriting is reduced to `9vw` (portrait, cap 60 px) and `2.8vw` (short landscape, cap 60 px), roughly 20%/18% smaller. Desktop/tablet sizing and the team-label style remain intact; the shader reads these same DOM letter bounds.

Written 2026-12-31, about 19:00 IST, for whichever LLM or developer takes over. It replaces the three older handoff files in this folder (`SESSION_HANDOFF.md`, `CODEX_HANDOFF.md`, `CLAUDE_HANDOFF.md`, all from September 2026), which describe a much earlier site. If this file and the code disagree, the code is right.

## Latest user-requested revision: restore the photographed particle/handwriting ending (31 December, evening)

Follow-up refinement: the handwriting is now `min(3.4vw, 80px)` (portrait `min(11.2vw, 74px)`); “(Web Dev Team)” is an independent 18–24 px neutral sans-serif label, with stronger contrast and a consistent gap. The page reveal uses the saved 340 ms credit fade/3.5% scale, then the 430 ms veil fade starting at 280 ms. Scrolling back up now uses the complementary 380 ms veil cover followed by a 400 ms credit appearance starting at 320 ms. Removed the old reverse grain overlay, inherited 42%-opacity credit snap and scripted 40 px page drift. `RETURN_COVER` is 720 ms; return hold calculation must use that, **not** the forward 2600 ms particle duration. Existing pre-commit pull, momentum guards, recovery and reduced motion remain. Only typography and the return leg were changed in this follow-up.

- The user supplied three photographs of Marketing breaking into particles and “Website by Arun N M” being written. They explicitly authorized checkpointing the complete current work, then restoring **only that transition**.
- Local checkpoint is **f449692**, preceded by 8e4b1e8 (new files; f449692 completes tracked changes). Nothing pushed. The working tree was clean before restoration edits.
- No matching committed ending was found. The original effect survived in `/private/tmp/claude-501/s/892747262596/scratchpad/keep/handed-over/dust.ts` and `sign/strokes.ts`. Reused the original COMMON/SOFT/PICTURE/DUST/INK shader sources and pen paths. Removed the later optional portrait branch; no portrait/card/role-label/mosaic was added.
- `src/experience/dust.ts` and `src/components/sign/strokes.ts` are the recovered sources. `teams/post/PostProcessing.tsx` composes the effect in its existing single frame owner and prewarms it through the existing backstage lifecycle. `fx.dust` derives from the current passage's k, with the original seven-percent lead-in. No extra camera sink.
- The shared `components/mosaic` surface now carries the same finished handwriting across both documents. Journey close/open uses the shader; pages use their lightweight DOM dissolve. The existing BFCache hold deadline, cancellation, readiness, history, recovery and momentum guards remain. Close 2600 ms (saved original OUT_TAKES), minimum hold 250 ms, reveal 1000 ms. Reduced motion is still a simple 180 ms fade.
- Opening/person/pills remain silent; page and generic UI sounds remain silent. No audio changes in this restoration. Other scenes, pages, Crew members, content and interactions remain untouched.
- Production server remains **4100**. The restoration and refinements are saved locally in the commit titled “feat: restore particle credits and refine two-way page transition”; nothing is pushed.

## Previous revision: silent opening + granular dissolve (31 December)

This supersedes the previous curtain, opening Foley and section 5 below:
- The entire opening person, handwriting, electricity, both pills and pill selection are **silent**. Removed `offer/DoorSound.tsx`, `offer/heard.ts` and the unused `sound/useSound.ts`. Removed red-pill effect prewarming/playback from `offer/World.tsx`. No opening AudioContext or sound worker, even with a saved sound-on preference.
- The journey's own score and physical SFX still start normally after the red pill, respecting mute. Read as Page and ordinary hover/click/touch UI remain silent.
- The moving rounded curtain is replaced by a **stationary fine-grain dissolve**. Four opacity-only layers, three tiny 96×96 static masks, no moving panel, blur, animated corners, new RAF, new camera or extra WebGL canvas. The last layer is unmasked to guarantee opaque document handoff. Close 960 ms, open 1000 ms; reduced motion uses a plain 180 ms opacity fade.
- The final Marketing frame holds during the exit. Removed the additional camera sink and the scene-colour GPU readback, avoiding competing scene/panel movement and a delayed animation restart.
- **Important return fix:** the covered hold now uses a `performance.now()` deadline. Previously a delayed BFCache frame's clamped dt (100 ms) could consume the entire 80 ms hold in one frame and start revealing before the restored first picture. Keep this deadline, not a per-frame subtraction.
- Same-frame handoff, BFCache/cold return, cancellation, momentum suppression, page readiness and offline recovery are retained in the existing crossing controller (`components/mosaic` retains its module name).
- Validation: production build/typecheck/diff checks pass. All 29 ending cases pass after fixing the hold race and rerunning the affected return/inspection cases; all 16 audio cases pass after correcting one hover-test target and rerunning it. Firefox and WebKit ending/return and silent-opening/blue-pill tests pass. Opening layout passed 25 emulated viewports.
- Profiling: `scripts/qa/transition-pace.mjs`, run alone, captures presented `Display::DrawAndSwap` events, not just rAF. On this Mac the retina reveal dropped from 123 Paint events / 12.47 ms painting to 2 / 0.79 ms; phone emulation from 124 / 8.96 ms to 2 / 1.43 ms. No presented-frame gaps over 33 ms in either final capture. Traces are in `/tmp/acm-dissolve`. These are headless 60 Hz measurements, **not** verification of the user's real 120 Hz Brave display or a physical phone.
- Current production server: repository on **4100**. Do not build under a running server; stop it first or build an isolated copy. No commits/pushes/branch changes.

## 1. Read this first

1. **Recent work is checkpointed locally on `patch-work`.** `f449692` saved the complete implementation before the ending restoration; the restoration and typography/return refinements are in the later commit named above. Always inspect the current Git state before working. Never run `git reset --hard`, `git checkout .`, `git restore .`, `git clean` or `git stash`, and don't switch branches with a dirty tree.
2. **Don't commit, push, deploy, amend or touch `master` unless the user says so.** When they do ask for a commit: stage files by name (never `git add .`), local only.
3. **Follow the latest revision above.** The user rejected the credits mosaic and asked for quiet pages, better opening SFX, and a smooth non-flashing ending. Section 5 records the previous implementation for context, not the current design.
4. The user is not very technical. Give short answers in plain words.

## 2. The project

The website of the ACM-CEG Student Chapter (College of Engineering Guindy, Anna University, Chennai).

- Folder: `/Users/arunnm/Projects/ACM Website/acm-ceg-world`
- Next.js 15.5 (App Router), React 19.2, three.js r180 with React Three Fiber, GSAP, Lenis, zustand, plain CSS, TypeScript. Node 22.
- GitHub: `Arun-N-M-07/ACM-Website`. `origin/master` is at `7194115` (the user's own work, 4 October 2026). A separate worktree of `dev` lives in `/Users/arunnm/Projects/acm-ceg-world-dev`; leave it alone.

| Address | What it is |
|---|---|
| `/` | The front door: a short film of a figure offering two pills. Red opens the 3D journey, blue opens the light pages. A visitor who has finished the journey gets the pages instead; `/?choose` forces the front door |
| `/journey` | The scroll-driven 3D journey: film, Events hall with nine rooms, portal, the Crew (seven glass cards, the last is Marketing) |
| `/archive` and `/about`, `/events`, `/events/<name>`, `/gallery`, `/team`, `/alumni`, `/newsletter`, `/faq`, `/contact` | "Read as Page": the light website, which loads none of the 3D |

Useful shortcuts: `/journey#marketing` (press Enter, and you are at the last card), `/journey#end` (opened at its end), `/journey?debug` (exposes `window.__acm`, which the tests use).

## 3. Running, building, testing

```bash
npm run dev -- --port 3100
```

The finished version runs on 4100. Stop that server before building: a build under a running server breaks it.

```bash
npm run build && npm start -- --port 4100
```

- On the user's phone (same Wi-Fi): `http://192.168.1.5:4100`. The address can change; `ipconfig getifaddr en0` shows it.
- The server on 4100 was started from the Claude desktop app and may stop when that session closes.
- All tests, about 25 minutes, against a running production build: `npm run qa -- http://localhost:4100`. Only some: add their names. `docs/TESTING.md` says what each covers.
- One check of one test: `node scripts/qa/ending.mjs http://localhost:4100 /tmp/out "a laptop: the next scroll"`
- `controls`, `clock-strip`, `ending`, `beads`, `ice`, `sound`, `phone-pace` and `mobile-stress` are only to be trusted alone on a quiet Mac. Two sit close to their limits and can fail under load: `controls` "the door, into the hall" and `ending` "home again". Repeat a failure alone before believing it, but do look: such failures have been real bugs before.
- Safari's engine in `browsers` needs Playwright, which is not a dependency of this project. On this Mac:

```bash
PLAYWRIGHT=$HOME/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core WEBKIT=$HOME/Library/Caches/ms-playwright/webkit-2359/pw_run.sh npm run qa -- http://localhost:4100 browsers
```

- iPhone simulator: iPhone 17 Pro, `D50A2B21-D467-44CB-80DF-82634D66BD95`. The user allowed this one; don't use iPad simulators. `xcrun simctl openurl <id> <address>` opens Safari, `xcrun simctl io <id> recordVideo` films it.
- Never let two test runs write to one log, or restart a server under a running test.

## 4. State of the tests

| Tests | Result |
|---|---|
| The 23 that run three at a time, `browsers` (Firefox and Safari's engine) among them | All passed, on a test copy one step before the last small touches |
| `controls`, `ending` (all 28 crossing checks), `beads`, `ice`, `sound`, `phone-pace` | All passed on the live build |
| `clock-strip` | One check failed at first. The site was right and the check was out of date: it waited for the old black fade (`fx.dusk`), and it now asks for the mosaic (`fx.wall`). All five pass since |
| `mobile-stress` | Passed on the live build (1463 checks) |

Not verified by anybody: how the sounds sound (the previous assistant can't hear; only timing, loudness and spectrum were measured), and the site on real phones, Android above all.

## 5. Previous implementation: the mosaic (removed by the latest revision above)

**What the user asked for** (their brief of 31 December, in their words where quoted): remove the "separate black screen displaying my card and the 'Website by Arun N M' credits" and "integrate the credits directly into a seamless mosaic transition".

- "Use different shades of black, charcoal, grey, silver and white." "The tiles should flip, transform or change in a beautifully choreographed sequence." "The mosaic should emerge directly from the existing scene and seamlessly transition into the next page." Inspired by the transition quality of Igloo Inc.'s website. No excessive effects.
- "Do not create a separate card, panel, overlay, empty space or dedicated rectangular area for my credits." Tiles contain WEBSITE, BY, ARUN, N and M, one word to a tile. Their own photograph, monochrome, is spread over many tiles.
- It starts at the end of the 3D experience, then plays by itself, "remains readable briefly", and opens on the next page. "There should be no intermediate black screen or standalone credits page."
- Technique, timing, tile size and layout were left to our judgement. The next page must be ready before it is revealed; no black frames, flicker, layout shifts or cuts; unrelated parts untouched.
- "The credits are not placed on top of the mosaic. The credits are the mosaic itself." "Not a generic grid animation or loading screen."

**What was built.** At Marketing, the next scroll sets it going. Hinged tiles rise from the foot of the window in the scene's own colours, which drain to grey. The five words land in reading order and the portrait assembles from the face outwards. It stands for about a second, during which the browser goes from the journey's document to the page's, and then it opens tile by tile. 3.3 s in all. Scrolling up at the page's top does the same downwards.

| File | What it does |
|---|---|
| `src/components/mosaic/mosaic.css` | All movement, as CSS animation of transform and opacity |
| `src/lib/crossing.ts` | The times: `THERE` 1500, `UNTIL` 2200, `OPENS` 1040, `DARKENS` 720, `SEEN` 320 ms. They mirror the CSS, so change both |
| `src/components/mosaic/grid.ts` | Tile grid, where words and portrait stand, the ten greys |
| `src/components/mosaic/prints.ts`, `letters.ts`, `made.ts` | Draw each tile and make the markup (loaded only when needed) |
| `src/components/mosaic/wall.ts` | Puts it up and moves it: `want`, `close`, `open`, `turnBack`, `stand`, `colours` |
| `src/components/mosaic/show.ts` | Inline script that puts the same mosaic into the next document's very first picture (kept in `sessionStorage`, `acm-ceg-mosaic`) |
| `src/components/mosaic/heard.ts` | Tells the sound code when it closes and opens |
| `src/components/experience/passage.ts`, `JourneyEnds.tsx` | The journey's side |
| `src/components/page/TwoWays.tsx`, `src/lib/visits.ts` (`COME_UP`, `COME_HOME`) | The page's side |
| `public/media/sign/portrait.webp` | Their portrait, cut out, in greys |

Decisions made for the user and told to them: 3.3 s instead of the 2 s they had asked for earlier, so that it can be read; the line "Web Dev Team", their card and the handwriting are gone there, because the brief names only five words (offered back as a tile if they want it); new sounds for it.

**What must not be undone** (details in `docs/ARCHITECTURE.md`, "Where the journey and the pages meet"):
- The last picture of one document and the first of the other must be the same, tile for tile, or browsers blink.
- Every tile is present from the start, nearly on edge and invisible. Otherwise Chrome holds back frames.
- No `overflow: hidden` on tiles, and nothing large that is scaled or skewed while it moves.
- `Mosaic.tsx` passes React one constant object as its empty content. With a new object each render, React empties the mosaic.
- Pseudo-elements don't work inside `:is()`; write them out.
- "Read as Page" from the middle of the journey is a plain dark fade (`DARKENS`), not the mosaic, and so is the fallback when no mosaic can be made.
- To measure smoothness, record a Chrome trace and look at the gaps between `Display::DrawAndSwap` events. `requestAnimationFrame` gaps and screencasts mislead.

## 6. Everything else done on `patch-work`

Committed (25 December, one commit per phase): small photographs, Read as Page as a website, a page per event, journey controls and Space, Explore from the start, returning visitors, performance, the tests.

Uncommitted since then:
- **Front door:** the film rendered sharper and lighter; lightning between pills and labels.
- **Journey controls:** rounded dark glass, scroll speed tuned in small steps, loader, Explore.
- **Phones:** their own layouts for pages and Crew, sharper 3D, the picture carried up behind the clock (`ClockStrip.tsx`, `topRow.ts`), text scrolled by the browser itself.
- **Pages:** the user's own Team page and big ACM-CEG title restored; all text sizes follow one number (`--text`).
- **Events:** rooms answer hover and click at once, and say on phones that there is more below.
- **The Crew:** igloo-style ice on all seven glass cards (`src/teams/ice`); the people's cards come apart into beads (`src/teams/beads`).
- **End of the journey:** no longer a loop; it goes over into the pages and back (section 5).
- **Sound everywhere**, made in code (`src/systems/audio/foley`, `docs/SOUND.md`).

## 7. The user's standing rules

Theirs, in their words:
- "We are working on the `patch-work` branch. Do not modify master, push or deploy."
- "Do not break the existing Journey." "Do not introduce unnecessary dependencies." "Do not modify unrelated website sections."
- "Preserve existing routes, functionality and audio behaviour wherever applicable."
- "The Blue Pill must navigate directly into the lightweight page experience without initialising the 3D engine."
- "it should work most ptimizedluy for all devices and should work properly in all browser and in all phon eformats"
- "Never stage unrelated user changes. Never use `git add .` blindly." "Do not amend previous commits unless explicitly necessary and authorized. Do not force-push. Do not push to remote. Do not deploy. Keep all commits local."
- "Do not invent missing event information. Do not invent Google Drive URLs."
- "Do not delete or weaken tests to achieve a passing result."
- "Be transparent about what was verified and what was approximated."
- Sound: original synthesized audio only, nothing extracted from igloo.inc; one shared AudioContext; no clicks; respect mute and autoplay rules.

How they like to work:
- One task at a time. No subagents ("just burning tokens") unless they ask.
- Finish the whole list before calling it finished.
- They sometimes sleep while work goes on and can't answer prompts then.
- They judge by eye and ear, on a 16-inch M3 Max MacBook (Brave, window 1496 x 939, 120 Hz) and their iPhone (Brave, 402 px wide).

## 8. Their taste

**Settled: don't change unless they ask**
- The front door is finished: no redesign, and its weight is a hard limit (sharper must never mean heavier). The line "This is your last chance…" stays out. Red never leads to a loading screen. Keep the handwriting there.
- The Team page and the big ACM-CEG title on the home page are their own design, from commit `7194115`.
- "Share this page" stays removed.
- When they ask for something on phones, the laptop version stays as it is.

**Likes**
- Apple-like rounded glass, sentence case, realism and cinematic light, original character.
- Laptop pages: 12 px corners on photographs, 10 px on panels and buttons (larger was "too strong").
- Whatever is reached by scrolling follows the scroll at once, both ways, with no force needed. The only exception is the crossing after Marketing, which plays by itself at their wish.
- Effects only under a hand: "when idle the card must be just a card".

**Rejects**
- "Claude styled text": tiny spaced-out capitals, italic accent words, 01-08 numbering, hairline boxes, serif and sans pairs.
- Dead black space, anything see-through over other words, anything over the middle of the picture, words broken over two lines, text that is too small.
- Gimmicks, or what is "too much". A dust portrait, a huge WEB DEV TEAM poster and a credit card on black were all turned down before the mosaic.
- Sound: no hum, no "bzzz", nothing louder than the music, nothing left sounding. How loud any sound is, is one number in `src/systems/audio/foley/mix.ts`; they have approved the ice's.

## 9. What only the user or the chapter can supply

- Google Drive report links for all nine events: `src/content/reports.ts`, all empty. `npm run reports` lists them.
- Photographs for the seven events other than CodHer and Prodigy (`event` in `src/content/gallery.ts`). Gallery photos 10-14 and 16 look like Prodigy, but nobody has confirmed it.
- **The right to use the soundtrack** (The Batman, Michael Giacchino). `public/audio/the-batman.mp3` and the copy in the project's root **are tracked in git and already on GitHub's `master`**. `README.md` line 17, `docs/ASSETS.md` lines 57 and 60 and `docs/HOSTING.md` line 14 say the track isn't in the repo; that is wrong. Without the file the journey keeps all its other sounds. What to do about it is the user's decision.
- A try on real phones.

## 10. Sensible next steps

1. Hear what the user thinks of the mosaic and its sounds.
2. Suggest committing: so much uncommitted work with no second copy is the biggest risk here. Only on their yes.
3. Correct what the README and the two docs say about the soundtrack, once they have decided about it.
4. A try on a real iPhone and an Android phone.

## 11. Where to read more

- `docs/ARCHITECTURE.md` (how everything fits together), `docs/TESTING.md`, `docs/SOUND.md`, `docs/TEAMS_WORLD.md`, `docs/INTRO.md`, `docs/ASSETS.md`, `docs/CONTENT.md`, `docs/HOSTING.md`, `docs/EVENTS_*.md`
- The previous assistant's notes, readable on this Mac: `/Users/arunnm/.claude/projects/-Users-arunnm-Projects-ACM-Website-acm-ceg-world/memory/`
- The source of the front door's film is not in this repo. The only copy is `film-source.json` in the user's private Claude preview, https://claude.ai/artifact/3rBRXhxEis7ZtUjbarYjBS. Another LLM can't open that; the user would have to download it.
- Temporary, and gone after a restart or clean-up: `/private/tmp/claude-501/s/892747262596/scratchpad`. `keep/before-mosaic` has `src`, `scripts`, `docs`, `README.md` and `public/media/sign` as they were before the mosaic; `me/photo.jpg` is the original of the portrait. Work in the project itself, not in the copies there.

## 12. A first message for the next LLM

> Read `HANDOFF.md` in `/Users/arunnm/Projects/ACM Website/acm-ceg-world` completely, then `docs/ARCHITECTURE.md` and `docs/TESTING.md`. Run `git status` and change nothing yet. Almost all recent work is uncommitted: never reset, clean, stash or switch branches, and don't commit or push unless I say so. Work on one task at a time and answer me in short, plain words. Then tell me in a few lines what state the site is in, and wait for my next task.
