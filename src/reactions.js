// Her answers to the world: which one comes when, and what ends it. Pure rules, no graphics.
// girl.js shows them: look is one of the looks in face.js, act is what her hands and feet do.
import * as THREE from 'three';
import { CASTS, HELD } from './casts.js';

export const AGAIN = 20; // seconds until the same one may come again, or longer
const BORED = 25; // seconds of standing until she yawns
const QUIET = 1.5; // seconds after a key until something small may begin
const EASE = 0.25; // seconds in which a movement comes and goes

const { smoothstep } = THREE.MathUtils;

// rank: a stronger one takes the place of a weaker one. steps: [from which share of the time, look, act].
// when: for those that begin by themselves while she stands. It answers where the thing is, or true.
export const REACTIONS = {
  thrown: { rank: 6, time: 2.4, steps: [[0, 'angry', 'dust'], [0.8, 'brave', null]] },
  stagger: { rank: 6, again: 1, time: 0.9, steps: [[0, 'shut', 'stagger'], [0.6, 'angry', 'stagger']] },
  afraid: { rank: 5, time: 2.6, steps: [[0, 'afraid', 'shrink'], [0.65, 'brave', 'fist']] },
  blast: { rank: 5, time: 2.6, steps: [[0, 'shut', 'hat'], [0.42, 'wow', 'hat']] },
  miss: { rank: 4, time: 2, steps: [[0, 'afraid', 'jump'], [0.45, 'tired', 'breathe']] },
  dance: { rank: 4, time: 4, steps: [[0, 'laugh', 'dance']] },
  refused: { rank: 3, time: 1.8, steps: [[0, 'puzzled', 'shake']] },
  kneel: { rank: 7, time: 4.8, again: 0, steps: [[0, 'tired', 'kneel'], [0.34, 'laugh', 'kneel']] },
  chosen: { rank: 3, time: 1.3, steps: [[0, 'glad', 'wand']] },
  star: { rank: 2, time: 3, steps: [[0, 'wow', 'point'], [0.35, 'glad', 'point']], when: ({ star }) => star },
  rainbow: { rank: 2, again: 90, time: 3.5, steps: [[0, 'wow', 'point'], [0.3, 'glad', 'point']], when: ({ rainbow }) => rainbow },
  friend: { rank: 1, again: 45, time: 2.8, steps: [[0, 'glad', 'wave']], when: ({ friend }) => friend },
  snow: { rank: 1, again: 40, time: 5, steps: [[0, 'calm', 'rub'], [0.5, 'wow', 'catch'], [0.75, 'glad', 'catch']], when: ({ snow = 0 }) => snow > 0.3 },
  rain: { rank: 1, again: 60, time: 2.4, steps: [[0, 'puzzled', 'pull']], when: ({ rain = 0 }) => rain > 0.15 },
  tired: { rank: 0, again: 40, time: 6, steps: [[0, 'yawn', 'yawn'], [0.4, 'tired', 'sway'], [0.72, 'glad', 'greet']], when: (_, stoodFor) => stoodFor > BORED },
};
// The pose of a spell belongs to what the player does: it comes at once, stays while she walks, and no key ends it.
const SPELL_RANK = 5;
const SPELL_EASE = 0.12;
const ALL = { ...REACTIONS, ...Object.fromEntries(Object.entries(CASTS).map(([name, { time }]) => [name, { rank: SPELL_RANK, time, steps: [[0, 'brave', name]] }])) };
const BY_THEMSELVES = Object.keys(REACTIONS).filter((name) => REACTIONS[name].when);

export function createReactions() {
  // share: how much of the movement, along: how far it is, both from 0 to 1. to: where the thing is, or null
  const now = { name: null, look: 'calm', act: null, share: 0, along: 0, to: null };
  const begun = {}; // when each one last began
  let clock = 0;
  let age = 0;
  let stoodFor = 0;
  let next = null; // what waits until the pose of a spell is over: { name, to }

  const isSpell = () => now.name in CASTS;
  const mayCome = (name) => clock - (begun[name] ?? -Infinity) >= (REACTIONS[name].again ?? AGAIN);
  const isWeaker = (name) => !now.name || ALL[now.name].rank < ALL[name].rank;

  function end() {
    Object.assign(now, { name: null, look: 'calm', act: null, share: 0, along: 0, to: null });
  }

  function begin(name, to) {
    end();
    now.name = name;
    now.to = to;
    age = 0;
    begun[name] = clock;
  }

  return {
    now,

    // Something happened: 'blast', 'chosen' and so on. to: where, if that matters
    react(name, to = null) {
      if (!mayCome(name)) return;
      if (isWeaker(name)) begin(name, to);
      else if (isSpell() && !(next && ALL[next.name].rank > ALL[name].rank)) next = { name, to };
    },

    // She casts: this always comes, also the same spell again.
    cast(spell) {
      next = null;
      begin(spell, null);
    },

    // For every key and every spell. Call it before react, if the key is also the cause.
    stop() {
      if (!isSpell()) end();
      next = null;
      stoodFor = 0;
    },

    // state: { isStill, isBusy: her hand works, rain, snow, star, rainbow, friend: where they are, or null,
    // isHolding: a thing hangs at her wand, or the ball grows; isDown: she has fallen }
    update(dt, state = {}) {
      const { isStill = true, isBusy = false, isHolding = false, isDown = false } = state;
      const isFree = isStill && !isBusy;
      clock += dt;
      age += dt;
      stoodFor = isFree ? stoodFor + dt : 0;

      if (isSpell() && isHolding) age = Math.min(age, HELD * ALL[now.name].time);
      if (now.name && (age >= ALL[now.name].time || (isSpell() && isDown))) end();
      if (next && !isSpell()) {
        const { name, to } = next;
        next = null;
        if (isWeaker(name) && !isDown) begin(name, to);
      }
      if (!isFree && ALL[now.name]?.when) end();
      if (isFree && !now.name && stoodFor > QUIET) {
        const name = BY_THEMSELVES.find((one) => mayCome(one) && REACTIONS[one].when(state, stoodFor));
        if (name) begin(name, null);
      }
      if (!now.name) return now;

      const { time, steps, when } = ALL[now.name];
      const place = when?.(state, stoodFor);
      if (typeof place === 'object' && place) now.to = place;
      now.along = age / time;
      const [, look, act] = steps.findLast(([from]) => from <= now.along);
      now.look = look;
      now.act = isFree || isSpell() ? act : null; // while she walks or casts, only her face answers
      const ease = isSpell() ? SPELL_EASE : EASE;
      now.share = now.act ? smoothstep(age, 0, ease) * (1 - smoothstep(age, time - EASE, time)) : 0;
      return now;
    },
  };
}
