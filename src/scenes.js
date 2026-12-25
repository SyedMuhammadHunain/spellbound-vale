// The short scene of every spell: how slow the world is, which colour lies on it, how the camera moves.
// Pure numbers. scene-view.js draws, glow.js colours the picture, main.js slows the world.
import * as THREE from 'three';

export const MOST_LATE = 0.15; // seconds: no spell comes later than this because of its scene
export const SHORT_TIME = 0.2;
const RESTS = 10; // seconds without a spell, then its full scene comes again
const TAKES_OVER = 0.07; // seconds from one scene to a newer one
const FADES = 0.35; // seconds: the older colour goes slowly, so that it never flickers between two scenes

// Each line goes through [seconds, value]. What is left out rests:
const REST = {
  world: 1, // how fast the world goes; her own steps, her mouse and her spells never slow down
  magic: 1, // how fast drawn magic goes
  amount: 0, // how much of the colour lies on the world
  ink: 0, // the picture as if drawn with ink
  lines: 0, // ink lines that run to the place
  frost: 0, // frost flowers at the edge of the picture
  bend: 0, // light bends round the place
  pull: 0, // degrees; the picture comes nearer
  shake: 0, // radians
};

// dark and light: the colours of the world, for black and for white. wait: seconds until the spell itself begins.
// cast: from the moment she casts. hit: from the moment it arrives, for those that fly.
export const SCENES = {
  fireball: {
    dark: '#0e0101', light: '#c8470f', wait: 0.12,
    cast: {
      world: [[0, 1], [0.05, 0.3], [0.12, 0.3], [0.2, 1]],
      amount: [[0, 0], [0.09, 0.9], [0.2, 0.86], [0.55, 0.45], [0.95, 0]],
      pull: [[0, 0], [0.12, 3], [0.24, -1.5], [0.5, 0]],
    },
    hit: {
      world: [[0, 1], [0.07, 1], [0.1, 0.03], [0.27, 0.03], [0.45, 1]],
      magic: [[0, 1], [0.07, 1], [0.1, 0.03], [0.27, 0.03], [0.36, 1]],
      amount: [[0, 0], [0.07, 1], [0.28, 1], [0.6, 0]],
      ink: [[0, 0], [0.07, 1], [0.27, 1], [0.38, 0]],
      lines: [[0, 0], [0.07, 1], [0.27, 1], [0.36, 0]],
      pull: [[0, 0], [0.08, 2], [0.28, 2.6], [0.38, -1.5], [0.6, 0]],
      shake: [[0, 0], [0.27, 0], [0.3, 0.009], [0.55, 0]],
    },
  },
  lightning: {
    dark: '#00020c', light: '#1b46a8', wait: 0.12,
    cast: {
      world: [[0, 1], [0.06, 0.1], [0.42, 0.06], [0.62, 1]],
      magic: [[0, 1], [0.17, 1], [0.2, 0.12], [0.42, 0.12], [0.5, 1]],
      amount: [[0, 0], [0.1, 0.97], [0.42, 0.94], [0.72, 0]],
      pull: [[0, 0], [0.12, 1.5], [0.16, -2.5], [0.6, 0]],
      shake: [[0, 0], [0.12, 0], [0.14, 0.01], [0.36, 0.002], [0.5, 0]],
    },
  },
  telekinesis: {
    dark: '#0c0a16', light: '#8579b0',
    cast: {
      world: [[0, 1], [0.06, 0.25], [0.32, 0.25], [0.5, 1]],
      amount: [[0, 0], [0.1, 0.92], [0.34, 0.9], [0.55, 0]],
      pull: [[0, 0], [0.3, 2], [0.5, 0]],
    },
  },
  storm: {
    dark: '#000c10', light: '#26787a',
    cast: {
      world: [[0, 1], [0.08, 0.7], [0.4, 0.75], [0.6, 1]],
      amount: [[0, 0], [0.12, 0.9], [0.5, 0.85], [0.85, 0]],
      lines: [[0, 0], [0.1, 0.6], [0.42, 0.6], [0.6, 0]],
      pull: [[0, 0], [0.35, -4], [0.85, 0]],
      shake: [[0, 0], [0.3, 0.004], [0.75, 0]],
    },
  },
  heal: {
    dark: '#000806', light: '#0d4d2e',
    cast: {
      world: [[0, 1], [0.1, 0.8], [0.45, 0.8], [0.7, 1]],
      amount: [[0, 0], [0.12, 0.96], [0.5, 0.93], [0.88, 0]],
      pull: [[0, 0], [0.4, 1.5], [0.85, 0]],
    },
  },
  slash: { // has its own moment, see slash.js; this is only for the last blow
    dark: '#010003', light: '#45219a',
    cast: {
      world: [[0, 1], [0.05, 0.05], [0.4, 0.05], [0.6, 1]],
      amount: [[0, 0], [0.12, 1], [0.42, 1], [0.8, 0]],
    },
    isOwn: true,
  },
  ice: {
    dark: '#04142a', light: '#7fb6d2',
    cast: {
      amount: [[0, 0], [0.08, 0.35], [0.4, 0]],
      pull: [[0, 0], [0.1, 1.5], [0.3, 0]],
    },
    hit: {
      world: [[0, 1], [0.05, 0.02], [0.4, 0.02], [0.6, 1]],
      magic: [[0, 1], [0.09, 1], [0.12, 0.02], [0.4, 0.02], [0.52, 1]],
      amount: [[0, 0], [0.08, 0.95], [0.4, 0.92], [0.66, 0]],
      frost: [[0, 0], [0.32, 1], [0.42, 1], [0.66, 0]],
      pull: [[0, 0], [0.4, 1.5], [0.6, 0]],
    },
  },
  hole: {
    dark: '#000000', light: '#8c2418',
    cast: {
      world: [[0, 1], [0.08, 0.2], [0.4, 0.2], [0.65, 1]],
      amount: [[0, 0], [0.12, 0.95], [0.5, 0.9], [0.9, 0]],
      bend: [[0, 0], [0.3, 1], [0.55, 0.8], [0.9, 0]],
      lines: [[0, 0], [0.1, 0.35], [0.4, 0.35], [0.6, 0]],
      pull: [[0, 0], [0.4, 4], [0.85, 0]],
      shake: [[0, 0], [0.3, 0], [0.36, 0.006], [0.7, 0]],
    },
  },
  ball: { // The purple comes from the ball itself, see purple-ball.js.
    dark: '#020006', light: '#5a1fa8',
    cast: {
      world: [[0, 1], [0.1, 0.3], [0.5, 0.3], [0.75, 1]],
      pull: [[0, 0], [0.5, 2.5], [0.8, 0]],
    },
    isOwn: true,
  },
  // The world goes dark and nearly stands still while the dragon rears out of the wand.
  flame: {
    dark: '#05000a', light: '#6a1fb0',
    cast: {
      world: [[0, 1], [0.07, 0.08], [0.4, 0.08], [0.7, 1]],
      magic: [[0, 1], [0.12, 1], [0.2, 0.45], [0.55, 0.45], [0.75, 1]],
      amount: [[0, 0], [0.12, 0.96], [0.6, 0.92], [1.05, 0]],
      ink: [[0, 0], [0.1, 0.55], [0.4, 0.55], [0.6, 0]],
      lines: [[0, 0], [0.1, 0.85], [0.5, 0.8], [0.7, 0]],
      pull: [[0, 0], [0.18, -3], [0.55, 3.5], [1.02, 0]],
      shake: [[0, 0], [0.15, 0], [0.2, 0.011], [0.55, 0.003], [0.8, 0]],
    },
  },
};

// In between: only a breath of it
const SHORT = {
  world: [[0, 1], [0.05, 0.45], [0.09, 0.45], [SHORT_TIME, 1]],
  amount: [[0, 0], [0.07, 0.4], [0.1, 0.4], [SHORT_TIME, 0]],
  pull: [[0, 0], [0.07, 1.2], [SHORT_TIME, 0]],
};
const OWN_FULL = [[0, 0], [0.12, 1], [0.42, 1], [0.8, 0]]; // the colour of slash and ball at a last blow

// The clouds of a full lightning hang so high above the place that they are still in her view.
export const cloudHeight = (eyes, at) => Math.max(9, Math.hypot(at.x - eyes.x, at.z - eyes.z) * 0.5);

const smooth = (t) => t * t * (3 - 2 * t);
function along(line, age) {
  const next = line.findIndex(([time]) => time > age);
  if (next === -1) return line.at(-1)[1];
  if (next === 0) return line[0][1];
  const [[from, a], [to, b]] = [line[next - 1], line[next]];
  return a + (b - a) * smooth((age - from) / (to - from));
}

// All numbers of a scene at an age, in seconds
export function sceneAt(lines, age) {
  return Object.fromEntries(Object.entries(REST).map(([key, rest]) => [key, lines[key] ? along(lines[key], age) : rest]));
}

// mayFlash() is asked before a colour comes, see effects.js. isOnWay(): something she has cast still flies.
// draw(spell, part, isFull, { from, at, pieces }) is called for each scene; from: the tip of her wand,
// at: where the spell goes, pieces: of what is healed.
export function createScenes({ mayFlash = () => true, isOnWay = () => false, draw = () => {} } = {}) {
  const lastCast = {}; // when each spell was cast
  let clock = 0;
  let isFull = {}; // whether what is still flying has a full scene
  let now = null; // { lines, age, hasColor }
  let shown = { ...REST };
  let before = { ...REST }; // what was shown when the newest scene began
  let hurry = 0; // 1: the world gets its time back at once
  const [dark, light] = [new THREE.Color(), new THREE.Color()];
  const [darkBefore, lightBefore, darkWanted, lightWanted] = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const place = new THREE.Vector3();

  function begin(spell, lines, point, colors = SCENES[spell]) {
    const { dark: d, light: l } = colors;
    before = { ...shown };
    darkBefore.copy(shown.amount > 0.02 ? dark : darkWanted.set(d));
    lightBefore.copy(shown.amount > 0.02 ? light : lightWanted.set(l));
    darkWanted.set(d);
    lightWanted.set(l);
    place.copy(point);
    now = { lines, age: 0, hasColor: !lines.amount || mayFlash() };
    hurry = 0;
  }

  return {
    get world() { return isOnWay() ? 1 : shown.world + (1 - shown.world) * hurry; },
    get magic() { return isOnWay() ? 1 : shown.magic + (1 - shown.magic) * hurry; },
    get pull() { return this.isCalm ? 0 : shown.pull; },
    get shake() { return this.isCalm ? 0 : shown.shake; },
    // For the picture, see glow.js. place: where in the world lines and light run to
    get look() {
      const { amount, ink, frost } = shown;
      return { amount, ink, frost, lines: this.isCalm ? 0 : shown.lines, bend: this.isCalm ? 0 : shown.bend, dark, light, place };
    },
    isCalm: false,

    // Returns how many seconds the spell itself has to wait.
    cast(spell, places) {
      const { from, at } = places;
      const scene = SCENES[spell];
      isFull[spell] = !(clock - lastCast[spell] < RESTS);
      lastCast[spell] = clock;
      if (isFull[spell]) begin(spell, scene.cast, scene.hit ? from : at);
      else if (!scene.hit && !scene.isOwn) begin(spell, SHORT, at);
      draw(spell, 'cast', isFull[spell], places);
      return isFull[spell] ? scene.wait ?? 0 : 0;
    },

    // What flew has arrived.
    hit(spell, at) {
      const { hit } = SCENES[spell];
      if (!hit) return;
      begin(spell, isFull[spell] ? hit : SHORT, at);
      draw(spell, 'hit', Boolean(isFull[spell]), { from: at, at });
      isFull[spell] = false; // the next one that arrives is a new one
    },

    // The full scene now, whatever was cast before: for the last blow at a boss
    full(spell, at) {
      const scene = SCENES[spell];
      begin(spell, scene.hit ?? (scene.isOwn ? { ...scene.cast, amount: OWN_FULL } : scene.cast), at);
      draw(spell, scene.hit ? 'hit' : 'cast', true, { from: at, at });
    },

    // A scene that is no spell's own, as the end of a boss: { dark, light, cast }, as in SCENES
    play(scene, at) { begin(null, scene.cast, at, scene); },

    // She throws what she held: it flies as fast as ever.
    letGo() { hurry = Math.max(hurry, 0.01); },

    // dt: real seconds
    update(dt) {
      clock += dt;
      if (hurry > 0) hurry = Math.min(1, hurry + dt / 0.04);
      if (!now) return;
      now.age += dt;
      const t = smooth(Math.min(1, now.age / TAKES_OVER));
      const wanted = sceneAt(now.lines, now.age);
      if (!now.hasColor) wanted.amount = wanted.ink = wanted.lines = wanted.frost = 0;
      for (const key of Object.keys(REST)) shown[key] = before[key] + (wanted[key] - before[key]) * t;
      shown.amount = Math.max(wanted.amount, before.amount * (1 - Math.min(1, now.age / FADES)));
      dark.lerpColors(darkBefore, darkWanted, t);
      light.lerpColors(lightBefore, lightWanted, t);
      if (now.age > Math.max(before.amount > 0 ? FADES : TAKES_OVER, ...Object.values(now.lines).map((line) => line.at(-1)[0]))) now = null;
    },
  };
}
