/**
 * The Crew's glass and metal, made lighter for a phone (config/quality: lens `single`). A card fills half of a
 * phone's screen, others stand behind it, and every one of its pixels is lit, reflected twice and frosted: it is
 * the dearest thing in the journey. What goes is what isn't seen there: the pooled lamps, of which the only one
 * near this world is the pointer's glint, and a finger has none.
 *
 * The picture behind the glass is also drawn smaller there (TeamsWorld), and three takes the frost from it in steps
 * of a blur measured by that picture's own size: the smaller it was, the wider the blur, until the spine behind a
 * card was no more than a tint. So the step is worked out as for the whole size (`behind`): the frost stays what it is.
 */
import { ShaderChunk, type WebGLRenderer } from 'three';

/** How many times wider the screen's picture is than the one drawn for behind the glass. */
export const behind = { uBehind: { value: 1 } };

/** One line of three’s own shader for another (and a word about it, should a later three no longer have it). */
export const swap = (chunk: string, from: string, to: string) => {
  if (!chunk.includes(from)) console.warn('[teams] three’s shader has changed: there is no', from);
  return chunk.replaceAll(from, to);
};
const LIGHTS = swap(ShaderChunk.lights_fragment_begin, '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');
const FROST = swap(
  swap(
    ShaderChunk.transmission_pars_fragment,
    'float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );',
    'float lod = max( 0.0, log2( transmissionSamplerSize.x * uBehind ) * applyIorToRoughness( roughness, ior ) - log2( uBehind ) );',
  ),
  // (The same point on the screen, without multiplying two matrices for every pixel of the glass.)
  'projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 )',
  'projMatrix * ( viewMatrix * vec4( refractedRayExit, 1.0 ) )',
);

/**
 * That picture's edges three smooths four times over, which nobody can see through frost: not on a phone. (It is three's
 * own, made the first time glass is drawn and never handed out; but while the spine is drawn into it, it is the one
 * being drawn to. It is let go of after the frame, and made again as the next one wants it.)
 */
export function unsmoothed(gl: WebGLRenderer) {
  const picture = gl.getRenderTarget();
  if (!picture || picture.samples !== 4 || !picture.texture.generateMipmaps) return;
  queueMicrotask(() => {
    picture.samples = 0;
    picture.dispose();
  });
}

/** Makes a physical material's shader so (in its onBeforeCompile). */
export function lean(shader: { fragmentShader: string; uniforms: Record<string, { value: unknown }> }) {
  Object.assign(shader.uniforms, behind);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <lights_fragment_begin>', LIGHTS)
    .replace('#include <transmission_pars_fragment>', `uniform float uBehind;\n${FROST}`);
}
