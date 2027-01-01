'use client';
/**
 * Runs the soundtrack: starts and stops it with the visitor's choice, and fits it to where they are, as if it were playing there. Two things are done to it and
 * no more: how loud it is, and how muffled, as through a wall. It plays on under all of the journey, whatever the scroll does, and never starts again.
 *
 *   the opening        in the open; muffled down in the shaft, and clear again in the rooms
 *   the Events         back a little, and more in a room, whose own things are heard then; and further behind a record that is being read
 *   the portal         drawn in for as long as it is held: the world holds its breath. A dip through it, and wide open on the other side
 *   the Crew           back again a little: there it is the cards that answer; and in a domain on the other side of its glass
 *   Explore, details   behind the panel, whatever is under it
 *   the end            it goes with the picture, and comes back with it
 *
 * (It is never lowered to make room for a single effect: those are made to fit it. docs/SOUND.md)
 */
import { useEffect, useRef } from 'react';
import { useExperience } from '@/store/experience';
import { music } from '@/systems/audio/music';
import { destroyEffects } from '@/systems/audio/sfx';
import { introFrame } from '@/intro/state';
import { eventsFrame } from '@/scenes/events/state';
import { world } from '@/scenes/shared/blend';
import { fx } from '@/systems/camera/effects';
import { teamsFrame } from '@/teams/state';
import { SCORE } from './entry';
import { smooth, useProgressFrame } from './useProgressFrame';

/** How loud it is somewhere, and how muffled (0 in the open … 1 through concrete). */
type Place = readonly [loud: number, muffled: number];
const HALL: Place = [0.86, 0];
const ROOM: Place = [0.9, 0.08];
const RECORD: Place = [0.6, 0.3];
const HOLD: Place = [0.55, 0.72];
const CREW: Place = [0.8, 0];
const DOMAIN: Place = [0.86, 0.34];
const PANEL: Place = [0.5, 0.58];
const DETAILS: Place = [0.6, 0.36];
/** How soon it is there (s: a third of the way). */
const SOON = 0.28;

export function MusicDirector() {
  const musicOn = useExperience((s) => s.musicOn && !s.textVersionOpen);
  const travels = useExperience((s) => s.phase === 'travel');
  const guided = useExperience((s) => s.guided);
  const at = useRef({ loud: 1, muffled: 0 }).current;

  // (Off to begin with is nothing to be done: at the front door, whose sound may be on, the journey is only being built.)
  const was = useRef(false);
  useEffect(() => {
    if (musicOn) void (SCORE ? music.enable() : music.open());
    else if (was.current) music.disable();
    was.current = musicOn;
  }, [musicOn]);

  // Leaving the page and coming back (on a phone, the sound pauses while it's hidden).
  useEffect(() => music.watchPage(guided), [guided]);

  // Travelling through the portal ducks the track.
  useEffect(() => {
    if (travels) music.duck();
  }, [travels]);

  useProgressFrame((_, dt) => {
    if (!musicOn) return;
    const { phase, menuOpen, textVersionOpen, dossier } = useExperience.getState();
    const { inside, unfold } = eventsFrame.view;
    let loud = 1;
    let muffled = 0.75 * world.underground * (1 - world.teams);
    // (One within another: each has its part of what is left.)
    const within = ([l, m]: Place, k: number) => {
      loud *= 1 - (1 - l) * k;
      muffled += (1 - muffled) * m * k;
    };
    if (phase === 'cinematic' && !introFrame.active) within(teamsFrame.inside ? CREW : HALL, 1);
    within(ROOM, inside * (1 - unfold));
    within(RECORD, inside * unfold);
    within(HOLD, teamsFrame.inside ? 0 : smooth(0, 1, teamsFrame.hold));
    within(DOMAIN, smooth(0.45, 1, teamsFrame.focus));
    if (menuOpen || textVersionOpen) within(PANEL, 1);
    else if (dossier) within(DETAILS, 1);
    const k = 1 - Math.exp(-dt / SOON);
    at.loud += (loud - at.loud) * k;
    at.muffled += (muffled - at.muffled) * k;
    if (Math.abs(loud - at.loud) < 0.002) at.loud = loud;
    music.setMuffle(at.muffled);
    music.setLevel(at.loud * (1 - Math.max(Math.min(1, fx.dusk * 1.15), fx.wall)));
  });

  useEffect(() => () => {
    destroyEffects();
    music.destroy();
  }, []);
  return null;
}
