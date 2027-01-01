# ACM · CEG — an immersive journey

The website of the **ACM-CEG Student Chapter**, College of Engineering Guindy, Anna University, Chennai, built as one continuous, scroll-driven 3D journey:

```
CEG red building → drone ascent → the campus → straight down the light-well → the underground facility
→ the events corridor (one room per programme) → the portal: touch and hold
→ travel through it → THE TEAM → the Teams world: CORE and six domain cards around a spine
```

**Two ways in.** The site opens on a short film: a figure walks out of a lit doorway and holds out two pills. While it plays, the 3D journey is loaded behind it, so the red pill opens straight into it; the blue one opens the same chapter as a light, readable website (Read as Page, `/archive`): a page for each part of it, and one for every event. See [the front door](docs/ARCHITECTURE.md#the-front-door-componentsoffer).

The event rooms are walk-in installations that perform their event as you scroll (columns that sort themselves for Head First, balloons rising over a contest for CodeX, a machine that boots for Bell Labs…). The corridor ends at a portal: press and hold it (mouse, touch or keyboard) and the world reacts stage by stage for two seconds, then carries you through a tunnel of light to **THE TEAM** — the words built as architecture, which scrolling flies you through into the **Teams world**: a massive vertebral spine with CORE and the chapter's six domains on frosted cards around it. Scroll orbits the spine card by card; choose any card and the camera flies through its surface into the domain's room: its name and members, on a screen at the end of a space in the domain's tone. See [docs/TEAMS_WORLD.md](docs/TEAMS_WORLD.md).

Content is never loose text over the 3D: every piece is a **plate** — a crisp HTML card that lifts out of the thing it describes (the clock tower, a room's title wall, the portal) and stays tied to it with a leader line and a pin; in the Teams world an open domain becomes a screen in a darkened room, its details typed in beside it. The facility has a split-flap departures board of every programme.

**Sound, in the journey.** The opening person and both pills are silent, including handwriting, hover and selection. Journey audio begins only when entering the red-pill experience, respecting the existing preference. Physical Crew ice/beads and Events installation sounds remain; ordinary UI and Read as Page are silent (docs/SOUND.md).

No WASD: scrolling does everything, including the orbit of the Teams world; pointer and touch add a restrained parallax and open cards.

All factual content comes from the current site (https://auceg.acm.org) and lives in typed modules under `src/content/`. Every fact is also published as semantic HTML (the text version, and the pages of Read as Page), so the site stays crawlable, accessible and usable without WebGL.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (runs the media scan first)
npm start          # serve the production build
npm run typecheck  # TypeScript only
npm run qa         # every test, against the site running at localhost:3000 (docs/TESTING.md)
npm run campus:build  # refresh public/data/campus.json from OpenStreetMap (needs internet)
```

Node 20+ (tested with Node 22). `npm run dev` / `build` first run `scripts/scan-media.mjs`, which records which optional photos / GLB models exist in `public/` so missing ones degrade to typographic stand-ins instead of broken requests, and `scripts/photos.mjs`, which cuts any new photograph into the sizes it is shown at (docs/ASSETS.md).

## Project structure

```
src/
  app/                    Next.js App Router: / (the intro), /journey (the 3D), (page)/ (Read as Page: a small website, a page for each part), sitemap, robots, OG image
  content/                ← everything a committee edits: chapter, events, prodigy, teams (CORE + the
                            six domains + members), faculty, alumni, gallery, faq, newsletter, media manifest
  config/                 world layout, scroll timeline, camera states, quality tiers, palette, asset slots
  experience/             canvas root, chapter streaming (SceneDirector), and how the world is prepared (backstage, ShaderWarmup)
  scenes/
    campus/               sky, the CEG building (cegModel.ts), grounds, fountains + light-well, OSM campus
    underground/          material kit, descent shaft, facility hall
    events/               corridor, EventRoom (walk-in installation), exhibits/ (walls + centrepieces)
    shared/               atmosphere, world lights, signal thread, canvas panels, props, model slots, error boundary
  teams/                  the portal and the Teams world (docs/TEAMS_WORLD.md)
    portal/               the ring, membrane, motes (PortalEntry)
    world/                TeamsWorld scene: TeamEntrance + letters, Spine, ParticleField, DomainCards,
                          Tunnel, Backdrop, environment
    ice/ · beads/         what a cursor does to the cards on the spine (config.ts has every number of it), and to the people's
    post/                 PostProcessing (bloom + one final pass; only near the portal and inside)
    ui/                   PortalHold, TeamsHud, DomainDetail + MemberHand (an open domain's hand of cards), TeamsInput, TypeIn, teams.css (mounted by TeamsExperience)
    state · layout · camera · travel · focus · controller   state machine, composition, shots, timelines
  systems/
    camera/               pose math, drone flight, cinematic shots, effects, CameraRig (the one camera owner)
    scroll/               progress channel (with the portal walls), Lenis + ScrollTrigger timeline,
                          and how the film is moved by hand (filmGlide)
    lighting/             pooled point lights
    textures/             canvas typesetting, procedural surfaces
    audio/                the music player (one track, fitted to where it plays), and the sound effects, all made in code (foley/: docs/SOUND.md)
    anchors/              world points the HTML content cards point at
    performance/          device tiers, WebGL detection, GPU resource disposal
    geometry/             merge / metric-UV helpers
  components/
    offer/                the intro at / (a film, three stills and a drawing), and the journey loaded behind it
    experience/           HTML layer: loader, the bar and its progress, Explore (IndexMenu), an event's
                          details, keyboard, music director
    mosaic/               document-crossing lifecycle and shared handwriting; experience/dust restores the original particle-to-ink ending
    page/                 Read as Page: its bar and tabs (pages.ts lists them), a page's frame, what is under every page
    archive/              the parts of the chapter (sections.tsx), and all of them in one: the journey's text version
  store/                  Zustand store (discrete state only)
docs/
  ARCHITECTURE.md         how the chapters connect, systems, performance
  CONTENT.md              updating events / the six domains / next year's committee
  ASSETS.md               photos, GLB slots, what still needs professional modelling
  HOSTING.md              putting it online: Vercel, a server of your own, or a host that only serves files
  TEAMS_WORLD.md          the portal + Teams world: reference study, design, systems, QA
  TESTING.md              every test with one command, and what each goes through
```

## Documentation

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — the timeline, camera system, streaming, performance, accessibility, known limitations.
- **[docs/TEAMS_WORLD.md](docs/TEAMS_WORLD.md)** — the portal and the Teams world: the reference study, design and systems.
- **[docs/CONTENT.md](docs/CONTENT.md)** — how to update events, the six domains and everything else.
- **[docs/ASSETS.md](docs/ASSETS.md)** — installing the chapter's photographs, 3D model slots and their specs.
- **[docs/HOSTING.md](docs/HOSTING.md)** — putting the site online.
- **[docs/TESTING.md](docs/TESTING.md)** — testing it.

## Stack

Next.js 15 · React 19 · TypeScript · Three.js · React Three Fiber · Drei · GSAP ScrollTrigger · Lenis · Zustand. No physics engine, no post-processing library (the portal and Teams world use three's own composer passes; elsewhere vignette and fades are CSS over the canvas), no sound effects — the site is either playing its soundtrack or silent.

Campus map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License (ODbL).
