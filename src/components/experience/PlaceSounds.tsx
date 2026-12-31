'use client';
/**
 * What the journey's places and things sound like, from the workshop (systems/audio/foley): beside the film's own effects (SoundDirector) and the score
 * (MusicDirector). As with those, the picture is the authority. Every sound belongs to something that is to be seen, begins as that does, and has its
 * middle where that has it (WHEN).
 *
 *   the editorial     Explore and the details coming up and going; ordinary buttons, links and touches are silent
 *   the Events        into a room, and out of it, whichever way it is gone into: by a press or by the scroll; what its installation does there, just as
 *                     it does it; a record taken up, and laid down
 *   the portal        gathering for as long as it is held (its crossing is the travel's own: teams/travel)
 *   the Crew          each card's own note as it comes to the middle; a card pressed, the eye going into it, its people dealt, one of them taken out of
 *                     the hand and put back, and out again. And what the hand does to the cards: the ice of the glass ones (teams/ice), the beads of the
 *                     people's (teams/beads)
 *   the way over      is quiet: the score recedes as the curtain covers the world, and the pages have no audio
 *
 * None of it is made before somebody wants sound, and what a place needs only as it comes near.
 */
import { useEffect, useRef, useState } from 'react';
import { SEGMENTS } from '@/config/timeline';
import { EVENT_ROOMS } from '@/config/world';
import { TEAM_DOMAINS } from '@/content/teams';
import { eventsFrame } from '@/scenes/events/state';
import { useExperience } from '@/store/experience';
import type { RoomArtifact } from '@/content/events';
import { about, forget, inStep, play, round, SETS, want, WHEN } from '@/systems/audio/foley';
import { beadSound, hearBeads } from '@/teams/beads/sound';
import { iceSound } from '@/teams/ice/sound';
import { teamsFrame, useTeams } from '@/teams/state';
import { peopleOf } from '@/teams/ui/people';
import { smooth, useProgressFrame } from './useProgressFrame';

/** The cards' notes, in half tones from the first one's: up through the soundtrack's own key. */
const NOTES = [0, 3, 5, 7, 10, 12, 15];
/** Where on its way into a room the eye is in its frame (eventsFrame.view.enter), and the pace below which it isn't on its way there (of the whole way, a second). */
const FRAME = 0.62;
const UNDERWAY = 0.3;
/** All of an installation (s: scenes/events/controller, ROOM_PLAY_S). */
const PLAYS = 4;
/** Between two domains the eye is quicker into the second (teams/focus: hopTo). */
const HOP = 1.35 / 1.1;
/** The people come out of their domain's card from here on (teamsFrame.focus: MemberHand, MemberCards), and each is heard this much after the one before it (s). */
const DEALT = [0.66, 1] as const;
const EACH = 0.055;

export function PlaceSounds() {
  const on = useExperience((s) => s.musicOn && !s.textVersionOpen);
  const last = useRef({ enter: 0, room: 'out' as 'out' | 'coming' | 'in', unfold: 0, play: 0, kind: null as RoomArtifact | null, dealt: 0, member: -1, crew: false }).current;
  const [works] = useState(inStep);

  useEffect(() => {
    if (!on) return;
    // (Not in the very moment sound is switched on: that is when the journey begins.)
    const id = window.setTimeout(() => want(SETS.journey), 1200);
    last.crew = false;

    const panels = useExperience.subscribe((s, was) => {
      if (s.phase === 'loading' || s.phase === 'ready') return;
      if (s.dossier !== was.dossier && !!s.dossier !== !!was.dossier) play(s.dossier ? 'sheetUp' : 'sheetDown', { rate: about(0.03) });
    });
    const cards = useTeams.subscribe((s, was) => {
      if (!teamsFrame.inside) return;
      const still = useExperience.getState().reducedMotion;
      const [into, before] = [s.state === 'cardFocused' && s.focusDir === 'in', was.state === 'cardFocused' && was.focusDir === 'in'];
      const [out, wasOut] = [s.state === 'cardFocused' && s.focusDir === 'out', was.state === 'cardFocused' && was.focusDir === 'out'];
      if (into && !before) {
        if (!wasOut) play('tap', { rate: about(0.02) });
        if (!still) play('into', { rate: wasOut ? HOP : 1 });
      } else if (out && !wasOut && !still) play('outOf');
      if (s.current !== was.current && s.state === 'teamsActive') play('note', { rate: 2 ** ((NOTES[s.current] ?? 0) / 12) });
    });
    return () => {
      window.clearTimeout(id);
      panels();
      cards();
      for (const name of ['ice', 'sand', 'drops', 'gather'] as const) round(name, 0);
    };
  }, [on, last]);

  // No frame comes for a tab nobody sees, and the score plays on there: what goes with the hand must not be left sounding.
  useEffect(() => {
    const away = () => {
      if (!document.hidden) return;
      iceSound.level = beadSound.sand = beadSound.drops = 0;
      for (const name of ['ice', 'sand', 'drops', 'gather'] as const) round(name, 0);
    };
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, []);

  useProgressFrame((p, dt) => {
    if (!on) return;
    const { phase, reducedMotion } = useExperience.getState();
    const f = teamsFrame;

    if (phase !== 'cinematic' && phase !== 'travel') return;

    // ── the Events ──
    const v = eventsFrame.view;
    const goes = dt > 0 && !f.inside ? (v.enter - last.enter) / dt : 0;
    const side = v.index >= 0 ? (EVENT_ROOMS[v.index].col - 1) * 0.35 : 0;
    // Into a room: begun so long before the eye is in its frame that it has its middle there; once, whatever becomes of it on the way.
    if (last.room === 'out' && goes > 0 && goes < 12) {
      const comes = Math.max(0, (FRAME - v.enter) / goes);
      if (!comes || (goes > UNDERWAY && comes < WHEN.roomIn)) {
        last.room = 'coming';
        play('roomIn', { from: Math.max(0, Math.min(WHEN.roomIn - 0.06, WHEN.roomIn - comes)), pan: side, rate: about(0.02) });
      }
    } else if (last.room === 'in' && v.enter < FRAME - 0.06) {
      last.room = 'out';
      if (goes < 0 && goes > -12) play('roomOut', { pan: side });
    }
    if (last.room === 'coming') last.room = v.enter >= FRAME ? 'in' : goes < 0 ? 'out' : 'coming';
    if (v.index >= 0 && Math.abs(v.unfold - last.unfold) < 0.3) {
      if (last.unfold < 0.03 && v.unfold >= 0.03) play('sheetUp', { rate: about(0.03) });
      else if (last.unfold > 0.5 && v.unfold <= 0.5) play('sheetDown', { rate: about(0.03) });
    }
    last.enter = v.enter;
    last.unfold = v.unfold;
    // What its installation does, as it does it: one piece for all of it, made as the room is chosen. (Gone back out of, it goes back quicker than it can be heard.)
    const kind = v.index >= 0 ? EVENT_ROOMS[v.index].event.artifact : null;
    if (kind && kind !== last.kind) {
      if (last.kind && last.kind !== 'puzzle-wall') forget([last.kind]);
      last.kind = kind;
      if (kind !== 'puzzle-wall') void import('@/scenes/events/exhibits/heard').then(({ scoreOf }) => last.kind === kind && want([kind], { [kind]: scoreOf(kind) ?? [] })).catch(() => undefined);
    }
    if (kind && kind !== 'puzzle-wall' && v.play > last.play && v.play < 1) works.to(kind, v.play * PLAYS);
    else if (v.play >= 1) works.leave();
    else if (v.play < last.play) works.stop(0.25);
    last.play = v.play;

    // ── the portal, and the Crew ──
    if (!last.crew && (f.inside || p > SEGMENTS.events.start)) {
      last.crew = true;
      want(SETS.crew);
    }
    const held = f.inside ? 0 : f.hold;
    round('gather', held ** 1.3, held ? { rate: 2 ** ((5 * (held - 1)) / 12) } : undefined);
    const dealt = useTeams.getState().focusDir === 'in' ? smooth(...DEALT, f.focus) : 0;
    const which = useTeams.getState().selected;
    if (which !== null && last.dealt <= 0.02 && dealt > 0.02 && !reducedMotion) {
      const n = peopleOf(TEAM_DOMAINS[which]).length;
      for (let i = 0; i < n; i++) play('deal', { delay: i * EACH, pan: n > 1 ? (i / (n - 1) - 0.5) * 0.9 : 0, rate: about(0.07), level: 0.75 + 0.25 * Math.random() });
    }
    last.dealt = dealt;
    if (f.member !== last.member) {
      if (f.member >= 0) play('draw', { rate: about(0.03) });
      else if (f.focus > 0.98) play('back', { rate: about(0.03) });
      last.member = f.member;
    }
    round('ice', iceSound.level);
    hearBeads(dt);
    round('sand', beadSound.sand ** 0.7, beadSound);
    round('drops', beadSound.drops ** 0.7, beadSound);
  });

  return null;
}
