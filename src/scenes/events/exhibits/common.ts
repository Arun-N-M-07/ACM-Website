/**
 * Shared machinery for the event exhibits: the room clock (how far through
 * its visit a room is, straight from scroll — so every installation scrubs),
 * and small canvas helpers the wall projections share.
 */
import { useFrame } from '@react-three/fiber';
import { type ComponentType, type MutableRefObject, useRef } from 'react';
import { type Object3D, type PerspectiveCamera, Vector3 } from 'three';
import type { EventRecord } from '@/content/events';
import { PALETTE } from '@/config/palette';
import { eventsFrame } from '../state';
import { fitSize, text } from '@/systems/textures/typeset';
import { readRoomClock, type RoomClock } from './roomClock';

// (The clock and the Prodigy wall's timing live in roomClock.ts — no renderer in them — so the page's
// own code can read them without loading the 3D world.)
export { PUZZLE_PIECES, puzzleOrder, puzzlePiece, puzzleSpan, readRoomClock, type RoomClock } from './roomClock';

export function useRoomClock(index: number) {
  const clock = useRef<RoomClock>({ u: -0.3, here: false, near: false, presence: 0 });
  useFrame(() => {
    readRoomClock(index, clock.current);
  });
  return clock;
}

// ─── Pointer proximity ─────────────────────────────────────────────────────

const _ndc = new Vector3();

/** Residency is not activity: keep the installations built, but don't animate a hidden chapter. */
export function visibleInScene(object: Object3D) {
  for (let parent: Object3D | null = object; parent; parent = parent.parent) if (!parent.visible) return false;
  return true;
}

/**
 * How close the (mouse) pointer is to a world point on screen: 1 over it,
 * easing to 0 at `radius` (in screen heights). Touch doesn't hover, so it
 * stays 0 there; nothing depends on it — it only lets an artifact answer.
 */
export function pointerNear(point: Vector3, camera: PerspectiveCamera, radius = 0.16) {
  // EventsUI already owns this normalized pointer, including touch/leave/blur and teardown.
  // An exhibit must not install a permanent second window listener on its first use.
  const pointer = eventsFrame.pointer;
  if (!pointer.active) return 0;
  _ndc.copy(point).project(camera);
  if (_ndc.z > 1) return 0;
  const d = Math.hypot((_ndc.x - pointer.x) * camera.aspect, _ndc.y - pointer.y) / 2;
  return 1 - sstep(d, radius * 0.35, radius);
}

/** Up across [a, b] and back down across [c, d]. */
export const swell = (s: number, a: number, b: number, c: number, d: number) => sstep(s, a, b) * (1 - sstep(s, c, d));

export type Wall = 'back' | 'left' | 'right';

export interface WallInfo {
  ev: EventRecord;
  index: number;
  total: number;
  /** Drawn for an upright phone (EventRoom). */
  tall?: boolean;
}

/** Draws one wall of a room's projection for visit progress `u` at time `t`. */
export type WallDraw = (ctx: CanvasRenderingContext2D, w: number, h: number, wall: Wall, u: number, t: number, info: WallInfo) => void;

export interface PieceProps {
  event: EventRecord;
  /** The room's place in the corridor. */
  index: number;
  /** Multiplier on the room's light (1 = as the room sets it): an installation can let the room respond. */
  response: MutableRefObject<number>;
  width: number;
  depth: number;
  height: number;
  clock: MutableRefObject<RoomClock>;
  /** Laid out for an upright phone (EventRoom): `width` is then what is seen of the wall. */
  tall?: boolean;
}

export interface Exhibit {
  /** One line on what the installation does (for docs / dev tools). */
  idea: string;
  walls: WallDraw;
  Piece: ComponentType<PieceProps>;
  /** Room light level before the visit starts (a room can stay dark until its installation lights it). */
  darkUntil?: number;
  /** Walls whose projection also plays on time (`t`), not only the visit: they keep redrawing while the room is near. */
  timeWalls?: Wall[];
}

// ─── Canvas helpers ────────────────────────────────────────────────────────

export const BONE = PALETTE.bone;
export const DIM = 'rgba(239,233,223,0.6)';
export const pad2 = (n: number) => String(n).padStart(2, '0');
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const ramp = (u: number, a: number, b: number) => clamp01((u - a) / (b - a));
export const sstep = (u: number, a: number, b: number) => {
  const x = ramp(u, a, b);
  return x * x * (3 - 2 * x);
};

/** Deterministic pseudo-random in [0, 1) from an integer. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * The part of a back wall that is in view from the room's threshold, as fractions of its width: all
 * of it but its edges (the camera looks straight in, and nothing covers the room while it plays —
 * its record comes after).
 */
export function openSpan(_index: number): [number, number] {
  return [0.08, 0.92];
}

/**
 * Where a back wall's title begins, as a fraction of its width: seen from before the matrix, a room
 * in its right-hand column has the near end of its back wall hidden by its own left wall, so its
 * title starts clear of that; elsewhere, at the wall's edge as ever.
 */
const titleFrom = (index: number) => ((index % 3) === 2 ? 0.25 : 0.045);

/** The exhibit's title, painted across the top of its back wall. Returns the y where the installation can start. */
export function titleBand(ctx: CanvasRenderingContext2D, w: number, h: number, info: WallInfo, ink: string = BONE, dim: string = DIM) {
  const u = h / 100;
  // (On an upright phone the wall is the screen: its name by itself, from the edge; the line over it would be too small to read.)
  if (info.tall) {
    const left = w * 0.05;
    text(ctx, info.ev.title, left, u * 17, { family: 'serif', size: fitSize(ctx, info.ev.title, w * 0.9, { family: 'serif', size: u * 13 }, u * 13, u * 5), color: ink });
    return u * 26;
  }
  const x = w * titleFrom(info.index);
  ctx.fillStyle = info.ev.accent;
  ctx.fillRect(x, u * 6, u * 5, u * 0.8);
  text(ctx, `ROOM ${pad2(info.index + 1)} / ${pad2(info.total)}   ·   ${info.ev.kind.toUpperCase()}   ·   ${info.ev.cadence.toUpperCase()}${info.ev.flagship ? '   ·   FLAGSHIP' : ''}`, x + u * 7, u * 7.2, {
    family: 'mono',
    size: u * 2.6,
    color: dim,
    tracking: 0.24,
  });
  const size = fitSize(ctx, info.ev.title, Math.min(w * 0.7, w * 0.97 - x), { family: 'serif', size: u * 13 }, u * 13, u * 7);
  text(ctx, info.ev.title, x - u * 0.4, u * 20, { family: 'serif', size, color: ink });
  return u * 26;
}

/** First `n` characters of `s` revealed across [a, b] of `u`. */
export function typed(s: string, u: number, a: number, b: number) {
  return s.slice(0, Math.floor(s.length * ramp(u, a, b)));
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Syntax-coloured code on a dark screen (decorative), for laptops and monitors. */
export function codeScreen(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, w, h);
  const colors = ['#7fb0ff', '#e8c07a', '#9fd3a8', '#d6d3cc', '#c49bdd'];
  const lh = h / 11;
  for (let i = 0; i < 10; i++) {
    let x = w * 0.06 + ((i * 7 + seed) % 3) * w * 0.05;
    const n = 1 + ((i * 3 + seed) % 4);
    for (let k = 0; k < n; k++) {
      const len = w * (0.06 + (((i + k + seed) * 13) % 7) * 0.025);
      ctx.fillStyle = colors[(i + k + seed) % colors.length];
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x, lh * (i + 0.7), len, lh * 0.4);
      x += len + w * 0.025;
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * A code review on a dark screen (decorative), for the mentors' monitors: a diff, its added and
 * removed lines marked in the gutter, and a comment left beside it.
 */
export function reviewScreen(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  ctx.fillStyle = '#0b100e';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(239,233,223,0.07)';
  ctx.fillRect(0, 0, w, h * 0.1);
  ctx.fillStyle = 'rgba(143,217,180,0.75)';
  ctx.fillRect(w * 0.04, h * 0.035, w * 0.1, h * 0.035);
  ctx.fillStyle = 'rgba(239,233,223,0.35)';
  ctx.fillRect(w * 0.17, h * 0.035, w * 0.22, h * 0.035);
  const colors = ['#9fb8c9', '#d8c9a3', '#c9c4bb', '#a9cdb8'];
  const lh = (h * 0.84) / 12;
  for (let i = 0; i < 12; i++) {
    const y = h * 0.13 + i * lh;
    const kind = (i * 5 + seed) % 7 === 0 ? -1 : (i * 3 + seed) % 5 === 0 || (i * 3 + seed) % 5 === 1 ? 1 : 0;
    if (kind) {
      ctx.fillStyle = kind > 0 ? 'rgba(95,181,138,0.16)' : 'rgba(201,128,114,0.15)';
      ctx.fillRect(0, y, w * 0.64, lh * 0.9);
      ctx.fillStyle = kind > 0 ? '#8fd9b4' : '#d49a8f';
      ctx.fillRect(w * 0.025, y + lh * 0.38, w * 0.014, lh * 0.16);
      if (kind > 0) ctx.fillRect(w * 0.028, y + lh * 0.26, w * 0.008, lh * 0.4);
    }
    let x = w * 0.06 + ((i * 7 + seed) % 3) * w * 0.035;
    const n = 1 + ((i * 3 + seed) % 3);
    for (let k = 0; k < n; k++) {
      const len = w * (0.05 + (((i + k + seed) * 13) % 6) * 0.022);
      ctx.fillStyle = colors[(i + k + seed) % colors.length];
      ctx.globalAlpha = 0.8;
      ctx.fillRect(x, y + lh * 0.3, len, lh * 0.34);
      x += len + w * 0.02;
    }
    ctx.globalAlpha = 1;
  }
  // The review comment, beside the diff.
  ctx.fillStyle = 'rgba(239,233,223,0.08)';
  ctx.fillRect(w * 0.68, h * 0.3, w * 0.28, h * 0.36);
  ctx.fillStyle = 'rgba(143,217,180,0.8)';
  ctx.fillRect(w * 0.68, h * 0.3, w * 0.008, h * 0.36);
  ctx.fillStyle = 'rgba(239,233,223,0.55)';
  for (let i = 0; i < 4; i++) ctx.fillRect(w * 0.71, h * (0.36 + i * 0.07), w * (i === 3 ? 0.12 : 0.21), h * 0.025);
}
