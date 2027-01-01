/**
 * A look at the finished picture of the world, for whoever asks: it can only be had in the moment it has been drawn. (The mosaic does, whose tiles come in the
 * colours the scene has where they lie: components/experience/passage.)
 */
let asked: ((picture: HTMLCanvasElement) => void) | null = null;

export const glance = {
  /** `look` at the next picture there is, there and then; over once it has, or once there has been none for `most` ms. */
  ask: (look: (picture: HTMLCanvasElement) => void, most: number) =>
    new Promise<void>((go) => {
      const id = window.setTimeout(() => {
        asked = null;
        go();
      }, most);
      asked = (picture) => {
        window.clearTimeout(id);
        look(picture);
        go();
      };
    }),
  /** Here is one. */
  give(picture: HTMLCanvasElement) {
    const tell = asked;
    asked = null;
    tell?.(picture);
  },
};
