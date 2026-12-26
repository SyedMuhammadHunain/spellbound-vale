import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSteps, groundKind, GROUND_PAINT, GROUNDS, MATTER_GROUND, stepRate } from '../src/steps.js';
import { checkSound, PARTS, SOUNDS } from '../src/sound-list.js';
import { createSound } from '../src/sound.js';
import { MATTERS } from '../src/surface.js';
import { REGIONS } from '../src/region-list.js';
import { CASTLE, FLOORS, groundHeight, PONDS, waterHeight } from '../src/ground.js';
import { PATHS, pathAt } from '../src/paths.js';
import { PYRAMID, roomOf } from '../src/pyramid-plan.js';
import { createGirl } from '../src/girl.js';
import { createPhysics } from '../src/physics.js';
import { createPiece } from '../src/debris.js';
import { loadGirl } from './load-girl.js';
import { fakeAudio } from './web-audio.js';

const at = (x, z, up = 0) => ({ x, y: groundHeight(x, z) + up, z });
const OTHERS = ['step-wet', 'leap', 'land', 'cloth', 'flight-start', 'flight-end', 'flight-wind', 'flight-whistle', 'wing-beat'];

test('every ground has its step, and there is no sound that nothing plays', () => {
  const needed = [...GROUNDS.map((kind) => `step-${kind}`), ...OTHERS];
  for (const name of needed) {
    assert.ok(SOUNDS[name], `${name} is not in the list`);
    assert.deepEqual(checkSound(name, SOUNDS[name]), []);
  }
  assert.deepEqual(Object.keys(PARTS.steps).sort(), needed.sort());
});

test('every matter and every colour of a region says what it sounds like', () => {
  for (const matter of MATTERS) {
    assert.ok(matter in MATTER_GROUND, `matter ${matter}`);
    if (MATTER_GROUND[matter] !== null) assert.ok(GROUNDS.includes(MATTER_GROUND[matter]), matter);
  }
  for (const region of REGIONS) {
    for (const { color } of region.ground ?? []) assert.ok(GROUNDS.includes(GROUND_PAINT[color]), `${region.id} ${color}`);
  }
});

test('the ground is known by where she is', () => {
  assert.equal(groundKind(at(...PATHS.farm[3])), 'path');
  const pond = PONDS[0];
  assert.equal(groundKind({ x: pond.x, y: waterHeight(pond) - 0.3, z: pond.z }), 'water');
  assert.equal(groundKind({ x: pond.x, y: waterHeight(pond) - 1.2, z: pond.z }), 'deep');
  assert.equal(groundKind({ x: pond.x, y: waterHeight(pond) + 0.5, z: pond.z }, { matter: 'wood' }), 'wood');
  assert.equal(groundKind(at(CASTLE.x + 8, CASTLE.z + 8)), 'stone');
  assert.equal(groundKind(at(-285, 85)), 'leaves');
  assert.equal(groundKind(at(-400, 270)), 'sand');
  assert.equal(groundKind(at(40, 60)), pathAt(40, 60) > 0.5 ? 'path' : 'grass');
  const hall = roomOf('king');
  assert.equal(groundKind(at(PYRAMID.x + hall.x0 + 3, PYRAMID.z + hall.z0 + 3)), 'stone');
  const passage = roomOf('sand');
  assert.equal(groundKind(at(PYRAMID.x + passage.x0 + 3, PYRAMID.z + passage.z0 + 3)), 'sand');
  const floor = { x: -95, z: -335, r: 20, y: 107 };
  FLOORS.add(floor);
  assert.equal(groundKind({ x: -95, y: 107, z: -335 }), 'stone'); // the temple in the air
  FLOORS.delete(floor);
  assert.equal(groundKind({ x: 0, y: 500, z: 0 }, { away: true }), 'stone');
  for (let x = -480; x <= 480; x += 37) {
    for (let z = -480; z <= 480; z += 41) assert.ok(GROUNDS.includes(groundKind(at(x, z))), `${x} ${z}`);
  }
});

test('snow covers it and rain makes mud of a path, but not under a roof nor in the desert', () => {
  const path = at(...PATHS.farm[3]);
  assert.equal(groundKind(path, { white: 0.8 }), 'snow');
  assert.equal(groundKind(path, { white: 0.8, sheltered: true }), 'path');
  assert.equal(groundKind(path, { wet: 1 }), 'mud');
  assert.equal(groundKind(path, { wet: 1, sheltered: true }), 'path');
  assert.equal(groundKind(at(-400, 270), { white: 1, wet: 1 }), 'sand');
  const pond = PONDS[0];
  assert.equal(groundKind({ x: pond.x, y: waterHeight(pond) - 0.3, z: pond.z }, { white: 1 }), 'water');
});

test('the steps in her own eyes go as fast as her legs in the picture', async () => {
  const gltf = await loadGirl();
  const hand = { wrist: { x: 0, y: 0, z: -1 }, joints: [], isRaised: false, isBare: true, wandShare: 0 };
  for (const speed of [1.6, 6, 11, 14]) {
    const girl = createGirl(gltf);
    const feet = new THREE.Vector3();
    const velocity = new THREE.Vector3(0, 0, -speed);
    let before = 0;
    let cycles = 0;
    for (let i = 0; i < 600; i++) {
      feet.z -= speed / 120;
      girl.update(1 / 120, { feet, yaw: 0, pitch: 0, velocity, hand, time: i / 120 });
      if (i >= 240) cycles += (girl.stride - before + 1) % 1;
      before = girl.stride;
    }
    assert.ok(Math.abs(cycles / 3 - stepRate(speed)) < 0.03 * stepRate(speed), `${speed}: ${cycles / 3} and ${stepRate(speed)}`);
  }
});

// A player on flat path ground who does what the test says
function setup({ place = PATHS.farm[3], girl = false } = {}) {
  const heard = [];
  const loops = new Map();
  const sound = {
    play: (name, options = {}) => heard.push({ name, ...options }),
    loop: (name) => {
      const voice = { name, loud: 0, isStopped: false, set: (change) => Object.assign(voice, change), stop: () => { voice.isStopped = true; loops.delete(name); } };
      loops.set(name, voice);
      return voice;
    },
  };
  const player = { feet: new THREE.Vector3(place[0], groundHeight(...place), place[1]), velocity: new THREE.Vector3(), flightMode: 'walk', isUp: true, leapShare: null };
  const world = { height: 0, matter: null, white: 0, wet: 0, away: false, talking: false, sheltered: false, wings: false, stride: 0 };
  const steps = createSteps({
    sound, player,
    girl: () => (girl ? { stride: world.stride } : null),
    under: () => ({ height: world.height, matter: world.matter }),
    look: () => world,
    isAway: () => world.away,
    isSheltered: () => world.sheltered,
    isTalking: () => world.talking,
    hasWings: () => world.wings,
  });
  let now = 0;
  const run = (seconds, { isPaused = false, each = () => {} } = {}) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      if (!isPaused) {
        now += 1 / 60;
        each();
      }
      steps.update(now, isPaused);
    }
  };
  run(0.1);
  heard.length = 0;
  const names = () => heard.map((one) => one.name);
  return { steps, player, world, heard, loops, names, run };
}
const walk = (player, speed = 6) => player.velocity.set(0, 0, speed);

test('walking is heard step by step, left and right not the same, and standing is silent', () => {
  const game = setup();
  game.run(2);
  assert.deepEqual(game.names(), []);
  walk(game.player, 1.6);
  game.run(3);
  const steps = game.heard.filter((one) => one.name === 'step-path');
  assert.ok(Math.abs(steps.length - 6 * stepRate(1.6)) <= 1, `${steps.length} steps`);
  for (let i = 1; i < steps.length; i++) assert.notEqual(steps[i].pitch, steps[i - 1].pitch);
});

test('with her body seen, the step comes when her foot is down', () => {
  const game = setup({ girl: true });
  walk(game.player);
  const seen = [];
  let count = 0;
  for (let i = 0; i < 100; i++) {
    game.world.stride = (i * 0.02) % 1;
    game.run(1 / 60);
    if (game.heard.length > count) seen.push(game.world.stride);
    count = game.heard.length;
  }
  assert.equal(seen.length, 4);
  for (const stride of seen) assert.ok([0.47, 0.93].some((down) => stride - down >= 0 && stride - down < 0.025), `${stride}`);
});

test('no step in the air, while she lies, or while she leaps', () => {
  for (const change of [(g) => { g.world.height = 3; }, (g) => { g.player.flightMode = 'fly'; }, (g) => { g.player.isUp = false; }, (g) => { g.player.leapShare = 0.5; }]) {
    const game = setup();
    change(game);
    walk(game.player);
    game.run(2);
    assert.deepEqual(game.names().filter((name) => name.startsWith('step-')), []);
  }
});

test('the step changes with the ground at once, and wet ground splashes', () => {
  const game = setup();
  walk(game.player, 1.6);
  game.run(1.5);
  game.world.matter = 'wood';
  game.run(1.5);
  assert.deepEqual([...new Set(game.names())], ['step-path', 'step-wood']);
  game.heard.length = 0;
  game.world.wet = 1;
  game.run(1.5);
  assert.ok(game.names().includes('step-wet') && game.names().includes('step-wood'));
});

test('a leap, and a landing that is louder the faster she falls', () => {
  const game = setup();
  game.player.leapShare = 0;
  game.run(0.1);
  assert.deepEqual(game.names(), ['leap', 'cloth']);
  game.heard.length = 0;
  game.player.leapShare = null;
  game.run(0.1);
  assert.ok(game.names().includes('land') && game.names().includes('step-path'));

  const landing = (speed) => {
    const fall = setup();
    fall.world.height = 4;
    fall.player.feet.y += 4;
    fall.run(0.2);
    fall.player.velocity.set(0, -speed, 0);
    let left = 4;
    fall.run(4 / speed + 0.1, {
      each: () => {
        const now = Math.max(0, left - speed / 60);
        fall.player.feet.y -= left - now;
        left = now;
        fall.world.height = left;
        if (left === 0) fall.player.velocity.set(0, 0, 0);
      },
    });
    const lands = fall.heard.filter((one) => one.name === 'land');
    assert.equal(lands.length, 1);
    return lands[0].loud;
  };
  assert.ok(landing(14) > landing(3) + 0.2);
});

test('the wind grows with speed, a dive whistles, wings beat only when she has them', () => {
  const game = setup();
  game.player.flightMode = 'broom';
  game.world.height = 30;
  game.run(0.2);
  assert.ok(game.names().includes('flight-start'));
  const wind = () => game.loops.get('flight-wind');
  const slow = wind().loud;
  game.player.velocity.set(0, 0, 20);
  game.run(0.2);
  const [middle, middlePitch] = [wind().loud, wind().pitch];
  game.player.velocity.set(0, 0, 40);
  game.run(0.2);
  assert.ok(slow < middle && middle < wind().loud && middlePitch < wind().pitch, `${slow} ${middle} ${wind().loud}`);
  assert.ok(!game.loops.has('flight-whistle'));
  game.player.velocity.set(0, -30, 25);
  game.run(0.2);
  assert.ok(game.loops.get('flight-whistle').loud > 0.3);
  assert.ok(!game.names().includes('wing-beat'));
  game.world.wings = true;
  game.player.velocity.set(0, 0, 10);
  game.run(2.1);
  assert.equal(game.names().filter((name) => name === 'wing-beat').length, 3);
  assert.ok(!game.loops.has('flight-whistle'));
  game.player.flightMode = 'walk';
  game.world.height = 0;
  game.player.velocity.set(0, 0, 0);
  game.run(0.2);
  assert.ok(game.names().includes('flight-end'));
  assert.equal(game.loops.size, 0);
});

test('the loops end in the pause, in a talk, and at another place', () => {
  const fly = () => {
    const game = setup();
    game.player.flightMode = 'broom';
    game.world.height = 30;
    game.player.velocity.set(0, -30, 25);
    game.run(0.2);
    assert.equal(game.loops.size, 2);
    return game;
  };
  let game = fly();
  game.run(0.1, { isPaused: true });
  assert.equal(game.loops.size, 0);
  game.run(0.1);
  assert.equal(game.loops.size, 2);

  game = fly();
  game.world.talking = true;
  game.run(0.1);
  assert.equal(game.loops.size, 0);

  for (const change of [(g) => { g.world.away = true; }, (g) => { g.player.feet.x += 100; }]) {
    game = fly();
    const old = [...game.loops.values()];
    game.heard.length = 0;
    change(game);
    game.run(1 / 60);
    assert.ok(old.every((voice) => voice.isStopped));
    assert.ok(!game.names().includes('land'), 'no landing from being put somewhere else');
  }
});

test('every sound of hers can be made, and only the wind and the whistle go on', () => {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  for (const name of Object.keys(PARTS.steps).filter((n) => !SOUNDS[n].files)) {
    assert.equal(Boolean(SOUNDS[name].loop), ['flight-wind', 'flight-whistle'].includes(name), name);
    const voice = SOUNDS[name].loop ? sound.loop(name) : sound.play(name);
    assert.ok(voice?.isOn, name);
    assert.ok(audio.context.nodes.every((n) => n.stoppedAt == null || Number.isFinite(n.stoppedAt)), name);
    voice.stop(0.1);
    audio.context.currentTime += 10;
    sound.update();
    assert.equal(audio.playing().length, 0, `${name} goes on`);
  }
});

test('physics says what she stands on, and how high she is over it', () => {
  const [x, z] = [40, 60];
  const y = groundHeight(x, z);
  const plank = createPiece({ position: new THREE.Vector3(x, y + 1, z), scale: new THREE.Vector3(3, 0.2, 3), color: '#a9744a', shape: 'box', matter: 'wood' });
  const physics = createPhysics([{ kind: 'site', center: new THREE.Vector3(x, y, z), pieces: [plank], isFixed: true, reach: 3, height: 2 }]);
  const on = physics.underFoot({ x, y: y + 1.1, z });
  assert.equal(on.matter, 'wood');
  assert.ok(on.height < 0.1, `${on.height}`);
  const beside = physics.underFoot({ x: x + 10, y: groundHeight(x + 10, z), z });
  assert.deepEqual([beside.matter, beside.height < 0.3], [null, true]);
  assert.ok(physics.underFoot({ x: x + 10, y: groundHeight(x + 10, z) + 5, z }).height > 4.5);
});
