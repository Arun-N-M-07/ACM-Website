/** The Tech Talks' voices (./pieces: TalkSignal; ./heard): the room's play as seconds of the talk, and what is said when. */
export const TALK_SPAN = 14;
/** When each speaker's phrase leaves the microphone (s into the talk). */
export const PHRASES = [0.4, 4.2, 8.0];
/** One phrase: syllables (s from its start) and their stress. */
export const SYLLABLES: [number, number][] = [[0.05, 0.7], [0.26, 1], [0.45, 0.72], [0.68, 0.95], [0.86, 0.55], [1.1, 0.85], [1.3, 0.62], [1.55, 0.42]];
export const PHRASE_LEN = 1.75;
