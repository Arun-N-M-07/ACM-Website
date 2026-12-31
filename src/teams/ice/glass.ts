/** What a card's glass knows of the ice in it: where the wave has taken the frost off (the card's own shader asks: world/DomainCards). */
import { type Texture, Vector2, Vector4 } from 'three';
import { DOMAIN_COUNT } from '@/content/teams';

/** The knots' small picture (wave.ts: `bytes`), whether anything of it is awake, where the first knot is and how far it is to the next, and how many there are. */
export const iceUniforms = () => ({ tIce: { value: null as Texture | null }, uIce: { value: 0 }, uKnot: { value: new Vector4(0, 0, 1, 1) }, uKnots: { value: new Vector2(1, 1) } });
/** (Each put here by its card, with the lettering on it.) */
export const iceGlass: ((ReturnType<typeof iceUniforms> & { uFace: { value: Texture } }) | null)[] = Array.from({ length: DOMAIN_COUNT }, () => null);

export const BARED = /* glsl */ `
uniform sampler2D tIce;
uniform float uIce;
uniform vec4 uKnot;
uniform vec2 uKnots;
/** How much of the frost is gone at a point of the card (m from its middle): between the four knots round it, each second row of which is half a step along. */
float bared(vec2 p) {
  vec2 q = (p - uKnot.xy) / uKnot.zw;
  float row = floor(q.y);
  vec2 along = q.x + 0.5 - 0.5 * mod(vec2(row, row + 1.0), 2.0);
  float below = texture2D(tIce, vec2(along.x, row + 0.5) / uKnots).a;
  float above = texture2D(tIce, vec2(along.y, row + 1.5) / uKnots).a;
  return smoothstep(0.0, 1.0, mix(below, above, q.y - row));
}
`;
