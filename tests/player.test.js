import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHouse, createTower } from '../src/buildings.js';
import { forestSites } from '../src/forest.js';
import { createSleepers } from '../src/sleepers.js';
import { canalSites } from '../src/canal.js';
import { chance, groundHeight, HOUSES, PONDS, riverAt, TOWERS, WALK_RADIUS } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';

const listeners = {};
globalThis.addEventListener = (name, listener) => { (listeners[name] ??= []).push(listener); };
const { createPlayer } = await import('../src/player.js');

const DT = 1 / 60;
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };
const buildings = () => [...TOWERS.map(({ x, z }) => createTower(x, z, '#d1493f')), ...HOUSES.map(({ x, z }) => createHouse(x, z, '#d9743a'))];

function createGame(structures = []) {
  for (const name of Object.keys(listeners)) listeners[name].length = 0;
  const physics = createPhysics(structures);
  const player = createPlayer(new THREE.PerspectiveCamera(), physics);
  let time = 0;
  const press = (...codes) => { listeners.blur.forEach((f) => f()); codes.forEach((code) => listeners.keydown.forEach((f) => f({ code }))); };
  const play = (seconds, check = () => {}, dt = DT) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      time += dt;
      player.update(dt, NO_HAND, time);
      physics.update(dt);
      check(time);
    }
  };
  // Turns her to a direction, in radians
  const lookTo = (yaw, pitch) => player.look((player.yaw - yaw) / 0.0022, (player.pitch - pitch) / 0.0022);
  return { physics, player, press, play, lookTo };
}
const heightOf = ({ feet }) => feet.y - groundHeight(feet.x, feet.z);

test('F lifts her, and W flies where she looks, also up', () => {
  const { player, press, play, lookTo } = createGame();
  player.changeFlight();
  play(2);
  assert.ok(Math.abs(heightOf(player) - 2) < 0.4, `${heightOf(player)} m up`);
  const from = player.feet.clone();
  lookTo(0, 0.8);
  press('KeyW');
  play(3);
  const way = player.feet.clone().sub(from);
  assert.ok(way.y > 15 && way.z < -15 && Math.abs(way.x) < 1, way.toArray().join());
  assert.ok(Math.abs(player.eyes.y - player.feet.y - 1.4) < 0.2, 'her eyes stay with her');
});

// How fast she is on open ground, after so many seconds
function paceAfter(game, seconds) {
  game.play(seconds);
  return Math.hypot(game.player.velocity.x, game.player.velocity.z);
}
const open = () => {
  const game = createGame();
  game.lookTo(3, 0); // softly downhill, with nothing in the way
  return game;
};

test('she has four paces: a slow walk, an easy run, a run, and after 1.5 seconds of it a fast run', () => {
  const near = (speed, wanted) => assert.ok(Math.abs(speed - wanted) < wanted * 0.05, `${speed} instead of ${wanted}`);
  const game = open();
  game.press('KeyW');
  near(paceAfter(game, 0.6), 6);
  game.player.changePace();
  near(paceAfter(game, 0.6), 1.6);
  game.player.changePace();
  near(paceAfter(game, 0.6), 6);
  game.player.changePace();
  game.press('KeyW', 'ShiftLeft');
  near(paceAfter(game, 0.7), 11);
  near(paceAfter(game, 0.6), 11);
  near(paceAfter(game, 1.6), 14);
  game.press('KeyW');
  near(paceAfter(game, 0.5), 6); // Shift has ended the slow walk
  game.press('KeyW', 'ShiftLeft');
  near(paceAfter(game, 1), 11); // the fast run begins anew
});

test('she changes pace softly, but answers at once', () => {
  const game = open();
  let before = 0;
  const speed = () => Math.hypot(game.player.velocity.x, game.player.velocity.z);
  const steady = () => { assert.ok(Math.abs(speed() - before) < 3, `from ${before} to ${speed()}`); before = speed(); };
  game.press('KeyW');
  game.play(DT, steady);
  assert.ok(speed() > 0.4, 'she moves in the first picture');
  game.play(0.25, steady);
  assert.ok(speed() > 5.2, `after a quarter of a second: ${speed()}`);
  game.press();
  game.play(0.25, steady);
  assert.ok(speed() < 0.6, `a quarter of a second after the key: ${speed()}`);
  game.play(0.3);
  assert.ok(speed() < 0.01);
});

test('without F, looking up and walking stays on the ground', () => {
  const { player, press, play, lookTo } = createGame();
  lookTo(0, 1.2);
  press('KeyW');
  play(2);
  assert.ok(heightOf(player) < 0.3);
});

// Is a place inside a standing piece of a building?
function isInside(structures, point) {
  const local = new THREE.Vector3();
  return structures.some(({ pieces }) => pieces.some((piece) => {
    if (piece.state !== 'solid' || piece.shape !== 'box' || piece.position.distanceTo(point) > 3) return false;
    local.copy(point).sub(piece.position).applyQuaternion(piece.rotation.clone().invert());
    return Math.abs(local.x) < piece.scale.x / 2 && Math.abs(local.y) < piece.scale.y / 2 && Math.abs(local.z) < piece.scale.z / 2;
  }));
}

test('100 fast flights at buildings and into the land never go through', () => {
  const structures = buildings();
  const { player, press, play, lookTo } = createGame(structures);
  const targets = [...TOWERS, ...HOUSES];
  const middle = new THREE.Vector3();
  for (let flight = 0; flight < 100; flight++) {
    while (player.flightMode !== (flight % 2 ? 'broom' : 'fly')) player.changeFlight();
    const { x, z } = targets[flight % 4];
    const angle = chance(flight, 1) * 6.28;
    const far = 18 + chance(flight, 2) * 10;
    player.feet.set(x + Math.sin(angle) * far, 0, z + Math.cos(angle) * far);
    player.feet.y = groundHeight(player.feet.x, player.feet.z) + 3 + chance(flight, 3) * 14;
    const aim = new THREE.Vector3(x + chance(flight, 4) * 4 - 2, groundHeight(x, z) + chance(flight, 5) * 9 - 1, z + chance(flight, 6) * 4 - 2).sub(player.feet);
    lookTo(Math.atan2(-aim.x, -aim.z), Math.atan2(aim.y, Math.hypot(aim.x, aim.z)));
    press('KeyW', 'ShiftLeft');
    play(1.6, () => {
      assert.ok(heightOf(player) > -0.2, `flight ${flight}: ${heightOf(player)} m under the ground`);
      middle.copy(player.feet).setY(player.feet.y + 0.9);
      assert.ok(!isInside(structures, middle), `flight ${flight}: inside a wall`);
    }, flight % 3 ? DT : 0.05);
  }
});

test('she cannot leave the land', () => {
  const { player, press, play, lookTo } = createGame();
  player.changeFlight();
  player.changeFlight();
  player.feet.set(WALK_RADIUS - 90, 40, 0);
  lookTo(-Math.PI / 2, 0.1);
  press('KeyW', 'ShiftLeft');
  play(8, () => assert.ok(Math.hypot(player.feet.x, player.feet.z) < WALK_RADIUS));
  assert.ok(player.feet.x > WALK_RADIUS - 6);
});

// How she lies: a few limbs, enough for the physics
const limbsAt = ({ x, y, z }) => [
  { from: new THREE.Vector3(x, y + 1, z), to: new THREE.Vector3(x, y + 1.3, z), radius: 0.12, mass: 0.5 },
  { from: new THREE.Vector3(x, y + 1.3, z), to: new THREE.Vector3(x, y + 1.7, z), radius: 0.12, mass: 0.5, parent: 0, joint: new THREE.Vector3(x, y + 1.3, z) },
];
const secondsUntil = (game, isDone, most) => {
  let done = null;
  game.play(most, (time) => { if (done === null && isDone()) done = time; });
  return done;
};

test('F brings her down within 6 seconds, softly, from any height', () => {
  for (const height of [3, 30, 140]) {
    const game = createGame();
    const { player, play } = game;
    while (player.flightMode !== 'land') player.changeFlight();
    player.feet.y += height;
    let speed = 0;
    const seconds = secondsUntil(game, () => {
      if (player.flightMode === 'walk') return true;
      speed = -player.velocity.y;
      return false;
    }, 6.5);
    assert.ok(seconds !== null && seconds < 6, `${seconds} s from ${height} m`);
    assert.ok(speed < 2.5, `touches down at ${speed} m/s`);
    play(0.5);
    assert.ok(Math.abs(heightOf(player)) < 0.3);
  }
});

test('she lands on a roof, and in a lake she wades', () => {
  const structures = buildings();
  const roof = createGame(structures);
  const [tower] = TOWERS;
  while (roof.player.flightMode !== 'land') roof.player.changeFlight();
  roof.player.feet.set(tower.x + 2.2, groundHeight(tower.x, tower.z) + 30, tower.z);
  roof.play(5);
  assert.equal(roof.player.flightMode, 'walk');
  assert.ok(heightOf(roof.player) > 3, `${heightOf(roof.player)} m`);

  const lake = createGame();
  while (lake.player.flightMode !== 'land') lake.player.changeFlight();
  lake.player.feet.set(PONDS[3].x, 30, PONDS[3].z);
  lake.play(5);
  assert.equal(lake.player.flightMode, 'walk');
  assert.ok(Math.abs(heightOf(lake.player)) < 0.3);
});

test('flying gently into the ground lands her, on the broom she skims on', () => {
  for (const [presses, mode] of [[1, 'walk'], [2, 'broom']]) {
    const { player, press, play, lookTo } = createGame();
    for (let i = 0; i < presses; i++) player.changeFlight();
    play(1.5);
    lookTo(0, -0.7);
    press('KeyW');
    play(1.5);
    press();
    play(0.5);
    assert.equal(player.flightMode, mode);
  }
});

test('knocked out of the air at 100 m, she stands within 4 s of touching the ground', () => {
  for (const [x, z, push = 6] of [[40, 60, 0], [-280, 90], [PONDS[4].x, PONDS[4].z], [TOWERS[1].x, TOWERS[1].z]]) {
    const game = createGame(buildings());
    const { player, physics } = game;
    player.changeFlight();
    player.changeFlight();
    player.feet.set(x, groundHeight(x, z) + 100, z);
    game.play(0.1);
    const body = physics.addLimpBody(limbsAt(player.feet), new THREE.Vector3(push, 6, 0));
    player.goLimp(body);
    assert.equal(player.flightMode, 'walk', 'the broom is gone');
    let touched = null;
    const stood = secondsUntil(game, () => {
      if (touched === null) {
        assert.ok(!player.isUp, 'she does not stand up in the air');
        if (body.speed < 6 && heightOf(player) < 14 && game.player.fall) touched = 0;
      } else touched += DT;
      return touched !== null && player.isUp;
    }, 14);
    assert.ok(stood !== null && touched < 4, `at ${x}, ${z}: ${touched} s after touching`);
    game.play(0.5);
    assert.ok(heightOf(player) > -0.25);
    assert.ok(physics.isFree(player.feet), 'she stands in a free place');
  }
});

test('at full speed through the thick forest she never goes through a trunk', () => {
  const structures = [];
  let physics = null;
  const forest = createSleepers(structures, forestSites(), { onSleep: (s) => physics.forget(s) });
  const game = createGame(structures);
  physics = game.physics;
  const { player, press, play, lookTo } = game;
  player.changeFlight();
  player.changeFlight();
  const middle = new THREE.Vector3();
  for (const z of [60, 85, 110]) {
    player.feet.set(-370, groundHeight(-370, z) + 1.5, z);
    lookTo(-Math.PI / 2, -0.02);
    press('KeyW', 'ShiftLeft');
    play(3, () => {
      forest.update(0.05, player.feet, player.velocity);
      middle.copy(player.feet).setY(player.feet.y + 0.9);
      for (const { pieces } of structures) {
        for (const { shape, state, position, scale } of pieces) {
          if (!['log', 'trunk'].includes(shape) || state !== 'solid' || Math.abs(position.y - middle.y) > scale.y / 2) continue;
          assert.ok(Math.hypot(position.x - middle.x, position.z - middle.z) > scale.x * 0.4, 'inside a trunk');
        }
      }
    }, 0.05);
    assert.ok(player.feet.x > -330, `stuck at ${player.feet.x}`);
  }
});

const turned = ({ yaw, facing }) => Math.abs(Math.atan2(Math.sin(yaw - facing), Math.cos(yaw - facing)));

test('while she stands or hovers, the player looks around her and she stays as she is', () => {
  for (const presses of [0, 1, 2]) {
    const { player, play } = createGame();
    for (let i = 0; i < presses; i++) player.changeFlight();
    play(3, () => player.face(DT, false));
    const before = player.facing;
    player.look(-1200, 0);
    play(1, () => player.face(DT, false));
    assert.equal(player.facing, before);
    assert.ok(turned(player) > 2);
  }
});

test('moving or casting turns her to the camera within 0.3 s, the short way round', () => {
  for (const start of ['walk', 'cast']) {
    for (const way of [2.9, -2.9, 9]) {
      const { player, press, play } = createGame();
      player.look(-way / 0.0022, 0);
      if (start === 'walk') press('KeyW');
      let most = 0;
      let last = player.facing;
      play(0.3, () => {
        player.face(DT, start === 'cast');
        most += Math.abs(player.facing - last);
        last = player.facing;
      });
      assert.ok(turned(player) < 0.1, `${turned(player)} left`);
      assert.ok(most < Math.PI + 0.1, 'not the long way');
    }
  }
});

// In the canal, away from the bridges
const inCanal = (player) => {
  player.feet.set(173.6, 0, -54.2);
  const { flow } = riverAt(player.feet.x, player.feet.z);
  player.feet.y = groundHeight(player.feet.x, player.feet.z) + 0.05;
  const start = player.feet.clone();
  const speed = Math.hypot(flow.x, flow.z);
  return { upstream: Math.atan2(flow.x, flow.z), gone: () => ((player.feet.x - start.x) * flow.x + (player.feet.z - start.z) * flow.z) / speed };
};

test('the stream pushes her softly, and she does not seem to walk', () => {
  const { player, play } = createGame();
  const { gone } = inCanal(player);
  play(3, (time) => { if (time > 0.5) assert.ok(Math.hypot(player.velocity.x, player.velocity.z) < 0.15); });
  assert.ok(gone() > 1 && gone() < 2.2, `${gone()} m in 3 s`);
});

test('she can always walk against the stream, even slowly', () => {
  for (const slowly of [false, true]) {
    const { player, play, press, lookTo } = createGame();
    const { gone, upstream } = inCanal(player);
    if (slowly) player.changePace();
    lookTo(upstream, 0); // she looks along -z at 0, against the flow
    press('KeyW');
    play(1.5);
    assert.ok(gone() < (slowly ? -0.8 : -4), `${gone()} m`);
  }
});

test('no stream pushes her in a lake, on land or on a bridge', () => {
  for (const [x, z] of [[PONDS[4].x, PONDS[4].z], [30, 30]]) {
    const { player, play } = createGame();
    player.feet.set(x, groundHeight(x, z), z);
    play(1);
    const { x: x0, z: z0 } = player.feet;
    play(2);
    assert.ok(Math.hypot(player.feet.x - x0, player.feet.z - z0) < 0.05);
  }
  const [bridge] = canalSites();
  const { player, play } = createGame([bridge.create()]);
  player.feet.set(bridge.x, bridge.y + 2.1, bridge.z);
  play(2);
  assert.ok(player.feet.y > bridge.y + 1);
  assert.ok(Math.hypot(player.feet.x - bridge.x, player.feet.z - bridge.z) < 0.1);
});

test('knocked over in the stream, she is carried along', () => {
  const { player, physics, play } = createGame();
  const { gone } = inCanal(player);
  const at = (y) => player.feet.clone().setY(player.feet.y + y);
  player.goLimp(physics.addLimpBody([
    { from: at(0.4), to: at(0.4).add({ x: 0.5, y: 0, z: 0 }), radius: 0.15, mass: 30 },
    { from: at(0.4), to: at(0.4).add({ x: -0.7, y: 0, z: 0 }), radius: 0.1, mass: 20, parent: 0, joint: at(0.4) },
  ], new THREE.Vector3(0, 0, 0)));
  play(1.2);
  assert.ok(gone() > 0.6, `${gone()} m`);
});

test('brought to a new place, she looks straight ahead the way she is told', () => {
  const { player, lookTo } = createGame();
  lookTo(2, 0.6);
  player.lookTo(0);
  assert.deepEqual([player.yaw, player.pitch, player.facing], [0, 0, 0]);
});
