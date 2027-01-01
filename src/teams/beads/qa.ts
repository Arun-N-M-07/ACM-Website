/**
 * Test hooks (debug.ts). `show`: the hand is drawn on its canvas although every card in it is whole, to be held against the page's own.
 * `times`: set to a list, every frame of it is waited for, and how long that took is put down there (ms). `ready`: what the cards of the
 * open domain are made of is there.
 */
export const beadsQa: { show: boolean; times: number[] | null; ready: boolean } = { show: false, times: null, ready: false };
