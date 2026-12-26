import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSound } from '../src/sound.js';
import { checkSound, SOUNDS } from '../src/sound-list.js';
import { createSpellSounds, END, FLIES, LASTS, NO_HIT } from '../src/spell-sounds.js';
import { createCaster, SPELLS } from '../src/gestures.js';
import { createSlasher } from '../src/slash.js';
import { createSpells } from '../src/spells.js';
import { SPELL_IDS } from '../src/region-list.js';
import { createTower } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { updateStructures } from '../src/debris.js';
import { createPhysics } from '../src/physics.js';
import { groundHeight, TOWERS } from '../src/ground.js';
import { fakeAudio } from './web-audio.js';

test('every spell has its sounds in the list, and her own are never dropped', () => {
  const needed = ['spell-no'];
  for (const id of SPELL_IDS) {
    needed.push(`spell-${id}-hum`, `spell-${id}-cast`);
    if (!NO_HIT.includes(id)) needed.push(`spell-${id}-hit`);
    if (FLIES.includes(id)) needed.push(`spell-${id}-fly`);
    if (LASTS.includes(id)) needed.push(`spell-${id}-loop`);
    if (END.includes(id)) needed.push(`spell-${id}-end`);
  }
  for (const name of needed) {
    const entry = SOUNDS[name];
    assert.ok(entry, `${name} is not in the list`);
    assert.deepEqual(checkSound(name, entry), []);
    assert.equal(entry.rank, 'always', name);
    assert.equal(Boolean(entry.loop), /-(hum|fly|loop)$/.test(name), `${name} loop`);
  }
  const extra = Object.keys(SOUNDS).filter((name) => name.startsWith('spell-') && !needed.includes(name));
  assert.deepEqual(extra, [], 'a sound that nothing plays');
});

test('every recipe can be made and each sound that is no loop comes to an end', () => {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  for (const name of Object.keys(SOUNDS).filter((n) => n.startsWith('spell-'))) {
    const voice = SOUNDS[name].loop ? sound.loop(name) : sound.play(name);
    assert.ok(voice?.isOn, name);
    // a browser throws at a time without end
    assert.ok(audio.context.nodes.every((n) => n.stoppedAt == null || Number.isFinite(n.stoppedAt)), name);
    voice.stop(0.1);
    audio.context.currentTime += 10;
    sound.update();
    assert.equal(audio.playing().length, 0, `${name} goes on`);
  }
});

// The real sound with a stand-in for Web Audio; what is asked for is written down
function ears() {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  const played = [];
  const loops = new Set();
  const spy = Object.create(sound, {
    now: { get: () => sound.now },
    play: { value: (name, options) => { played.push(name); return sound.play(name, options); } },
    loop: {
      value(name, options) {
        const voice = sound.loop(name, options);
        const one = { name, voice, options };
        loops.add(one);
        const stop = voice.stop.bind(voice);
        voice.stop = (fade) => { loops.delete(one); stop(fade); };
        const change = voice.set.bind(voice);
        voice.set = (values, ramp) => { Object.assign(one.options, values); change(values, ramp); };
        return voice;
      },
    },
  });
  const spellSounds = createSpellSounds({ sound: spy, page: audio.page });
  return {
    audio, sound, spellSounds, played,
    loops: () => [...loops].map((one) => one.name),
    loop: (name) => [...loops].find((one) => one.name === name),
    later(seconds) { audio.context.currentTime += seconds; sound.update(); },
  };
}

const nothing = () => {};
const effects = new Proxy({ mark: () => [], fireball: () => ({ fly: nothing, end: nothing }), icicle: () => ({ fly: nothing, end: nothing }) },
  { get: (made, name) => made[name] ?? nothing });
const meadow = { breakOff: nothing, erase: nothing };

function setup() {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, groundHeight(0, 8) + 1.75, 8);
  const tower = createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
  const tree = createTree(8, 0);
  const structures = [tower, tree];
  const sleepers = { asleepNear: () => [], wake: nothing, wakeNear: nothing, wakeWhere: nothing };
  const world = { structures, sleepers, meadow, fieldFire: { count: 0, putOut: nothing }, burnPlants: nothing, regrowPlants: nothing, meltSnow: nothing, setStorm: nothing, addRings: nothing, cutPlants: nothing };
  const hear = ears();
  const spells = createSpells({ camera, aimStart: (p) => p.copy(camera.position), world, effects, hand: { palm: camera, fingertip: camera }, onSound: hear.spellSounds.told });
  const physics = createPhysics(structures);
  const caster = createCaster({ cast: (spell) => spells.cast(spell), release: (thrown) => spells.release(thrown) });
  const slasher = createSlasher(nothing);
  let time = 0;
  const aimAt = (structure, height) => {
    camera.lookAt(structure.center.clone().setY(structure.center.y + height));
    camera.updateMatrixWorld();
  };
  return {
    ...hear, camera, tower, tree, spells, caster, slasher, aimAt,
    run(seconds, { button = false, isPaused = false, each = nothing } = {}) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        time += 1 / 60;
        spells.update(1 / 60, time);
        updateStructures(structures, 1 / 60);
        physics.update(1 / 60);
        hear.spellSounds.update({ caster, slasher, spells, button, isPaused, now: time, at: camera.position });
        hear.later(1 / 60);
        each();
      }
    },
  };
}

for (const id of SPELL_IDS) {
  test(`${id}: its cast is heard and no loop is left when it is over`, () => {
    const game = setup();
    game.aimAt(game.tree, 3);
    const seen = new Set();
    const watch = () => game.loops().forEach((name) => seen.add(name));
    if (id === 'slash') game.spells.slash(new THREE.Vector3(-1, 2, 0), new THREE.Vector3(1, 2, 0));
    else game.spells.cast(id);
    game.run(2, { each: watch });
    if (id === 'telekinesis') game.spells.release(true);
    game.run(40, { each: watch });
    assert.ok(game.played.includes(`spell-${id}-cast`), game.played.join());
    if (FLIES.includes(id)) assert.ok(seen.has(`spell-${id}-fly`), `no flight: ${[...seen]}`);
    if (LASTS.includes(id)) assert.ok(seen.has(`spell-${id}-loop`), `no loop: ${[...seen]}`);
    if (END.includes(id)) assert.ok(game.played.includes(`spell-${id}-end`), 'no end');
    assert.deepEqual(game.loops(), []);
    assert.equal(game.sound.count, 0);
  });
}

test('the hit is heard where a spell arrives', () => {
  for (const id of ['fireball', 'lightning', 'ice', 'heal', 'flame', 'ball']) {
    const game = setup();
    game.aimAt(game.tree, id === 'flame' ? 1 : 3);
    game.spells.cast(id);
    game.run(8);
    assert.ok(game.played.includes(`spell-${id}-hit`), `${id}: ${game.played}`);
  }
  const game = setup();
  game.aimAt(game.tree, 3);
  game.spells.cast('telekinesis');
  game.run(1);
  game.spells.release(true);
  assert.ok(game.played.includes('spell-telekinesis-hit'), 'the throw');
});

test('a slash that cuts something is heard to cut', () => {
  const game = setup();
  const { camera, tree } = game;
  game.aimAt(tree, 2);
  const at = (x) => tree.center.clone().setY(tree.center.y + 2).add(new THREE.Vector3(x, 0, x));
  camera.position.set(8, tree.center.y + 3, 10);
  game.spells.slash(at(-4), at(4));
  game.run(1.5);
  assert.ok(game.played.includes('spell-slash-hit'), game.played.join());
});

test('a flight loop moves with what flies', () => {
  const game = setup();
  game.camera.lookAt(game.camera.position.clone().add(new THREE.Vector3(0, 0.3, -1)));
  game.camera.updateMatrixWorld();
  game.spells.cast('fireball');
  game.run(0.2);
  const before = game.loop('spell-fireball-fly').options.at.z;
  game.run(0.2);
  assert.ok(game.loop('spell-fireball-fly').options.at.z < before - 3);
});

test('the pause, a hidden page and a change of region end every loop', () => {
  for (const end of ['pause', 'hide', 'stop']) {
    const game = setup();
    game.aimAt(game.tree, 3);
    game.spells.cast('storm');
    game.spells.cast('hole');
    game.run(1);
    assert.equal(game.loops().length, 2);
    if (end === 'pause') game.run(0.1, { isPaused: true });
    if (end === 'hide') game.audio.hide();
    if (end === 'stop') game.spellSounds.stop();
    assert.deepEqual(game.loops(), [], end);
    assert.ok(!game.played.some((name) => name.endsWith('-end')), `${end}: the spell did not end, so no ending`);
  }
});

test('the wand hums while a sign is drawn, grows with it, and stops with it', () => {
  const game = setup();
  const { caster, spellSounds, spells, slasher, camera } = game;
  const step = (now, gesture, button = false) => {
    caster.update(gesture, button, now);
    spellSounds.update({ caster, slasher, spells, button, now, at: camera.position });
  };
  step(1, 'Victory');
  step(1.02, 'Victory');
  const first = game.loop('spell-lightning-hum').options.loud;
  step(1.15, 'Victory');
  assert.ok(game.loop('spell-lightning-hum').options.loud > first);
  step(1.3, null);
  assert.deepEqual(game.loops(), []);
});

test('a key that is held hums for the next cast; a short press does not', () => {
  const game = setup();
  game.run(0.1, { button: true });
  assert.deepEqual(game.loops(), []);
  game.run(0.4, { button: true });
  assert.deepEqual(game.loops(), ['spell-fireball-hum']);
  game.run(0.1);
  assert.deepEqual(game.loops(), []);
});

test('the line of a slash hums while it is drawn', () => {
  const game = setup();
  game.slasher.update({ x: -0.2, y: 0 }, true, 1);
  game.slasher.update({ x: 0.5, y: 0 }, true, 1.1);
  game.caster.select('slash');
  game.spellSounds.update({ caster: game.caster, slasher: game.slasher, spells: game.spells, now: 1.1, at: game.camera.position });
  assert.deepEqual(game.loops(), ['spell-slash-hum']);
});

test('when she is hit the hum ends, until a new sign', () => {
  const game = setup();
  const { caster, slasher, spells, spellSounds, camera } = game;
  const step = (now, gesture) => {
    caster.update(gesture, false, now);
    spellSounds.update({ caster, slasher, spells, now, at: camera.position });
  };
  step(1, 'Victory');
  step(1.1, 'Victory');
  spellSounds.hurt();
  step(1.12, 'Victory');
  assert.deepEqual(game.loops(), []);
  step(1.2, null);
  step(3, 'Victory');
  step(3.1, 'Victory');
  assert.deepEqual(game.loops(), ['spell-lightning-hum']);
});

test('many hits at once are not many sounds', () => {
  const game = setup();
  for (let i = 0; i < 100; i++) game.spellSounds.told('hit', 'ball', { x: i, y: 0, z: 0 });
  assert.equal(game.played.length, 1);
  game.later(0.5);
  game.spellSounds.told('hit', 'ball', game.camera.position);
  assert.equal(game.played.length, 2);
});

test('a sign for a spell that is not ready, and a pull too short, have failed', () => {
  const log = [];
  const caster = createCaster({ cast: () => log.push('cast'), release: nothing, failed: () => log.push('failed') });
  const show = (gesture, from) => { for (let t = 0; t <= 0.5; t += 0.05) caster.update(gesture, false, from + t); };
  show('Victory', 1);
  caster.update(null, false, 1.55);
  caster.update(null, false, 1.8);
  caster.update('Victory', false, 1.85);
  caster.update('Victory', false, 2.1); // not yet cooled down
  assert.deepEqual(log, ['cast', 'failed']);
  assert.ok(SPELLS.lightning.cooldown > 1);

  const slasher = createSlasher(() => log.push('cut'), () => log.push('short'));
  slasher.update({ x: 0, y: 0 }, true, 1);
  slasher.update({ x: 0.1, y: 0 }, true, 1.1);
  slasher.update({ x: 0.1, y: 0 }, false, 1.3);
  assert.equal(log.at(-1), 'short');
  const game = setup();
  game.spellSounds.no();
  assert.deepEqual(game.played, ['spell-no']);
});
