# What the site sounds like

Everything that is to be seen on the site has its sound, and all of it is made in code: nothing is fetched but the code that makes it (17 kB), nothing is anybody's recording, and nothing of it is made before somebody asks for sound. (The one exception is the journey's score, a file of the chapter's own: [ASSETS.md](ASSETS.md) §2.)

## Current revision: silent opening and pages

- The entire front-door film, figure, pen, electricity, pills, hover and pill selection have **no SFX**. The front-door audio controller and sound control have been removed. No AudioContext or sound worker is created before entering the journey, even with a saved sound-on preference.
- The red pill starts the existing journey score/effects only, respecting the visitor's preference. The blue pill and Read as Page remain completely silent.
- Generic UI hover/click/touch sounds and ending-transition sounds remain removed. Physical Crew ice/beads, card entry and Events installations remain.
- The legacy opening synthesis recipes remain unused; their presence in the workshop does not mean they are played. Historical timing measurements below are not current front-door behavior.

## 1. What is heard where

| Place | What is heard | From |
|---|---|---|
| **The front door** | silent: no walk, pill, pen, hover or selection sounds | no opening audio controller |
| **The film** | as before: the canister, the smog, the sheets, the fire, thunder, the cloud, the shaft, the door | `sfx.ts`, `SoundDirector.tsx` ([INTRO.md](INTRO.md)) |
| **The Events** | into a room and out of it; what its installation does, as it does it (a marker on the whiteboard, columns that sort themselves and are a scale in the end, a balloon for whatever is solved, the stays of a bridge plucked as they take the load…); a record taken up and laid down | `foley/rooms.ts`, `foley/site.ts`, `PlaceSounds.tsx` |
| **The portal** | gathers for as long as it is held, a fourth up as it fills; then the crossing | `foley/crew.ts`, `teams/travel.ts` |
| **The Crew** | each card's own note as it comes to the middle; the ice under a cursor; a tap, the way in, the people dealt, one of them drawn and put back, the way out | `foley/crew.ts`, `foley/ice.ts` |
| **The people's cards** | the beads: poured sand while a hand goes through them, and each of them as it comes home | `teams/beads/sound.ts` |
| **The way over** | no transition SFX; the existing journey score recedes during the quiet granular dissolve | `MusicDirector.tsx` |
| **The pages** | completely silent, including navigation and touch | no page audio module |
| **Ordinary UI** | silent; only actual world objects and editorial sheets retain their own physical sounds | `PlaceSounds.tsx` |

**The score** is fitted to where it plays (`MusicDirector.tsx`), as if it were playing there: open in the film, muffled down in the shaft, a little back in the Events and the Crew, where the things themselves answer; further back behind a record that is read, on the other side of the glass in a domain, behind the panel under Explore; drawn in while the portal is held, and wide open on the other side. It never starts again.

## 2. The rules

- **One key.** The score was measured, ten seconds at a time: it is in B flat minor from beginning to end. Whatever has a pitch, here and in the film's effects, has it out of that key (`foley/notes.ts`), and the pages are in D flat major: the same notes, and none of the dark.
- **Heard when it is seen.** What is played to a picture is made from the numbers the picture is made from: the walk's heels (`STEPS`), the pen's strokes (`art.ts`), the rooms' installations (`exhibits/heard.ts`), when the beads land (counted, by the rule they move by), the mosaic's leaves (`mosaic.css`). It is played from wherever the picture is, and begun again there if the two part by more than 0.09 s (`inStep`). A sound that is made round a moment (`WHEN`) begins so much before it.
- **Late is worse than never.** What isn't made yet when its moment comes isn't played. (`playSoon`, for sound that has only just been switched on, leaves out what has been missed.) The delay of headphones without a wire is counted in.
- **No hum, and nothing that goes on by itself.** What goes round and round is turned up by a hand or a place, and stopped four seconds after it has been turned down.
- **Nothing piles up.** One source for each of those; a cursor swept along a row is a run of ticks, not a buzz.

## 3. How it is made

`systems/audio/foley/` is a workshop. `dsp.ts` has its tools (noise through a filter that moves, things that are struck and ring, held notes, a room, and the measure of loudness); `door.ts`, `crew.ts`, `ice.ts`, `rooms.ts` and `site.ts` are the recipes. They are plain numbers in and out and know nothing of a browser, so they run in a thread of their own (`worker.ts`): no frame waits for them.

- `want(names)` has them made, a place's as it comes near (`SETS`); `forget(names)` gives back what they took. All 45 take 1.3 s of that thread on a laptop, and never are more than a dozen or so wanted at once.
- `play(name, { level, pan, rate, delay, from })` once; `round(name, level)` for those that go round.
- **The mix is one table**, `mix.ts`: how loud each is to be heard (LUFS, its loudest tenth of a second). The workshop makes every sound equally loud, and that table turns it down to its place. *To change how loud something is, change its number there, and nothing else.* (The score lies at about −21; three more is plainly louder, ten more is twice as loud.)
- `sfx.ts` plays them, through the one audio context there is (`music.ts`), and what leaves it all is bent, not cut, should it ever be more than a speaker can do.

A new sound: a recipe, its name and loudness in `mix.ts`, its place in `SETS`, and a `play` where it is seen.

## 4. Read as Page

No audio system is mounted here, regardless of the stored sound preference. The old page audio controller has been removed. Its unused synthesis recipes are not requested by any page.

## 5. Asking for it

Only the front door and the journey have a sound control. Read as Page never starts sound, including after the blue pill or a journey crossing. The visitor's sound preference remains available when returning to the journey.

## 6. What was studied, and what was measured

The sound of igloo.inc was the model for how such a thing is directed: that a card answers at once with a small bright tick and the way in follows as a dark swell with its height just as the new picture is there; that particles are one steady sound whose loudness is the hand's; how quiet all of it is. It was listened to with a recorder in a browser of our own and described in numbers (loudness, spectrum, times). None of its files is in here, or was used to make anything that is.

`scripts/qa/sound.mjs` checks all of this ([TESTING.md](TESTING.md)). Measured in Chrome on an M3 Max:

| | |
|---|---|
| A step of the walk, against the foot | within 5 ms |
| A room's installation, against its picture | within 10 ms |
| The mosaic closing, and opening, against its picture | within 20 ms, either way |
| Work in a frame of the Crew, a processor slowed four times | 2.34 ms of script with the sound on, 2.33 without |
| First load | the front door 0.9 kB more, the pages 1.0, the journey 5 |

What a test can't say is whether it is beautiful. That takes ears: a pair of headphones, and a phone's own speaker.
