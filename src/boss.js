// What every boss shares: only rules, nothing is drawn. boss-world.js brings them into the world. There is one
// `bosses` for the whole game; a region's build(kit) is handed it as kit.bosses:
//   kit.bosses.add(BOSS);                          // when the region is loaded; resolves when BOSS.load is done
//   kit.bosses.start(BOSS.id, { onWon })           // false while it loads or another fight is on: call it again
// Winning and losing are saved by it, and the quest step { beat: id } goes on by itself.
// A boss is one file of rules and data, `<id>-boss.js`, that exports BOSS, and one shape. checkBoss(BOSS) must return [].
//
// BOSS = {
//   id, name,                 // id: as in the save and in the quest step { beat: id }. name: on the golden bar
//   life,                     // about KINDS.giant.life (260) * 18 for a fight of 2 to 4 minutes
//   forms: [                  // 2 or more. `from` is the share of his life at which the form begins; the first is 1
//     { from: 1, order: ['slam', 'breath'], rests: 1.5 },
//     { from: 0.5, order: ['slam', ['meteors', 'statues']], rests: 1.3, inARow: 2,
//       // order: a list inside the list is two attacks at once. inARow: so many before he rests
//       // Each of these may be left out:
//       changes: 4.2,          // seconds of the change, in which nothing hurts him; the arena changes at its middle
//       words: 'Then see me without my walls.',
//       arena: { ... },        // replaces parts of BOSS.arena from this form on (hall, then court)
//       place: { x, y, z },    // where he is put at the middle of the change
//       her: { x, y, z, flying: false }, // where she is put then
//       answers: { storm: {...} } }, // replaces answers in this form
//   ],
//   attacks: { slam: {
//     announces: 1.3,          // seconds of warning, at least 0.8; 40 % longer with the camera
//     lasts: 0.5, life: 20,    // of the attack itself; what it takes from her, out of 100
//     warn(b, marks),          // REQUIRED: called in every picture while it is announced and lasts: show where it will hit
//     begin(b, her),           // when the announcement starts
//     during(b, dt, her),      // every picture while it lasts; b.share goes from 0 to 1. Strike with b.strike
//     end(b, her),             // may be left out, as all that follows
//     can(b, her),             // whether it may be chosen now; else the next of the order is taken
//     first: true,             // named in the order like the others, but it goes before them whenever can() is true (shake her off)
//     cooldown: 6,             // seconds until it may come again
//     open: 2,                 // seconds after it in which hits count more (BOSS.openHurts, 1.4)
//     times: 3,                // announced and done so many times, one after the other (three paw blows)
//   } },
//   answers: { // all ten spells: fireball, lightning, telekinesis, storm, heal, slash, ice, hole, ball, flame.
//     // does: words for it; life (0 when left out) is what it takes
//     fireball: { does: 'his cloak burns', life: 45,
//       each: true,            // life is taken in each second (storm, hole), not at once
//       stuns, freezes, calms, // seconds in which he stands
//       slows: 0.4,            // of his pace, as long as it lasts
//       drags: 2.2,            // metres towards where it works
//       burns: 3,              // seconds of flames on him
//       tears: 0.5 } },        // parts of him that break off (summed up, 1 is one part)
//   breaks: ['mask', 'crown'], // groups of the shape that spells tear off; lose(b, group) is told about each
//   counts(b, part, spell, point) { return 1; }, // how much a hit there counts: weak spot 2, armour 0.5.
//     // 0: it does nothing to him (a mirror, a false image); onHit is still told, so that the thing can break
//   onHit(b, spell, point, { taken, strength, part }), // what only this boss does when a spell reaches him
//   move(b, dt, her),          // how he goes about while he does not attack: b.walk, b.face, or nothing
//   always(b, dt, her),        // every picture, whatever he does (floating, wings)
//   shape(scene, files),       // { pieces, update(dt, b), breakOff(group, velocity), jointAt(name, out), dispose() }
//     // jointAt('middle', out): where one aims at him, unless there are bodies. b: what is described below
//     // and, each may be left out: parts: [{ group, piece, isWorn }], setForm(n), isVisible,
//     // bodies: [{ name, pieces, middle(out), reach }] when parts of him are aimed at on their own (wings, a lying hand)
//     // pieces: made with hitPiece(position, radius) of boss-world.js, moved by update; spells aim at them
//   load(),                    // may be left out: a promise of `files`
//   reach: 12,                 // metres from his middle at which a spell still finds him (more for giants)
//   high: 1.8, wide: 2,        // where a shot that she sends back flies to: so high over b.at, and so near it strikes
//   arena: { middle: { x, z, y }, radius,      // as in combat.meet; y: the ground when left out. Each may be left out:
//     stones: [], endsAt (radius + 12), endsAbove (30),
//     endsBelow, floorAt(x, z), box: { x0, x1, z0, z1 }, ceiling, pull, standAt: { x, y, z, flying }, sky: true,
//     noFly: true, catches: { below: 12, life: 10, to(feet) }, sweeps: true, tidy() },
//   entrance: { long: 9, again: 2.2, lines: ['..', '..'], at(age, { b, shape, effects, isShort }) },
//   ending: { kind: 'bursts' | 'kneels' | 'sinks' | 'falls' | 'own', words: 'His last words.',
//     long: 4,                 // seconds after the golden line; the shape reads b.ending = { kind, share }
//     at(age, ctx),            // in every picture after the line; 'own' needs it (or `during`, the same)
//     by: ['slash'],           // only these spells can fell him
//     lives: true },           // he is not disposed of: onWon gets the shape
//   resume: true,              // a lost fight begins at the form that she had reached
//   atOnce: true,              // after she has fallen, the fight begins again by itself
//   helper: { at: 0.25, come(b, her) }, // once, when he has this share of his life left
//   bring(),                  // only when fighting him once more from the book needs a way of its own (an island):
//                             // carry her there (a promise is waited for); else she is set before arena.middle
//   before: [trial, trial],    // up to 2 earlier fights in a row, each a BOSS (1 form is enough, no reward), saved by its own id
//   reward: { id, name, about },
// }
//
// b, what the functions of a boss get:
//   at, facing (ahead is (-sin, 0, -cos)), velocity, life, full, form (1..), state, attack, share, announce, age,
//   data {} (your own), broken (Set of groups), shots [], random(), arena, floorAt(x, z), isAlive
//   strike({ at, reach, life })          a blow: hits her if she is within reach; life: the attack's when left out
//   wave(at, { pace, far, reach, life }) a ring that runs over the floor; she leaps over it
//   shoot({ at, velocity, reach, life, lasts, gravity, back, color, size })
//     something that flies. She can burn, cut, freeze, lift and throw it back (back: life it then takes from him)
//     It is drawn as a ball of light; isHidden: your shape draws it from b.shots. land(shot, b): it has come down (a meteor)
//   add({ update(dt, hazard, b, her), warn(marks, b) })  anything that goes on after the attack; true from update ends it.
//     With at, r and hit(spell, hazard, b, point) her spells find it too (ice makes the sand firm, slash cuts a bandage)
//   slow(share)                          in this picture she goes only this share of her pace (0: held); ask each picture
//   minions()                            creatures of the fight that are awake
//   walk(dt, to, keep, speed), face(dt, to, pace), keepIn(place), flat(a, b)
//   openFor(seconds, times), stun(seconds), lose(group), summon(kinds), say(text, seconds), tell(what, more)
// marks, in warn: circle(at, r, share), ring(at, r), line(from, facing, long, half, share), cone(at, facing, r, angle, share),
//   path(a, b, share) (a line through the air), ball(at, r, share). share: how sure it looks, from 0 to 1.
//
// A small example:
//   export const BOSS = {
//     id: 'mole', name: 'The Mole King', life: 2000,
//     forms: [{ from: 1, order: ['slam'], rests: 1.5 }, { from: 0.5, order: ['slam', 'spit'], rests: 1 }],
//     attacks: {
//       slam: { announces: 1.2, lasts: 0.4, life: 20,
//         begin(b, her) { b.data.spot = her.feet.clone(); },
//         warn(b, marks) { marks.circle(b.data.spot, 3, b.announce); },
//         during(b) { if (b.share > 0.5 && !b.data.hit) { b.data.hit = true; b.wave(b.data.spot, { far: 12 }); } },
//         end(b) { b.data.hit = false; } },
//       spit: { announces: 1, lasts: 0.3, life: 10,
//         warn(b, marks) { marks.circle(b.at, 1.5, b.announce); },
//         begin() {},
//         end(b, her) { b.shoot({ at: b.at.clone().setY(b.at.y + 2), velocity: her.feet.clone().sub(b.at).setLength(14) }); } },
//     },
//     answers: Object.fromEntries(['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame']
//       .map((spell) => [spell, { does: 'it hurts him', life: 40 }])),
//     move(b, dt, her) { b.face(dt, her.feet, 2); b.walk(dt, her.feet, 6, 3); },
//     shape: (scene) => createMoleShape(scene),
//     arena: { middle: { x: 0, y: 0, z: 0 }, radius: 18, endsAt: 30, endsAbove: 20 },
//     entrance: { long: 6, again: 2, lines: ['Who digs here?'] },
//     ending: { kind: 'sinks', words: 'Back to my hill...' },
//     reward: { id: 'spade', name: 'The spade', about: 'A small gift.' },
//   };
import * as THREE from 'three';

export const SPELL_NAMES = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];
export const ENDINGS = ['bursts', 'kneels', 'sinks', 'falls', 'own'];
export const LEAST_WARNING = 0.8; // seconds
export const LEARNS_AT = 0.3; // share of his life that one spell takes, then it takes little more
export const LEARNED = 0.15;
export const SOFT = 0.85; // after three lost fights, and nobody says so
export const CHANGES = 4.2; // seconds
export const BURSTS_AT = 0.36; // of the change
const SHATTERS = 60; // more by the hit that breaks his ice
const OPEN_HURTS = 1.4;
const THING = 35; // life, by what she throws
const SHOT_BACK = 30;
const KEEPS_ITS_FEET = 5; // seconds after he has staggered
const RESTS = 1.5;
const SHOT = { reach: 0.8, life: 9, lasts: 4, back: 26 }; // back: metres a second when she sends it back
const HER_MIDDLE = 0.8;
const WAVE = { pace: 12, far: 19, reach: 0.85, life: 16 };
export const LAST = { line: 0.9, silence: 2.1, end: 3.3, long: 4 }; // seconds of the last blow

const { clamp } = THREE.MathUtils;
const turnTo = (from, to, most) => from + clamp(Math.atan2(Math.sin(to - from), Math.cos(to - from)), -most, most);
export const aheadOf = (facing, out = new THREE.Vector3()) => out.set(-Math.sin(facing), 0, -Math.cos(facing));
export const toVector = (place, out = new THREE.Vector3()) => out.set(place.x, place.y ?? 0, place.z);
const way = new THREE.Vector3();

// What is wrong with a boss, in words; an empty list when all is well. isBefore: one of BOSS.before
export function checkBoss(boss, isBefore = false) {
  const wrong = [];
  const need = (is, what) => { if (!is) wrong.push(`${boss?.id ?? 'boss'}: ${what}`); };
  const isText = (value) => typeof value === 'string' && value.length > 0;
  const isTime = (value) => Number.isFinite(value) && value > 0;
  need(isText(boss?.id), 'no id');
  if (!boss) return wrong;
  need(isText(boss.name), 'no name');
  need(isTime(boss.life), 'no life');

  const attacks = boss.attacks ?? {};
  const forms = Array.isArray(boss.forms) ? boss.forms : [];
  need(forms.length >= (isBefore ? 1 : 2), isBefore ? 'no form' : 'fewer than 2 forms');
  forms.forEach((form, i) => {
    need(i === 0 ? form.from === 1 : form.from > 0 && form.from < forms[i - 1].from, `form ${i + 1}: from must be 1, then less and less`);
    const names = (form.order ?? []).flat();
    need(names.length > 0, `form ${i + 1}: no order`);
    for (const name of names) need(Object.hasOwn(attacks, name), `form ${i + 1}: unknown attack ${name}`);
  });

  for (const [name, attack] of Object.entries(attacks)) {
    need(attack.announces >= LEAST_WARNING, `${name}: announced for less than ${LEAST_WARNING} s`);
    need(typeof attack.warn === 'function', `${name}: no warn(b, marks)`);
    need(isTime(attack.lasts), `${name}: no lasts`);
    need(Number.isFinite(attack.life) && attack.life >= 0 && attack.life <= 60, `${name}: life must be 0 to 60`);
  }

  for (const spell of SPELL_NAMES) {
    const answer = boss.answers?.[spell];
    need(answer && isText(answer.does) && (answer.life ?? 0) >= 0, `no answer to ${spell}`);
  }

  need(typeof boss.move === 'function', 'no move');
  need(typeof boss.shape === 'function', 'no shape');
  need(boss.arena?.middle && isTime(boss.arena.radius), 'arena needs middle, radius');
  need(isTime(boss.entrance?.long), 'no entrance');
  const moves = typeof (boss.ending?.at ?? boss.ending?.during) === 'function';
  need(ENDINGS.includes(boss.ending?.kind) ? boss.ending.kind !== 'own' || moves : moves, `ending must be one of ${ENDINGS.join(', ')}; 'own' needs at`);
  if (!isBefore) need(isText(boss.reward?.id) && isText(boss.reward.name) && isText(boss.reward.about), 'reward needs id, name, about');

  const before = boss.before ?? [];
  need(before.length <= 2, 'more than 3 fights in a row');
  for (const one of before) wrong.push(...checkBoss(one, true));
  return wrong;
}

// fight: see fight.js. arena: BOSS.arena as it is in the world, middle as a Vector3. floorAt: where the arena gives none.
// losses: fights that she has lost to him. form: the one that was reached, used when the boss has `resume`.
// tell(what, more) for pictures: the states, 'form' { form, arena }, 'loses' { group }, 'summon' { kinds }, 'say' { text, seconds }
export function createBoss(boss, { fight, arena, floorAt = null, random = Math.random, tell = () => {}, losses = 0, form = 1, minions = () => 0 }) {
  const soft = losses >= 3 ? SOFT : 1;
  const forms = boss.forms;
  const begunAt = boss.resume ? clamp(Math.floor(form) || 1, 1, forms.length) : 1;
  const arenaOf = (n) => forms.slice(0, n).reduce((now, one) => ({ ...now, ...one.arena }), { stones: [], ...arena });
  const dealt = {}; // life that each spell has taken
  const cooling = {}; // attack → time from which it may come again
  const feet = new THREE.Vector3(); // hers, as last seen
  let her = { feet, velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  let running = []; // the attacks of this moment: { name, attack }
  let lasts = Infinity;
  let waits = 1.5;
  let next = 0; // in the order
  let inARow = 0;
  let done = 0; // times of the running attack
  let steady = 0;
  let slowedFor = 0;
  let frost = 0;
  let openFor = 0;
  let openTimes = OPEN_HURTS;
  let tears = 0;
  let time = 0;
  let isSwitched = true;
  let hasHelped = false;

  const formNow = () => forms[b.form - 1];
  const floorOf = (x, z) => (b.arena.floorAt ?? floorAt)?.(x, z) ?? b.arena.middle.y;
  const answerTo = (spell) => formNow().answers?.[spell] ?? boss.answers[spell];

  const b = {
    def: boss,
    at: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    facing: 0,
    life: boss.life * forms[begunAt - 1].from,
    full: boss.life,
    form: begunAt,
    state: 'waiting', // waiting, roaming, announcing, attacking, open, resting, stunned, frozen, calm, changing, dead
    attack: null,
    age: 0,
    share: 0,
    announce: 0,
    arena: arenaOf(begunAt),
    broken: new Set(),
    shots: [],
    hazards: [],
    data: {},
    soft,
    minions,
    herPace: 1, // see slow()
    ending: null, // { kind, share }, set by boss-world.js
    random,
    floorAt: floorOf,
    get isAlive() { return b.life > 0; },
    get isSlowed() { return slowedFor > 0; },
    get isOpen() { return b.state === 'open' || openFor > 0; },
    // Attacks that are on now
    get running() { return running.map(({ name }) => name); },
    get isInDanger() { return b.state === 'announcing' && running.some(({ attack }) => attack.life >= 28); },

    begin() {
      if (b.state !== 'waiting') return;
      go('roaming', Infinity);
    },
    update,
    hit,
    struckBy,
    stop, // all his magic ends
    warn(marks) {
      if (b.state === 'announcing' || b.state === 'attacking') each((attack) => attack.warn(b, marks));
      for (const hazard of b.hazards) hazard.warn?.(marks, b);
    },

    strike(blow) {
      const life = (blow.life ?? boss.attacks[b.attack]?.life ?? 0) * soft;
      const result = fight.strike({ reach: 1, ...blow, life, from: b }, feet);
      if (result !== 'missed') tell(result, blow);
      return result;
    },
    slow(share) { b.herPace = Math.min(b.herPace, share); },
    add(hazard) {
      b.hazards.push(hazard);
      return hazard;
    },
    wave(at, options = {}) {
      const { pace, far, reach, life } = { ...WAVE, ...options };
      let r = options.r ?? 0;
      let isPast = false;
      const middle = toVector(at);
      return b.add({
        at: middle,
        get r() { return r; },
        update(dt) {
          r += pace * dt;
          if (!isPast) {
            way.subVectors(feet, middle).setY(0);
            const gap = Math.max(0.01, way.length());
            const x = middle.x + (way.x / gap) * r;
            const z = middle.z + (way.z / gap) * r;
            if (b.strike({ at: new THREE.Vector3(x, floorOf(x, z), z), reach, life }) !== 'missed') isPast = true;
          }
          return r >= far;
        },
        warn: (marks) => marks.ring(middle, r),
      });
    },

    shoot(options) {
      const shot = {
        ...SHOT, gravity: 0, hurts: SHOT_BACK, ...options,
        at: toVector(options.at),
        velocity: toVector(options.velocity ?? way.set(0, 0, 0)),
        age: 0, isSent: false, isHeld: false, isPassed: false,
      };
      if (typeof options.back === 'number') shot.hurts = options.back;
      shot.back = SHOT.back;
      b.shots.push(shot);
      tell('shot', shot);
      return shot;
    },
    endShot(shot) {
      const i = b.shots.indexOf(shot);
      if (i < 0) return;
      b.shots.splice(i, 1);
      tell('shot ends', shot);
    },
    takeShot(shot) { if (!shot.isSent) shot.isHeld = true; },
    sendBack(shot, velocity) {
      shot.velocity.copy(velocity).setLength(shot.back);
      Object.assign(shot, { isHeld: false, isSent: true, age: 0 });
    },

    flat: (a, c) => Math.hypot(a.x - c.x, a.z - c.z),
    keepIn(place = b.at) {
      const { middle, radius, stones, box } = b.arena;
      const out = Math.hypot(place.x - middle.x, place.z - middle.z);
      if (out > radius) {
        place.x = middle.x + ((place.x - middle.x) / out) * radius;
        place.z = middle.z + ((place.z - middle.z) / out) * radius;
      }
      if (box) {
        place.x = clamp(place.x, box.x0 + 1.6, box.x1 - 1.6);
        place.z = clamp(place.z, box.z0 + 1.6, box.z1 - 1.6);
      }
      for (const stone of stones) {
        const apart = Math.hypot(place.x - stone.x, place.z - stone.z);
        const room = stone.r + 0.9;
        if (apart >= room || apart < 0.01) continue;
        place.x = stone.x + ((place.x - stone.x) / apart) * room;
        place.z = stone.z + ((place.z - stone.z) / apart) * room;
      }
      return place;
    },
    // On the floor, to `keep` metres from a place
    walk(dt, to, keep = 0, speed = 3) {
      way.subVectors(to, b.at).setY(0);
      const share = clamp((way.length() - keep) / 2, -0.6, 1);
      way.setLength(speed * share * (b.isSlowed ? answerTo('storm').slows ?? 1 : 1));
      b.velocity.lerp(way, 1 - Math.exp(-dt * 4));
      b.at.addScaledVector(b.velocity, dt);
      b.keepIn();
      b.at.y = floorOf(b.at.x, b.at.z);
    },
    face(dt, to, pace = 3) { b.facing = turnTo(b.facing, Math.atan2(b.at.x - to.x, b.at.z - to.z), pace * dt); },
    openFor(seconds, times = boss.openHurts ?? OPEN_HURTS) {
      openFor = Math.max(openFor, seconds);
      openTimes = times;
    },
    stun(seconds) {
      if (!breaks()) return;
      stop();
      go('stunned', seconds);
    },
    lose(group) {
      if (b.broken.has(group)) return;
      b.broken.add(group);
      boss.lose?.(b, group);
      tell('loses', { group });
    },
    summon(kinds) { tell('summon', { kinds }); },
    say(text, seconds = 2.5) { tell('say', { text, seconds }); },
    tell,
  };
  b.at.copy(b.arena.middle);
  b.at.y = floorOf(b.at.x, b.at.z);

  // Calls something of each attack that is on, with b set for it
  function each(call) {
    const { share } = b;
    for (const one of running) {
      b.attack = one.name;
      if (b.state === 'attacking') b.share = Math.min(1, b.age / one.attack.lasts);
      call(one.attack, one);
    }
    b.share = share;
  }

  function go(state, seconds) {
    if (state === 'announcing') fight.takeTurn(b);
    else if (state !== 'attacking') fight.endTurn(b);
    Object.assign(b, { state, age: 0, share: 0, announce: 0 });
    lasts = seconds;
    tell(state);
  }

  function stop() {
    b.hazards = [];
    for (const shot of [...b.shots]) b.endShot(shot);
    running = [];
    done = 0;
    fight.endTurn(b);
  }

  // Whatever takes life ends here. A form cannot be skipped.
  function hurt(life, spell) {
    if (!b.isAlive || b.state === 'changing' || b.state === 'waiting') return 0;
    const isLast = b.form === forms.length;
    const only = boss.ending.by;
    const floor = !isLast ? b.full * forms[b.form].from : only && !only.includes(spell) ? 1 : 0;
    const taken = clamp(life * (b.isOpen ? (openFor > 0 ? openTimes : boss.openHurts ?? OPEN_HURTS) : 1), 0, Math.max(0, b.life - floor));
    b.life -= taken;
    if (b.life > floor + 1e-9) return taken;
    if (!isLast) {
      b.life = floor;
      stop();
      b.form += 1;
      next = inARow = 0;
      isSwitched = false;
      openFor = 0;
      go('changing', formNow().changes ?? CHANGES);
      if (formNow().words) b.say(formNow().words, 3);
    } else if (b.life <= 0) {
      b.life = 0;
      stop();
      go('dead', Infinity);
    }
    return taken;
  }

  // A spell reaches him. strength is 1 for a full hit; what lasts gives seconds. part: the name of the body that was hit.
  function hit(point, spell, strength = 1, part = null) {
    const answer = answerTo(spell);
    if (!b.isAlive || b.state === 'waiting' || b.state === 'changing') return { ...answer, tears: 0, taken: 0 };
    const counts = boss.counts?.(b, part, spell, point) ?? 1;
    if (counts === 0) {
      boss.onHit?.(b, spell, point, { taken: 0, strength, part });
      return { ...answer, tears: 0, taken: 0 };
    }
    const breaksIce = frost > 0 && !answer.freezes && !answer.each;
    const learned = (dealt[spell] ?? 0) >= b.full * LEARNS_AT ? LEARNED : 1;
    let life = (answer.life ?? 0) * strength * learned * counts;
    if (breaksIce) {
      frost = 0;
      life += boss.shatters ?? SHATTERS;
    }
    if (answer.freezes) frost = answer.freezes;
    if (answer.slows) slowedFor = 0.5;
    const form = b.form;
    const taken = hurt(life, spell);
    dealt[spell] = (dealt[spell] ?? 0) + taken;
    tears += (answer.tears ?? 0) * strength * (answer.each ? 1 : learned);
    const torn = Math.floor(tears);
    tears -= torn;
    if (b.isAlive && b.form === form) {
      if (answer.drags) drag(point, answer.drags * strength);
      if (strength > 0.3 && !answer.each) stagger(answer);
      boss.onHit?.(b, spell, point, { taken, strength, part });
    }
    return { ...answer, tears: torn, breaksIce, taken };
  }

  const breaks = () => ['roaming', 'announcing', 'resting', 'open'].includes(b.state);
  // He flinches, unless he has only just done so.
  function stagger({ stuns, freezes, calms }) {
    if (!breaks() || steady > 0) return;
    const seconds = freezes ?? calms ?? (stuns > 0.5 ? stuns : 0);
    if (!seconds) return;
    steady = seconds + KEEPS_ITS_FEET;
    stop();
    go(freezes ? 'frozen' : calms ? 'calm' : 'stunned', seconds);
  }
  function drag(point, much) {
    way.subVectors(point, b.at).setY(0).clampLength(0, much);
    b.keepIn(b.at.add(way));
  }

  // Something that is no spell: a thing she has thrown, or a shot that comes back
  function struckBy(point, life = THING, part = null) {
    if (!b.isAlive || b.state === 'waiting' || b.state === 'changing') return;
    tell('struck', { point });
    hurt(life * (boss.counts?.(b, part, 'thing', point) ?? 1), 'thing');
    if (b.isAlive) stagger({ stuns: 0.7 });
  }

  const orderNow = () => formNow().order;
  const isReady = (name) => time >= (cooling[name] ?? 0) && (!boss.attacks[name].can || Boolean(boss.attacks[name].can(b, her)));

  // The next attack: one that goes first, else the next of the order that can. null: none can.
  function choose() {
    const order = orderNow();
    const names = new Set(order.flat());
    const urgent = [...names].find((name) => boss.attacks[name].first && isReady(name));
    if (urgent) return [urgent];
    for (let i = 0; i < order.length; i++) {
      const entry = [order[next % order.length]].flat();
      next += 1;
      const ready = entry.filter((name) => !boss.attacks[name].first && isReady(name));
      if (ready.length > 0) return ready;
    }
    return null;
  }

  function announce(names) {
    running = names.map((name) => ({ name, attack: boss.attacks[name] }));
    b.attack = names[0];
    go('announcing', fight.announceTime(Math.max(...running.map(({ attack }) => attack.announces))));
    each((attack) => attack.begin?.(b, her));
  }

  function finish() {
    const names = running.map(({ name }) => name);
    each((attack, one) => {
      attack.end?.(b, her);
      if (attack.cooldown) cooling[one.name] = time + attack.cooldown;
    });
    if (b.state !== 'attacking') return; // end() has changed it
    done += 1;
    const times = Math.max(...running.map(({ attack }) => attack.times ?? 1));
    if (done < times) return announce(names);
    const open = Math.max(...running.map(({ attack }) => attack.open ?? 0));
    done = 0;
    running = [];
    inARow += 1;
    if (open) {
      inARow = 0;
      return go('open', open);
    }
    if (inARow < (formNow().inARow ?? 1)) {
      const more = choose();
      if (more) return announce(more);
    }
    go('resting', formNow().rests ?? RESTS);
  }

  function updateShots(dt) {
    for (const shot of [...b.shots]) {
      if (shot.isHeld) continue;
      shot.age += dt;
      if (shot.isSent) {
        way.copy(b.at).setY(b.at.y + (boss.high ?? 1.8)).sub(shot.at);
        if (way.lengthSq() < (boss.wide ?? 2) ** 2) {
          struckBy(shot.at, shot.hurts);
          b.endShot(shot);
          continue;
        }
        // It finds its way back when she throws it about his way.
        if (way.angleTo(shot.velocity) < 0.9) shot.velocity.lerp(way.setLength(shot.back), 1 - Math.exp(-dt * 8)).setLength(shot.back);
      } else shot.velocity.y -= shot.gravity * dt;
      shot.at.addScaledVector(shot.velocity, dt);
      const { box } = b.arena;
      const isOut = box && (shot.at.x < box.x0 || shot.at.x > box.x1 || shot.at.z < box.z0 || shot.at.z > box.z1);
      const isDown = shot.at.y < floorOf(shot.at.x, shot.at.z);
      if (!shot.isSent && !shot.isPassed) {
        // A fast one must not fly through her: the last step is looked at in small ones.
        const speed = shot.velocity.length();
        const steps = Math.max(1, Math.ceil((speed * dt) / shot.reach));
        let result = 'missed';
        for (let i = steps - 1; i >= 0 && result === 'missed'; i--) {
          const at = shot.at.clone().addScaledVector(shot.velocity, (-dt * i) / steps);
          at.y -= HER_MIDDLE;
          result = b.strike({ at, reach: shot.reach, life: shot.life });
        }
        if (result === 'hurt') {
          b.endShot(shot);
          continue;
        }
        if (result !== 'missed') shot.isPassed = true;
      }
      if (isDown) {
        shot.land?.(shot, b); // a meteor that bursts
        b.endShot(shot);
      } else if (shot.age > shot.lasts || isOut) b.endShot(shot);
    }
  }

  // dt: seconds of the world. now: { feet, velocity, looks }
  function update(dt, now) {
    her = now;
    b.herPace = 1;
    feet.copy(now.feet);
    if (b.state === 'waiting') return b.face(dt, feet, 2);
    time += dt;
    b.age += dt;
    b.share = Math.min(1, b.age / lasts);
    steady -= dt;
    slowedFor -= dt;
    openFor -= dt;
    frost = Math.max(0, frost - dt);
    const isOver = b.age >= lasts;
    updateShots(dt);
    b.hazards = b.hazards.filter((hazard) => !hazard.update?.(dt, hazard, b, her));
    boss.always?.(b, dt, her);
    if (boss.helper && !hasHelped && b.isAlive && b.life <= b.full * boss.helper.at) {
      hasHelped = true;
      boss.helper.come(b, her);
    }
    if (['roaming', 'announcing', 'resting', 'open'].includes(b.state)) boss.move(b, dt, her);
    switch (b.state) {
      case 'roaming': {
        waits -= dt;
        if (waits > 0 || !fight.isOn) break;
        inARow = 0;
        const names = choose();
        if (names) announce(names);
        else waits = 0.3;
        break;
      }
      case 'announcing':
        b.announce = b.share;
        if (!isOver) break;
        go('attacking', Math.max(...running.map(({ attack }) => attack.lasts)));
        break;
      case 'attacking':
        each((attack, one) => { if (b.age - dt < one.attack.lasts) attack.during?.(b, dt, her); });
        if (isOver && b.state === 'attacking') finish();
        break;
      case 'changing':
        b.velocity.set(0, 0, 0);
        if (!isSwitched && b.share >= BURSTS_AT) switchForm();
        if (isOver) {
          waits = 0.6;
          go('roaming', Infinity);
        }
        break;
      case 'dead': break;
      default:
        b.velocity.set(0, 0, 0);
        if (isOver) {
          waits = 0;
          go('roaming', Infinity);
        }
    }
  }

  function switchForm() {
    isSwitched = true;
    const form = formNow();
    b.arena = arenaOf(b.form);
    if (form.place) toVector(form.place, b.at);
    else if (form.arena?.middle) b.at.copy(b.arena.middle);
    tell('form', { form: b.form, arena: b.arena, her: form.her ?? null });
  }

  return b;
}

// How a fight begins. entrance: BOSS.entrance. isShort: after a lost fight. say(text, seconds). at(age), done()
export function createEntrance(entrance, { isShort = false, say = () => {}, at = () => {}, done = () => {} }) {
  let age = 0;
  let isDone = false;
  const long = isShort ? entrance.again ?? 2 : entrance.long;
  const lines = entrance.lines ?? [];
  function finish() {
    if (isDone) return;
    isDone = true;
    done();
  }
  return {
    long,
    get age() { return age; },
    get isDone() { return isDone; },
    skip: finish,
    update(dt) {
      if (isDone) return;
      const before = age;
      age += dt;
      at(age);
      if (!isShort) lines.forEach((line, i) => {
        const time = long * (0.35 + (0.5 * i) / lines.length);
        if (before < time && age >= time) say(line, (long * 0.5) / lines.length);
      });
      if (age >= long) finish();
    },
  };
}

// The last blow: time stops, a golden line, a second of silence, the end.
// on: { stop(), line(share), end(), ending(age, share), done() }
export function createLastBlow(ending, on) {
  let age = 0;
  let isDone = false;
  const long = LAST.end + (ending.long ?? LAST.long);
  return {
    long,
    get age() { return age; },
    get isDone() { return isDone; },
    update(dt) {
      if (isDone) return;
      const before = age;
      if (age === 0) on.stop();
      age += dt;
      if (age < LAST.end) on.line(clamp((age - LAST.line) / (LAST.silence - LAST.line), 0, 1));
      else {
        if (before < LAST.end) on.end();
        on.ending(age - LAST.end, clamp((age - LAST.end) / (long - LAST.end), 0, 1));
      }
      if (age >= long) {
        isDone = true;
        on.done();
      }
    },
  };
}
