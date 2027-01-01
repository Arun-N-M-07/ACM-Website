/** A canvas to draw on, and nothing else: for whoever draws without the world's engine. */
export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(width));
  canvas.height = Math.max(2, Math.round(height));
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}
