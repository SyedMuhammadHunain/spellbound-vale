import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSpells } from '../src/spells.js';
import { createTower } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { createPiece, updateStructures } from '../src/debris.js';
import { createPhysics } from '../src/physics.js';
import { groundHeight, pondAt, PONDS, TOWERS, waterHeight } from '../src/ground.js';

const nothing = () => {};
const noForest = { asleepNear: () => [], wake: nothing, wakeNear: nothing, wakeWhere: nothing };
const effects = {
  burst: nothing, puff: nothing, flame: nothing, blaze: nothing, light: nothing, lightning: nothing, sparks: nothing, grip: nothing, heal: nothing, leaves: nothing, mark: () => [], healMarks: nothing, fireLight: nothing, explosion: nothing, fireball: () => ({ fly: nothing, end: nothing }), whirl: nothing,
};

// Real spells and real buildings; only the pictures are left out.
function setup({ isBehind = false } = {}) {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, groundHeight(0, 8) + 1.75, 8);
  const tower = createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f');
  const tree = createTree(8, 0);
  const structures = [tower, tree];
  const world = { structures, burnPlants: nothing, regrowPlants: nothing, meltSnow: nothing, setStorm: nothing, addRings: nothing, cutPlants: nothing, sleepers: noForest };
  const eyes = camera.position.clone();
  // As in view.js: aiming begins level with her.
  const aimStart = (point) => {
    const forward = camera.getWorldDirection(new THREE.Vector3());
    const distance = isBehind ? eyes.clone().sub(camera.position).dot(forward) : 0;
    return point.copy(camera.position).addScaledVector(forward, distance);
  };
  const spells = createSpells({ camera, aimStart, world, effects, hand: { palm: camera, fingertip: camera } });
  const physics = createPhysics(structures);
  let time = 0;
  return {
    camera,
    structures,
    eyes,
    tower,
    tree,
    spells,
    aimAt(structure, height) {
      camera.lookAt(structure.center.clone().setY(structure.center.y + height));
      camera.updateMatrixWorld();
    },
    run(seconds) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        spells.update(1 / 60, (time += 1 / 60));
        updateStructures(structures, 1 / 60);
        physics.update(1 / 60);
      }
    },
  };
}
const brokenPieces = (s) => s.pieces.filter((p) => p.state !== 'solid').length;

test('a thrown tree smashes the tower it is thrown at', () => {
  const { tower, tree, spells, aimAt, run } = setup();
  aimAt(tree, 3);
  spells.cast('telekinesis');
  run(1);
  assert.ok(tree.pieces.every((p) => p.state === 'held'));
  aimAt(tower, 4);
  run(1.5);
  spells.release(true);
  run(3);
  assert.ok(brokenPieces(tower) >= 10, `${brokenPieces(tower)} broken`);
});

function addFruit(structures, x, z) {
  const piece = createPiece({ shape: 'fruit', position: new THREE.Vector3(x, groundHeight(x, z) + 0.15, z), scale: new THREE.Vector3(0.3, 0.3, 0.3), color: '#e5342b', burns: true, dry: true });
  piece.state = 'resting';
  const fruit = { kind: 'fruit', center: piece.position, pieces: [piece] };
  structures.push(fruit);
  return fruit;
}

test('telekinesis lifts a single fruit from the ground and throws it', () => {
  const { structures, spells, aimAt, run } = setup();
  const fruit = addFruit(structures, 1, 2);
  const [piece] = fruit.pieces;
  aimAt(fruit, 0);
  spells.cast('telekinesis');
  run(1);
  assert.equal(piece.state, 'held');
  assert.ok(piece.position.y > groundHeight(1, 2) + 0.4);
  const from = piece.position.clone();
  spells.release(true);
  run(1);
  assert.ok(piece.position.distanceTo(from) > 8, `${piece.position.distanceTo(from)} m`);
});

test('Heal leaves fallen fruit where it lies', () => {
  const { structures, spells, aimAt, run } = setup();
  const fruit = addFruit(structures, 1, 2);
  aimAt(fruit, 0);
  spells.cast('heal');
  run(0.5);
  assert.notEqual(fruit.pieces[0].state, 'returning');
});

test('a dropped tree falls down without smashing anything', () => {
  const { tower, tree, spells, aimAt, run } = setup();
  aimAt(tree, 3);
  spells.cast('telekinesis');
  run(1);
  spells.release(false);
  run(3);
  assert.equal(brokenPieces(tower), 0);
  assert.ok(tree.pieces.every((p) => p.state !== 'held'));
});

for (const spell of ['fireball', 'lightning', 'storm']) {
  test(`${spell} breaks the tower and heal repairs it`, () => {
    const { tower, spells, aimAt, run } = setup();
    aimAt(tower, 3);
    spells.cast(spell);
    run(9);
    assert.ok(brokenPieces(tower) >= 10, `${brokenPieces(tower)} broken`);
    spells.cast('heal');
    run(6);
    assert.equal(brokenPieces(tower), 0);
  });
}

test('heal repairs the building whose rubble she looks at, even if it lies right in front of her', () => {
  const { camera, tower, spells, aimAt, run } = setup();
  aimAt(tower, 3);
  spells.cast('fireball');
  run(6);
  const stray = tower.pieces.find((p) => p.state === 'loose' || p.state === 'resting');
  stray.position.copy(camera.position).addScaledVector(camera.getWorldDirection(new THREE.Vector3()), 1.2);
  spells.cast('heal');
  run(6);
  assert.equal(brokenPieces(tower), 0);
});

test('a storm lifts rubble that was lying still, and lets it fall again', () => {
  const { tower, spells, aimAt, run } = setup();
  aimAt(tower, 3);
  spells.cast('fireball');
  run(8);
  const highest = () => Math.max(...tower.pieces.filter((p) => p.state !== 'solid').map((p) => p.position.y - groundHeight(p.position.x, p.position.z)));
  const lying = highest();
  aimAt(tower, 0.5);
  spells.cast('storm');
  run(3);
  assert.ok(highest() > lying + 3, `from ${lying} to ${highest()}`);
  run(12);
  assert.ok(highest() < 5, `still ${highest()} high`);
});

test('a lifted block pushes loose things out of its way', () => {
  const { tower, spells, aimAt, run } = setup();
  aimAt(tower, 3);
  spells.cast('fireball');
  run(8);
  aimAt(tower, 0.3);
  spells.cast('telekinesis');
  run(0.05);
  const held = tower.pieces.filter((p) => p.state === 'held');
  assert.ok(held.length > 0);
  const start = held[0].position.y;
  run(2);
  assert.ok(held.every((p) => p.state === 'held'));
  assert.notEqual(held[0].position.y, start);
  spells.release(false);
  run(4);
  assert.ok(held.every((p) => p.position.y - tower.center.y < 6), 'falls after letting go');
});

test('every spell but the fireball leaves the fingertip with sparks', () => {
  const camera = new THREE.PerspectiveCamera();
  const fingertip = new THREE.Object3D();
  fingertip.position.set(1, 2, 3);
  fingertip.updateMatrixWorld();
  const places = [];
  const spells = createSpells({
    camera,
    aimStart: (point) => point.copy(camera.position),
    world: { structures: [], burnPlants: nothing, regrowPlants: nothing, meltSnow: nothing, setStorm: nothing, addRings: nothing, sleepers: noForest },
    effects: { ...effects, burst: (place) => places.push(place.clone()), sparks: (place) => places.push(place.clone()) },
    hand: { palm: camera, fingertip },
  });
  for (const [spell, expected] of [['fireball', 0], ['lightning', 1], ['telekinesis', 1], ['storm', 1]]) {
    places.length = 0;
    spells.cast(spell);
    assert.equal(places.filter((p) => p.equals(fingertip.position)).length, expected, spell);
  }
});

// The ends of a line drawn across the view
const lineOn = (camera, height = 0) => [-0.5, 0.5].map((x) => new THREE.Vector3(x, height, 0.5).unproject(camera));

test('a slash cuts after 0.6 seconds, where the line was, even if the player turns away', () => {
  const { camera, tower, spells, aimAt, run } = setup();
  aimAt(tower, 4);
  const [from, to] = lineOn(camera);
  assert.ok(spells.slash(from, to) > 0.5, 'says how long it takes');
  aimAt(tower, 9);
  camera.position.x += 2;
  camera.updateMatrixWorld();
  run(0.5);
  assert.equal(brokenPieces(tower), 0);
  run(0.2);
  const standing = tower.pieces.filter((p) => p.state === 'solid').map((p) => p.home.position.y - tower.center.y);
  assert.ok(Math.abs(Math.max(...standing) - 4) < 0.8, `cut at ${Math.max(...standing)}`);
});

test('a slash over empty grass has no purple moment', () => {
  const { camera, tower, spells, aimAt } = setup();
  aimAt(tower, -9);
  camera.rotateY(1.2);
  camera.updateMatrixWorld();
  assert.equal(spells.slash(...lineOn(camera)), 0);
  assert.equal(spells.moment.purple, 0);
});

const setupBehind = () => setup({ isBehind: true });
// She looks at the tower, and the trunk stands between her back and the camera.
function standBefore(tree, tower, camera, eyes) {
  const ahead = tower.center.clone().sub(tree.center).setY(0).normalize();
  eyes.copy(tree.center).addScaledVector(ahead, 1.6).setY(tree.center.y + 1.5);
  camera.position.copy(eyes).addScaledVector(ahead, -3.5);
}

test('from behind her, a tree between the camera and her is not the target', () => {
  const { camera, tree, tower, spells, aimAt, run, eyes } = setupBehind();
  standBefore(tree, tower, camera, eyes);
  aimAt(tower, 4);
  spells.cast('telekinesis');
  run(0.1);
  assert.ok(tree.pieces.every((p) => p.state !== 'held'));
  assert.ok(tower.pieces.some((p) => p.state === 'held'));
});

test('from behind her, a slash does not cut what is between the camera and her', () => {
  const { camera, tree, tower, spells, aimAt, run, eyes } = setupBehind();
  standBefore(tree, tower, camera, eyes);
  aimAt(tower, 4);
  spells.slash(...lineOn(camera));
  run(0.7);
  assert.equal(brokenPieces(tree), 0);
  assert.ok(brokenPieces(tower) > 20);
});

test('a held tree floats equally far from her in both views', () => {
  const distances = [false, true].map((isBehind) => {
    const { camera, tree, spells, aimAt, run, eyes } = setup({ isBehind });
    if (isBehind) camera.position.add(new THREE.Vector3(0, 0, 3.6));
    aimAt(tree, 3);
    spells.cast('telekinesis');
    run(2);
    const middle = tree.pieces.reduce((sum, p) => sum.add(p.position), new THREE.Vector3()).divideScalar(tree.pieces.length);
    return middle.distanceTo(eyes);
  });
  assert.ok(Math.abs(distances[0] - distances[1]) < 1, distances.join(' and '));
});

test('flames stand on every burning piece, and only a big fire has tall ones', () => {
  const seen = { flame: 0, blaze: 0 };
  const watched = { ...effects, flame: () => seen.flame++, blaze: () => seen.blaze++ };
  const camera = new THREE.PerspectiveCamera();
  const tree = createTree(8, 0);
  const world = { structures: [tree], setStorm: nothing, meltSnow: nothing, sleepers: noForest };
  const spells = createSpells({ camera, aimStart: (point) => point.copy(camera.position), world, effects: watched, hand: { palm: camera, fingertip: camera } });
  const burn = (count) => {
    Object.assign(seen, { flame: 0, blaze: 0 });
    tree.pieces.forEach((piece, i) => { piece.burning = i < count ? 5 : 0; });
    for (let t = 0; t < 3; t += 1 / 60) spells.update(1 / 60, t);
  };
  assert.ok(tree.pieces.length >= 20);
  burn(3);
  assert.ok(seen.flame > 10, `${seen.flame} flames`);
  assert.equal(seen.blaze, 0);
  burn(20);
  assert.ok(seen.blaze > 3, `${seen.blaze} tall flames`);
});

test('small bolts jump from the hit point to at most 4 things nearby, and hurt nothing', () => {
  const strikes = [];
  const watched = { ...effects, lightning: (sky, point, things) => strikes.push({ point: point.clone(), things: things.map((t) => t.clone()) }) };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(-40, groundHeight(-40, 60) + 1.75, 60);
  const point = new THREE.Vector3(-40, groundHeight(-40, 53), 53);
  camera.lookAt(point);
  camera.updateMatrixWorld();
  const trees = [[6, -7], [-6, -8], [5, -12], [-5, -12], [1, -14], [0, -40]].map(([x, z]) => createTree(x - 40, z + 60));
  const world = { structures: trees, burnPlants: nothing, meltSnow: nothing, setStorm: nothing, sleepers: noForest };
  const spells = createSpells({ camera, aimStart: (p) => p.copy(camera.position), world, effects: watched, hand: { palm: camera, fingertip: camera } });
  spells.cast('lightning');
  const [{ things, point: hit }] = strikes;
  assert.ok(hit.distanceTo(point) < 1);
  assert.equal(things.length, 4);
  for (const thing of things) assert.ok(thing.distanceTo(hit) < 10);
  assert.equal(trees.flatMap((t) => t.pieces).filter((p) => p.burning > 0 && p.position.distanceTo(hit) > 3.2 + p.radius + 1).length, 0);
});

test('lightning marks the ground and burns the grass along the mark; heal takes the mark away', () => {
  const seen = { marks: [], burnt: [], healed: [] };
  const spot = new THREE.Vector3(1, 2, 3);
  const watched = { ...effects, mark: (point) => { seen.marks.push(point.clone()); return [spot]; }, healMarks: (point, radius) => seen.healed.push(radius) };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(-40, groundHeight(-40, 60) + 1.75, 60);
  camera.lookAt(-40, groundHeight(-40, 53), 53);
  camera.updateMatrixWorld();
  const world = { structures: [], burnPlants: (point) => seen.burnt.push(point), regrowPlants: nothing, meltSnow: nothing, setStorm: nothing, addRings: nothing, sleepers: noForest };
  const spells = createSpells({ camera, aimStart: (p) => p.copy(camera.position), world, effects: watched, hand: { palm: camera, fingertip: camera } });
  spells.cast('lightning');
  assert.equal(seen.marks.length, 1);
  assert.ok(seen.burnt.includes(spot));
  spells.cast('heal');
  assert.deepEqual(seen.healed, [9]);
  const [pond] = PONDS;
  camera.position.set(pond.x, 6, pond.z + 0.1);
  camera.lookAt(pond.x, 0, pond.z);
  camera.updateMatrixWorld();
  spells.cast('lightning');
  assert.equal(seen.marks.length, 1, 'no mark on water');
});

test('on water small bolts run over the surface and stay on it', () => {
  const runs = [];
  const watched = { ...effects, lightning: (sky, point, things, places) => runs.push({ point: point.clone(), places }) };
  const camera = new THREE.PerspectiveCamera();
  const world = { structures: [], burnPlants: nothing, meltSnow: nothing, setStorm: nothing, addRings: nothing, sleepers: noForest };
  const spells = createSpells({ camera, aimStart: (p) => p.copy(camera.position), world, effects: watched, hand: { palm: camera, fingertip: camera } });
  const lake = PONDS.reduce((a, b) => (b.r > a.r ? b : a));
  for (const pond of [PONDS[0], lake]) {
    camera.position.set(pond.x, waterHeight(pond) + 6, pond.z + 0.1);
    camera.lookAt(pond.x, waterHeight(pond), pond.z);
    camera.updateMatrixWorld();
    spells.cast('lightning');
    const { places } = runs.at(-1);
    assert.ok(places.length >= 5);
    for (const { x, y, z } of places) assert.ok(pondAt(x, z) === pond && Math.abs(y - waterHeight(pond)) < 0.3);
  }
  camera.position.set(-40, groundHeight(-40, 60) + 1.75, 60);
  camera.lookAt(-40, groundHeight(-40, 53), 53);
  camera.updateMatrixWorld();
  spells.cast('lightning');
  assert.equal(runs.at(-1).places.length, 0, 'none on land');
});

test('telekinesis and heal use no soft dots', () => {
  const { spells, camera, tower } = setup();
  let dots = 0;
  const seen = new Set();
  const { burst, grip, heal } = effects;
  Object.assign(effects, { burst: () => dots++, grip: () => seen.add('grip'), heal: () => seen.add('heal') });
  camera.lookAt(tower.center);
  camera.updateMatrixWorld();
  spells.cast('telekinesis');
  for (let i = 0; i < 60; i++) spells.update(1 / 60, i / 60);
  spells.release(false);
  spells.cast('heal');
  Object.assign(effects, { burst, grip, heal });
  assert.deepEqual([...seen], ['grip', 'heal']);
  assert.equal(dots, 0);
});

// Two blocks of one stone, one beside the other
function addStone(structures, size) {
  const [x, z] = [1, 2];
  const pieces = [0, 1.6].map((dx) => {
    const piece = createPiece({ shape: 'block', position: new THREE.Vector3(x + dx, groundHeight(x, z) + 0.75, z), scale: new THREE.Vector3(1.5, 1.5, 1.5), color: '#888888' });
    return piece;
  });
  const stone = { kind: 'stone', center: pieces[0].position.clone(), pieces, site: { size } };
  structures.push(stone);
  return stone;
}

test('telekinesis lifts a big stone whole only with a grip that is wide enough, see rewards.js', () => {
  for (const [grip, whole] of [[undefined, false], [3, false], [6, true]]) {
    const { structures, spells, aimAt, run } = setup();
    const stone = addStone(structures, 4);
    if (grip) spells.grip = grip;
    aimAt(stone, 0);
    spells.cast('telekinesis');
    run(0.5);
    assert.equal(stone.pieces.filter((p) => p.state === 'held').length, whole ? 2 : 1, `grip ${grip}`);
  }
});
