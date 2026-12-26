import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BANDAGE, BOSS } from '../src/mummy-king-boss.js';

const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];

// A small stand-in for what the kit gives the functions of a boss (see boss.js of the region kit)
function standIn(her) {
  const blows = [];
  const b = {
    at: new THREE.Vector3(-365, 0, 273), facing: 0, velocity: new THREE.Vector3(), data: {}, hazards: [], broken: new Set(),
    arena: BOSS.arena, state: 'announcing', announce: 0, share: 0, attack: null, time: 0, paces: [],
    floorAt: () => 0, random: () => 0.3, keepIn: (p) => p,
    strike(blow) {
      const hit = Math.hypot(her.feet.x - blow.at.x, her.feet.z - blow.at.z) <= (blow.reach ?? 1);
      if (hit) blows.push({ time: b.time, attack: b.attack });
      return hit ? 'hurt' : 'missed';
    },
    slow: (share) => b.paces.push(share),
    add: (hazard) => (b.hazards.push(hazard), hazard),
    openFor: (seconds) => { b.opened = seconds; }, tell() {},
    step(dt) {
      b.time += dt;
      b.hazards = b.hazards.filter((h) => !h.update?.(dt, h, b, her));
    },
  };
  return { b, blows };
}

// Announces, lasts and ends one attack while she stands still
function run(name, her, { dt = 1 / 30, after = 3, react = () => {} } = {}) {
  const attack = BOSS.attacks[name];
  const { b, blows } = standIn(her);
  const marks = [];
  const see = { circle: (at, r) => marks.push({ at: at.clone(), r }), line: () => marks.push({}), ring: () => marks.push({}) };
  b.attack = name;
  attack.begin(b, her);
  for (let t = 0; t < attack.announces; t += dt) {
    b.announce = t / attack.announces;
    attack.warn(b, see);
    b.step(dt);
  }
  const announced = b.time;
  b.state = 'attacking';
  for (let t = 0; t <= attack.lasts; t += dt) {
    b.share = Math.min(1, t / attack.lasts);
    attack.warn(b, see);
    attack.during(b, dt, her);
    react(b);
    b.step(dt);
  }
  attack.end?.(b, her);
  b.state = 'resting';
  for (let t = 0; t < after; t += dt) {
    react(b);
    b.step(dt);
  }
  return { b, blows, marks, announced };
}
const standing = (x = -365, z = 268) => ({ feet: new THREE.Vector3(x, 0, z) });

test('every attack shows itself before anything can hit, and hits one who does nothing', () => {
  for (const name of Object.keys(BOSS.attacks)) {
    const { blows, marks, announced } = run(name, standing());
    assert.ok(marks.length > 0, `${name} without warning`);
    assert.ok(blows.every((blow) => blow.time >= announced), `${name} hits while it is announced`);
    assert.ok(BOSS.attacks[name].announces >= 1, name);
    assert.ok(blows.length > 0 || name === 'bandage', `${name} never hits`);
  }
});

test('the bandage holds her and can be cut or burnt', () => {
  const caught = run('bandage', standing());
  assert.equal(caught.blows.length, 1);
  assert.ok(caught.blows[0].time - caught.announced >= BANDAGE.held);
  assert.ok(caught.b.paces.includes(0));
  for (const spell of ['slash', 'fireball']) {
    const freed = run('bandage', standing(), { react: (b) => b.hazards.find((h) => h.kind === 'held')?.hit(spell) });
    assert.equal(freed.blows.length, 0, spell);
  }
});

test('ice firms the sinking sand, wind scatters the scarabs, a spell stops a statue', () => {
  assert.equal(run('sink', standing(), { react: (b) => b.hazards.forEach((h) => h.kind === 'sink' && h.hit('ice')) }).b.paces.length <= 1, true);
  const wind = (kind, spell) => (b) => b.hazards.forEach((h) => h.kind === kind && h.hit(spell));
  assert.equal(run('scarabs', standing(), { react: wind('ball', 'storm') }).blows.length, 0);
  assert.equal(run('statues', standing(), { react: wind('staff', 'slash') }).blows.length, 0);
});

test('in the eclipse the light is safe, and two turned mirrors leave him open', () => {
  const her = standing();
  const { blows, b } = run('eclipse', her, {
    react(own) {
      if (own.data.lights && !own.data.hasDarkened) her.feet.copy(own.data.lights[0]);
      own.hazards.forEach((h) => h.kind === 'mirror' && h.hit('telekinesis'));
    },
  });
  assert.equal(blows.length, 0);
  assert.equal(b.opened, 4);
});

test('all ten spells do something to him, and both forms have their own attacks', () => {
  for (const spell of SPELLS) assert.ok(BOSS.answers[spell].does && BOSS.answers[spell].life > 0, spell);
  assert.equal(BOSS.forms.length, 2);
  assert.ok(!BOSS.forms[1].order.includes('statues') && BOSS.forms[0].order.every((a) => BOSS.attacks[a]));
});

test('the desert: dunes one can walk on, a level place under the pyramid, dry inside its rim', async () => {
  const { default: region, DESERT, PYRAMID_GROUND } = await import('../src/region-mummy-king.js');
  assert.ok(region.dunes.high <= 2.5 && region.dunes.high / region.dunes.wide <= 0.16);
  assert.ok(region.level.includes(PYRAMID_GROUND));
  assert.ok(region.dry.r > DESERT.bare && region.dry.r < DESERT.rim);
  assert.ok(region.grows[0].small === 0 && region.grows.every((g, i, all) => i === 0 || g.trees <= all[i - 1].trees));
});

test('the story: three lenses, two doors of light, the king, and people with something to say', async () => {
  const { default: region, LENSES, DESERT } = await import('../src/region-mummy-king.js');
  const { checkRegion } = await import('../src/region-list.js');
  assert.deepEqual(checkRegion(region), []);
  assert.equal(region.quest.steps[1].count, LENSES.length);
  assert.ok(LENSES.every((l) => Math.hypot(l.x - DESERT.x, l.z - DESERT.z) < DESERT.rim));
  assert.ok(region.quest.steps.some((s) => s.beat === region.id));
});

test('its words fit the strips of parchment', async () => {
  const { default: region } = await import('../src/region-mummy-king.js');
  const pages = [...region.quest.words.steps.flatMap((s) => [s.goal, ...(s.say ?? [])]), ...Object.values(region.people).flatMap((p) => Object.values(p.chats).flat())];
  for (const page of pages) assert.ok(page.length < 100, page);
});

test('the living sand asks the land only once for each metre', async () => {
  const { remembered } = await import('../src/desert-sand.js');
  let asked = 0;
  const floorAt = remembered((x, z) => (asked++, x + z * 2));
  assert.equal(floorAt(1.5, 2.25), 6);
  floorAt(1.2, 2.8);
  assert.equal(asked, 4);
});

test('the golden light has a place for every event of the quest and for the king', async () => {
  const { default: own } = await import('../src/region-mummy-king.js');
  for (const step of own.quest.steps) {
    const wanted = step.event ?? step.beat;
    if (wanted) assert.ok(own.quest.places[wanted], wanted);
  }
});
