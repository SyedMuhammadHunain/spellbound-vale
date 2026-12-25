// The pose of her body for each spell. How her wand moves is in wand.js; reactions.js says when, girl-acts.js shows it.

// Each line goes through [share of the time, value]. What is left out rests:
const REST = {
  lean: 0, // radians forwards
  aside: 0, // radians to her right
  turn: 0, // radians her shoulders turn to her left
  up: 0, // radians her head looks up
  hand: [0.35, -0.8, 0.1], // her free hand, seen from her shoulder: left, up and ahead, in lengths of her arm
  fingers: [0, -1, 0.2], // where they point
  open: 0, // 1: her fingers are straight
  wand: [0, 0, 0], // metres her other hand goes further left, up and ahead
  blow: 0, // how much her cape, hat and hair fly
};
export const HELD = 0.55; // while she holds something, she stays at this share of the time

// time: seconds
export const CASTS = {
  // A lunge: the wand arm forwards, the other one thrown back
  fireball: {
    time: 0.9,
    lean: [[0, -0.08], [0.2, 0.34], [0.55, 0.3], [1, 0]],
    turn: [[0, -0.2], [0.2, 0.5], [0.55, 0.45], [1, 0]],
    hand: [[0, [0.5, -0.3, 0.2]], [0.22, [0.88, -0.15, -0.3]], [0.6, [0.88, -0.2, -0.28]], [1, [0.45, -0.75, -0.1]]],
    fingers: [[0, [0.6, 0, -0.6]], [1, [0.4, -0.8, -0.3]]],
    open: [[0, 1], [1, 0.4]],
    blow: [[0, 0], [0.15, 0.7], [0.45, 0.2], [1, 0]],
  },
  // Both arms call the sky, then she tears it down
  lightning: {
    time: 1.1,
    lean: [[0, -0.14], [0.14, -0.2], [0.32, 0.28], [0.6, 0.24], [1, 0]],
    turn: [[0, 0], [0.14, -0.12], [0.32, 0.2], [1, 0]],
    up: [[0, 0.3], [0.14, 0.35], [0.32, 0], [1, 0]],
    hand: [[0, [0.9, 0.35, 0.15]], [0.14, [0.88, 0.4, 0.12]], [0.34, [0.82, -0.45, -0.1]], [0.65, [0.78, -0.45, -0.1]], [1, [0.7, -0.6, 0]]],
    fingers: [[0, [0.5, 1, 0]], [0.16, [0.5, 1, 0]], [0.34, [0.6, -0.7, 0]], [1, [0.3, -1, 0]]],
    open: [[0, 1], [0.7, 1], [1, 0]],
    wand: [[0, [-0.12, 0.14, -0.05]], [0.14, [-0.12, 0.14, -0.05]], [0.32, [0, -0.05, 0.1]], [0.6, [0, 0, 0]], [1, [0, 0, 0]]],
    blow: [[0, 0.3], [0.3, 0.4], [0.36, 0.9], [0.65, 0.2], [1, 0]],
  },
  // The open hand reaches for the thing, and lifts it with the wand
  telekinesis: {
    time: 1.1,
    lean: [[0, 0.1], [0.2, 0.08], [HELD, -0.1], [1, 0]],
    turn: [[0, -0.2], [HELD, -0.24], [1, 0]],
    hand: [[0, [0.25, -0.35, 0.8]], [0.2, [0.35, -0.3, 0.82]], [HELD, [0.9, 0, 0.38]], [0.75, [0.85, -0.05, 0.36]], [1, [0.4, -0.7, 0.3]]],
    fingers: [[0, [0, 0.2, 1]], [HELD, [0, 0.8, 0.6]], [1, [0, -0.5, 0.6]]],
    open: [[0, 1], [0.8, 1], [1, 0]],
    wand: [[0, [-0.06, 0, 0.05]], [0.6, [-0.06, 0, 0.05]], [1, [0, 0, 0]]],
    blow: [[0, 0.1], [HELD, 0.25], [1, 0]],
  },
  // Her arms open wide, and she swings with the wind that comes
  storm: {
    time: 1.4,
    lean: [[0, 0.1], [0.22, -0.18], [0.5, -0.14], [0.68, 0], [1, 0]],
    aside: [[0, 0.1], [0.3, -0.16], [0.6, 0.14], [1, 0]],
    turn: [[0, -0.4], [0.3, -0.25], [0.52, 0.38], [0.68, 0.2], [0.85, 0], [1, 0]],
    up: [[0, 0], [0.3, 0.2], [0.8, 0.1], [1, 0]],
    hand: [[0, [0.6, -0.3, 0.5]], [0.3, [0.93, 0.12, 0.1]], [0.6, [0.88, 0.3, -0.2]], [0.8, [0.88, 0.05, -0.1]], [1, [0.65, -0.6, 0]]],
    fingers: [[0, [0.6, 0, 0.8]], [0.3, [1, 0.3, 0]], [0.8, [1, 0.3, -0.2]], [1, [0.4, -0.9, 0]]],
    open: [[0, 1], [0.8, 1], [1, 0]],
    wand: [[0, [0, 0, 0.05]], [0.25, [-0.2, 0.02, -0.08]], [0.5, [-0.2, 0.02, -0.08]], [0.7, [0, 0, 0]], [1, [0, 0, 0]]],
    blow: [[0, 0.8], [0.2, 2.6], [0.65, 2.6], [1, 0]],
  },
  // A hand on her heart; then she gives it away
  heal: {
    time: 1.4,
    lean: [[0, 0.12], [0.3, 0.14], [0.55, -0.05], [1, 0]],
    aside: [[0, 0], [0.5, 0.06], [1, 0]],
    up: [[0, -0.2], [0.3, -0.25], [0.55, 0.12], [1, 0]],
    hand: [[0, [-0.2, -0.25, 0.55]], [0.3, [-0.2, -0.22, 0.52]], [0.55, [0.9, -0.08, 0.35]], [0.8, [0.9, -0.12, 0.3]], [1, [0.4, -0.75, 0.2]]],
    fingers: [[0, [-0.8, 0.5, 0]], [0.3, [-0.8, 0.5, 0]], [0.55, [0.3, 0.3, 1]], [1, [0.2, -0.6, 0.6]]],
    open: [[0, 1], [0.85, 1], [1, 0]],
    blow: [[0, 0.1], [0.5, 0.3], [1, 0]],
  },
  // The cut runs through her whole body, from one side to the other
  slash: {
    time: 0.9,
    lean: [[0, 0.1], [0.25, 0.34], [0.55, 0.26], [0.85, 0], [1, 0]],
    turn: [[0, 0.5], [0.25, -0.4], [0.55, -0.32], [0.85, 0], [1, 0]],
    aside: [[0, -0.08], [0.25, 0.14], [0.6, 0.12], [1, 0]],
    hand: [[0, [0.5, -0.2, 0.6]], [0.25, [0.93, 0.22, 0]], [0.6, [0.93, 0.18, 0]], [1, [0.7, -0.6, 0]]],
    fingers: [[0, [0.2, 0, 1]], [0.25, [1, 0.2, -0.2]], [0.6, [1, 0.2, -0.2]], [1, [0.4, -1, 0]]],
    blow: [[0, 0.5], [0.2, 1.6], [0.45, 0.5], [1, 0]],
  },
  // Hard and still as the ice: her free hand steadies her from in front
  ice: {
    time: 0.9,
    lean: [[0, -0.12], [0.3, -0.04], [0.7, -0.04], [1, 0]],
    turn: [[0, 0.35], [0.3, -0.3], [0.7, -0.26], [1, 0]],
    aside: [[0, 0], [0.3, 0.1], [0.7, 0.1], [1, 0]],
    hand: [[0, [0.1, -0.15, 0.6]], [0.3, [0.62, -0.12, 0.66]], [0.7, [0.62, -0.14, 0.64]], [1, [0.4, -0.75, 0.2]]],
    fingers: [[0, [-0.6, 0.6, 0.3]], [0.3, [0.4, 0.9, 0.3]], [0.7, [0.4, 0.9, 0.3]], [1, [0.2, -0.8, 0.4]]],
    open: [[0, 1], [0.8, 1], [1, 0]],
    blow: [[0, 0.2], [0.3, 0.5], [0.6, 0.1], [1, 0]],
  },
  // She pulls the sky together against its weight, far back on her heels
  hole: {
    time: 1.4,
    lean: [[0, 0.16], [0.35, -0.34], [0.75, -0.3], [1, 0]],
    turn: [[0, 0.1], [0.35, -0.12], [1, 0]],
    up: [[0, 0.1], [0.35, 0.2], [0.75, 0.2], [1, 0]],
    hand: [[0, [0.35, 0.3, 0.85]], [0.12, [0.35, 0.32, 0.85]], [0.35, [0.8, -0.12, 0.2]], [0.75, [0.8, -0.14, 0.2]], [1, [0.4, -0.75, 0.1]]],
    fingers: [[0, [0, 0.5, 1]], [0.35, [0.1, 1, 0.4]], [0.75, [0.1, 1, 0.4]], [1, [0, -0.6, 0.6]]],
    open: [[0, 1], [0.12, 1], [0.35, 0], [1, 0]],
    blow: [[0, 0], [0.35, 0.9], [0.75, 0.8], [1, 0]],
  },
  // Two lights become one between her hands; when it flies, all of her goes behind it
  ball: {
    time: 1.7,
    lean: [[0, 0], [HELD, -0.16], [0.68, 0.32], [0.85, 0.24], [1, 0]],
    turn: [[0, 0], [HELD, -0.28], [0.68, 0.36], [0.85, 0.28], [1, 0]],
    up: [[0, 0.1], [HELD, 0.15], [0.68, 0], [1, 0]],
    hand: [[0, [0.05, -0.15, 0.7]], [0.25, [0.05, -0.1, 0.72]], [HELD, [0.92, 0.1, 0.25]], [0.68, [0.4, 0.05, 0.88]], [0.85, [0.4, 0, 0.85]], [1, [0.4, -0.75, 0.2]]],
    fingers: [[0, [0.3, 0.8, 0.4]], [HELD, [0.3, 1, 0.2]], [0.68, [0, 0.8, 0.6]], [1, [0, -0.6, 0.6]]],
    open: [[0, 1], [0.88, 1], [1, 0]],
    blow: [[0, 0.2], [HELD, 0.7], [0.68, 1.2], [1, 0]],
  },
  // She draws the dragon back over her shoulder, low on her knees, and throws it out with her whole body.
  // Her free hand is a claw beside her face, and closes as it goes.
  flame: {
    time: 1.6,
    lean: [[0, 0.05], [0.22, -0.24], [0.4, 0.4], [0.75, 0.3], [1, 0]],
    turn: [[0, 0], [0.22, -0.6], [0.4, 0.55], [0.75, 0.4], [1, 0]],
    aside: [[0, 0], [0.22, -0.1], [0.4, 0.12], [0.75, 0.08], [1, 0]],
    up: [[0, 0], [0.22, 0.25], [0.4, -0.05], [1, 0]],
    hand: [[0, [0.3, -0.2, 0.7]], [0.22, [0.45, 0.25, 0.65]], [0.4, [0.9, 0.05, -0.25]], [0.75, [0.88, -0.02, -0.2]], [1, [0.4, -0.75, 0.1]]],
    fingers: [[0, [0, 0.6, 0.8]], [0.22, [-0.2, 1, 0.4]], [0.4, [0.8, 0.1, -0.5]], [1, [0, -0.6, 0.6]]],
    open: [[0, 0.5], [0.22, 0.6], [0.36, 0.1], [0.8, 0.1], [1, 0]],
    wand: [[0, [0, 0, 0]], [0.22, [-0.18, 0.2, -0.22]], [0.4, [0, -0.02, 0.16]], [0.75, [0, 0, 0.08]], [1, [0, 0, 0]]],
    blow: [[0, 0.2], [0.22, 0.7], [0.42, 2.4], [0.75, 1.4], [1, 0]],
  },
};

const mix = (a, b, t) => (Array.isArray(a) ? a.map((value, i) => mix(value, b[i], t)) : a + (b - a) * t);
function along(line, share) {
  const next = line.findIndex(([from]) => from > share);
  if (next === -1) return line.at(-1)[1];
  if (next === 0) return line[0][1];
  const [[from, a], [to, b]] = [line[next - 1], line[next]];
  const t = (share - from) / (to - from);
  return mix(a, b, t * t * (3 - 2 * t));
}

// All numbers of a pose at a share of its time
export function castAt(spell, share) {
  return Object.fromEntries(Object.entries(REST).map(([key, rest]) => [key, CASTS[spell][key] ? along(CASTS[spell][key], share) : rest]));
}
