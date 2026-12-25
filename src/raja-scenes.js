// The two scenes of the Raja: how the fight with him begins, and how it ends. Only the order of things in time;
// what is seen of each moment is given in by raja-boss.js, so that a hall can do more with it.
import { RAJA } from './words.js';

export const ENTRANCE = { long: 9, again: 2.2, torches: 3, head: 3.2, lines: [4, 5.8], rises: 7 }; // seconds
export const END = { line: 0.9, silence: 2.1, bursts: 3.3, fire: 3.9, knees: 6.2, laughs: 7.6, red: 8.6, long: 12.4 };
// Time stops and the world is purple. See SCENES in scenes.js.
export const PURPLE_STOP = {
  dark: '#07000f', light: '#6d2bb4',
  cast: {
    world: [[0, 1], [0.12, 0.02], [END.bursts, 0.02], [END.bursts + 0.5, 0.35], [END.fire + 1, 1]],
    magic: [[0, 1], [0.12, 0.05], [END.bursts, 0.05], [END.bursts + 0.3, 1]],
    amount: [[0, 0], [0.4, 0.9], [END.bursts, 0.9], [END.fire + 1.2, 0]],
    pull: [[0, 0], [END.silence, 3], [END.bursts, 3], [END.bursts + 0.2, -2], [END.fire + 1, 0]],
  },
};

const clamp = (t) => Math.min(1, Math.max(0, t));

// true once, when the age passes `time`
const passes = (from, to, time) => from < time && to >= time;

// say(text, seconds). isShort: after a lost fight. on: { torches(share), rise(), done() }
export function createEntrance({ say, isShort = false, on }) {
  let age = 0;
  let isDone = false;
  const long = isShort ? ENTRANCE.again : ENTRANCE.long;
  function finish() {
    if (isDone) return;
    isDone = true;
    on.torches(1);
    on.done();
  }
  return {
    get age() { return age; },
    get isDone() { return isDone; },
    // How he sits and rises: the clip and how far in it, from 0 to 1
    get pose() {
      if (isShort) return { clip: 'rise', share: clamp(age / long), isSeated: false };
      if (age < ENTRANCE.rises) return { clip: 'sit', share: 0, lean: 0.35 * (1 - clamp((age - ENTRANCE.head) / 1.2)), isSeated: true };
      return { clip: 'rise', share: clamp((age - ENTRANCE.rises) / (long - ENTRANCE.rises)), isSeated: true };
    },
    skip: finish,
    update(dt) {
      if (isDone) return;
      const before = age;
      age += dt;
      on.torches(clamp(age / (isShort ? long : ENTRANCE.torches)));
      if (isShort) {
        if (passes(before, age, 0.1)) say(RAJA.again, 2);
      } else {
        ENTRANCE.lines.forEach((time, i) => { if (passes(before, age, time)) say(RAJA.lines[i], 1.8); });
      }
      if (age >= long) finish();
    },
  };
}

// on: { stop(), line(share), bursts(), fire(share), knees(), laughs(), red(), done() }
export function createLastBlow({ say, on }) {
  let age = 0;
  let isDone = false;
  return {
    get age() { return age; },
    get isDone() { return isDone; },
    update(dt) {
      if (isDone) return;
      const before = age;
      if (age === 0) on.stop();
      age += dt;
      if (age < END.bursts) on.line(clamp((age - END.line) / (END.silence - END.line)));
      if (passes(before, age, END.bursts)) on.bursts();
      if (age > END.fire && age < END.knees) on.fire(clamp((age - END.fire) / (END.knees - END.fire)));
      if (passes(before, age, END.knees)) {
        on.knees();
        say(RAJA.falls, 2);
      }
      if (passes(before, age, END.laughs)) on.laughs();
      if (passes(before, age, END.red)) on.red();
      if (age >= END.long) {
        isDone = true;
        on.done();
      }
    },
  };
}
