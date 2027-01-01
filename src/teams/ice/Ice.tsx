'use client';
/**
 * The ice of the Crew's glass cards under the cursor: a wave of light in a net of triangles, and the frost that gives way to it. (After the
 * ice at igloo.inc.) What it does is worked out in ./wave, what it is drawn on is made in ./net, and all its numbers are in ./config.
 *
 * Every card on the spine has it. The people's cards don't: they are elements of the page (../ui), and nothing here knows of them.
 * It lies on a card's face and goes wherever the card does; the card itself knows only where its frost is gone (./glass). A cursor's: a
 * finger opens a card, and there is nothing for it to stir. While nothing is awake nothing is worked out and nothing drawn.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, BufferAttribute, DataTexture, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix4, Mesh, RawShaderMaterial, RGBAFormat, Sphere, type Texture, UnsignedByteType, Vector2, Vector3 } from 'three';
import { QUALITY } from '@/config/quality';
import { TEAM_DOMAINS } from '@/content/teams';
import { useExperience } from '@/store/experience';
import { smoothstep } from '@/systems/camera/pose';
import { cardPick, cursorAbout } from '../controller';
import type { Composition } from '../layout';
import { teamsFrame, teamsWorldActive } from '../state';
import { ICE } from './config';
import { iceGlass } from './glass';
import { weave } from './net';
import { hear, iceSound } from './sound';
import { AGES, Wave } from './wave';

/** The slab's bevel, before the plane a card is found by (m: DomainCards); and a hair, not to be in the glass. */
const FACE = 0.022 + 0.003;

/** How bright a place is that the front was at so long ago (s; less than nothing: it is on its way). */
const FLASH = /* glsl */ `
  float flash(float ago) { return ago < 0.0 ? pow(max(0.0, 1.0 + ago / BEFORE), 2.0) : exp(-ago / FLASHES); }
`;
const GLOW = {
  vertexShader: /* glsl */ `
    precision highp float;
    precision highp sampler2D;
    in vec3 position;
    /** A thread: both its ends on the card, and where they are in the knots' picture. */
    in vec4 ends, knots;
    uniform sampler2D tIce;
    uniform mat4 modelViewMatrix, projectionMatrix;
    /** Half the picture and one CSS px, in its points; and how much of all this there is. */
    uniform vec2 uHalf;
    uniform float uPx, uThere;
    /** Of both its knots: how long ago the front was there and how bright, or (vOne < 0.5: two that have nothing to do with each other) how bright it is there now; and the light left. */
    flat out vec4 vFront;
    flat out vec2 vLeft;
    flat out float vOne;
    out vec3 vAt;
    out vec2 vOn;
    ${FLASH}
    void main() {
      vec4 one = texelFetch(tIce, ivec2(knots.xy), 0), two = texelFetch(tIce, ivec2(knots.zw), 0);
      vec2 ago = vec2(one.r, two.r) * (LATE - EARLY) + EARLY, strong = vec2(one.g, two.g);
      vLeft = vec2(one.b, two.b);
      vOne = 0.0;
      vAt = vec3(0.0);
      vOn = vec2(0.0);
      vFront = vec4(0.0);
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vec2 now = strong * vec2(flash(ago.x), flash(ago.y));
      float most = max(now.x, now.y) + max(vLeft.x, vLeft.y);
      // The same front, if it takes no longer from one to the other than a front does: then it is somewhere on the thread, or was.
      if (min(strong.x, strong.y) > 0.0 && abs(ago.x - ago.y) < 1.7 * distance(ends.xy, ends.zw) / PACE) {
        vOne = 1.0;
        if (min(ago.x, ago.y) < 0.0 && max(ago.x, ago.y) > 0.0) most += max(strong.x, strong.y);
      }
      vFront = vOne > 0.5 ? vec4(ago, strong) : vec4(now, 0.0, 0.0);
      if (most * uThere < 0.02) return;
      mat4 seen = projectionMatrix * modelViewMatrix;
      vec4 a = seen * vec4(ends.xy, 0.0, 1.0), b = seen * vec4(ends.zw, 0.0, 1.0);
      if (min(a.w, b.w) < 0.05) return;
      vec2 way = (b.xy / b.w - a.xy / a.w) * uHalf;
      float far = max(length(way), 1e-3);
      way /= far;
      // (Only as wide as there is glow to see.)
      float wide = (THREAD * 2.4 + HALO * 1.5 * smoothstep(0.2, 0.6, most)) * uPx;
      vec2 off = (way * (position.x * 2.0 - 1.0) + vec2(-way.y, way.x) * position.y) * wide;
      vec4 at = mix(a, b, position.x);
      gl_Position = vec4(at.xy + off / uHalf * at.w, at.zw);
      vAt = vec3(position.x * far + (position.x * 2.0 - 1.0) * wide, position.y * wide, far) / uPx;
      vOn = mix(ends.xy, ends.zw, position.x);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    flat in vec4 vFront;
    flat in vec2 vLeft;
    flat in float vOne;
    in vec3 vAt;
    in vec2 vOn;
    uniform sampler2D tFace;
    /** The card: how wide, how high, how round its corners. */
    uniform vec3 uCard;
    uniform float uThere;
    out vec4 colour;
    ${FLASH}
    void main() {
      float u = clamp(vAt.x / vAt.z, 0.0, 1.0);
      float lit = vOne > 0.5 ? mix(vFront.z, vFront.w, u) * flash(mix(vFront.x, vFront.y, u)) : mix(vFront.x, vFront.y, u);
      lit = pow(min(1.0, lit + mix(vLeft.x, vLeft.y, u)), 2.2) * uThere;
      float d = length(vec2(max(max(-vAt.x, vAt.x - vAt.z), 0.0), vAt.y));
      // (Six threads meet in a knot: each brings only its share of the light there, and of the point the knot is.)
      float knot = min(vAt.x, vAt.z - vAt.x);
      float thread = exp(-d * d / (THREAD * THREAD)) * mix(0.36, 1.0, smoothstep(0.0, 3.0, knot)) + 0.3 * exp(-(knot * knot + vAt.y * vAt.y) / (KNOT * KNOT));
      float halo = GLOWS * lit * exp(-d * d / (HALO * HALO * 0.36));
      vec3 light = mix(vec3(0.62, 0.74, 1.0), vec3(0.93, 0.97, 1.0), smoothstep(0.05, 0.6, lit)) * thread + vec3(0.46, 0.62, 1.0) * halo;
      // It ends where the card does, and lies under the lettering.
      vec2 q = abs(vOn) - uCard.xy * 0.5 + uCard.z;
      float in1 = 1.0 - smoothstep(-0.012, 0.0, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uCard.z);
      float ink = texture(tFace, vOn / uCard.xy + 0.5).a;
      colour = vec4(light * lit * in1 * (1.0 - 0.8 * ink) * STRENGTH, 1.0);
    }
  `,
};
const withNumbers = (glsl: string) => {
  const { before, flash, strength, thread, glow, glows } = ICE.light;
  return `${Object.entries({ EARLY: AGES[0], LATE: AGES[1], PACE: ICE.wave.pace, BEFORE: before, FLASHES: flash, STRENGTH: strength, THREAD: thread, KNOT: thread * 1.7, HALO: glow, GLOWS: glows })
    .map(([k, v]) => `#define ${k} (${v.toFixed(4)})`)
    .join('\n')}\n${glsl}`;
};

/** One card's. */
interface Sheet {
  card: number;
  wave: Wave;
  knots: DataTexture;
  glow: Mesh<InstancedBufferGeometry, RawShaderMaterial>;
}

/** Where on the plane whose way to the screen is `m` a point of the screen is (NDC; m, y up). */
function onPlane(m: Matrix4, x: number, y: number, out: Vector2) {
  const e = m.elements;
  const a = e[0] - x * e[3];
  const b = e[4] - x * e[7];
  const c = e[1] - y * e[3];
  const d = e[5] - y * e[7];
  const p = x * e[15] - e[12];
  const q = y * e[15] - e[13];
  const det = a * d - b * c || 1e-9;
  return out.set((p * d - b * q) / det, (a * q - c * p) / det);
}

const _seen = new Matrix4();
const _from = new Vector2();
const _to = new Vector2();
const _size = new Vector2();

export function Ice({ comp }: { comp: Composition }) {
  const gl = useThree((s) => s.gl);
  const quality = useExperience((s) => s.quality);
  const still = useExperience((s) => s.reducedMotion);
  // (None on a phone, whose finger has nothing to stir here, nor where the browser draws on the CPU.)
  const small = QUALITY[quality].lens === 'single';

  const all = useMemo(() => {
    if (small) return null;
    const net = weave(comp.cardW, comp.cardH, ICE.net.cell, ICE.net.stray);
    // One net for all of them: a thread is a strip as wide as it glows, laid from knot to knot in the graphics chip.
    const threads = new InstancedBufferGeometry();
    threads.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0]), 3));
    threads.setIndex([0, 1, 2, 2, 1, 3]);
    const many = net.threads.length / 2;
    const ends = new Float32Array(many * 4);
    const knots = new Uint16Array(many * 4);
    for (let t = 0; t < many * 2; t++) {
      const k = net.threads[t];
      ends[t * 2] = net.at[k * 2];
      ends[t * 2 + 1] = net.at[k * 2 + 1];
      knots[t * 2] = k % net.across;
      knots[t * 2 + 1] = Math.floor(k / net.across);
    }
    threads.setAttribute('ends', new InstancedBufferAttribute(ends, 4));
    threads.setAttribute('knots', new InstancedBufferAttribute(knots, 4));
    threads.instanceCount = many;
    threads.boundingSphere = new Sphere(new Vector3(), Math.hypot(comp.cardW, comp.cardH) / 2 + 0.1);
    const shared = { uHalf: { value: new Vector2(1, 1) }, uPx: { value: 1 }, uThere: { value: 1 }, uCard: { value: new Vector3(comp.cardW, comp.cardH, comp.corner) } };
    const sheets: Sheet[] = TEAM_DOMAINS.map((d, card) => {
      const wave = new Wave(net);
      const picture = new DataTexture(wave.bytes, net.across, net.down, RGBAFormat, UnsignedByteType);
      picture.magFilter = picture.minFilter = LinearFilter;
      picture.needsUpdate = true;
      const glow = new Mesh(
        threads,
        new RawShaderMaterial({
          vertexShader: withNumbers(GLOW.vertexShader),
          fragmentShader: withNumbers(GLOW.fragmentShader),
          glslVersion: GLSL3,
          uniforms: { ...shared, tIce: { value: picture }, tFace: { value: null as Texture | null } },
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      );
      glow.name = `ice-${d.slug}`;
      glow.matrixAutoUpdate = false;
      glow.visible = false;
      return { card, wave, knots: picture, glow };
    });
    return { net, threads, shared, sheets };
  }, [comp.cardW, comp.cardH, comp.corner, small]);

  useEffect(
    () => () => {
      if (!all) return;
      all.threads.dispose();
      for (const s of all.sheets) {
        const glass = iceGlass[s.card];
        if (glass) {
          glass.uIce.value = 0;
          glass.tIce.value = null;
        }
        s.knots.dispose();
        s.glow.material.dispose();
      }
    },
    [all],
  );

  /** The cursor, as it was in the last frame: where, how fast, and over which of the cards. (`any`: something of all this was awake then.) */
  const cursor = useRef({ here: false, x: 0, y: 0, pace: 0, on: -1, any: false }).current;

  useFrame(({ camera, size }, delta) => {
    if (!all) return;
    const f = teamsFrame;
    const dt = Math.min(0.05, delta);
    const live = teamsWorldActive();
    if (!live && !cursor.any) return;
    const may = live && !still && cursorAbout();

    // How far the cursor has gone, by itself (a card that goes by under one at rest isn't touched), and how fast that is.
    const { x, y } = f.pointer;
    const gone = may && cursor.here ? Math.hypot((x - cursor.x) * (size.width / Math.max(1, size.height)), y - cursor.y) / 2 : 0;
    cursor.pace = may ? cursor.pace + (gone / Math.max(dt, 1e-3) - cursor.pace) * (1 - Math.exp(-dt / ICE.hand.over)) : 0;
    const on = may ? f.hover : -1;
    const hard = smoothstep(ICE.hand.still, ICE.hand.full, cursor.pace);

    if (live) camera.updateMatrixWorld();
    let over = false;
    cursor.any = false;
    for (const s of all.sheets) {
      const { card, wave, glow, knots } = s;
      // (Its way onto the card is on it as well, and its way off.)
      if (gone > 0 && (card === on || card === cursor.on)) {
        _seen.multiplyMatrices(_seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), cardPick[card].matrix);
        onPlane(_seen, cursor.x, cursor.y, _from);
        onPlane(_seen, x, y, _to);
        wave.stroke(_from.x, _from.y, _to.x, _to.y, dt, hard);
      }
      if (card === on) over = true;
      const glass = iceGlass[card];
      if (wave.awake && (!live || still)) wave.still();
      else if (wave.awake) wave.step(dt);
      else if (!glow.visible) continue;
      cursor.any = true;
      knots.needsUpdate = true;
      glow.visible = wave.awake;
      glow.matrix.copy(cardPick[card].matrix);
      glow.matrix.elements[12] += glow.matrix.elements[8] * FACE;
      glow.matrix.elements[13] += glow.matrix.elements[9] * FACE;
      glow.matrix.elements[14] += glow.matrix.elements[10] * FACE;
      glow.matrixWorldNeedsUpdate = true;
      if (!glass) continue;
      glow.material.uniforms.tFace.value = glass.uFace.value;
      glass.tIce.value = knots;
      glass.uKnot.value.set(all.net.x, all.net.y, all.net.dx, all.net.dy);
      glass.uKnots.value.set(all.net.across, all.net.down);
      glass.uIce.value = wave.awake ? 1 : 0;
    }
    hear(over ? cursor.pace : 0, dt);
    if (iceSound.level > 0) cursor.any = true;
    if (cursor.any) {
      const { shared } = all;
      gl.getDrawingBufferSize(_size);
      shared.uHalf.value.copy(_size).multiplyScalar(0.5);
      shared.uPx.value = gl.getPixelRatio();
      // (Nothing of it is in the way of the eye as that goes through a card.)
      shared.uThere.value = 1 - smoothstep(0.12, 0.42, f.focus);
    }
    cursor.here = may;
    cursor.x = x;
    cursor.y = y;
    cursor.on = on;
  });

  if (!all) return null;
  return (
    <>
      {all.sheets.map((s) => (
        <primitive key={s.card} object={s.glow} dispose={null} />
      ))}
    </>
  );
}
