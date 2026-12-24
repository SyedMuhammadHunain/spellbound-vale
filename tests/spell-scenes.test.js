import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTower } from '../src/buildings.js';
import { createTree } from '../src/trees.js';
import { groundHeight, TOWERS } from '../src/ground.js';
import { createView } from '../src/view.js';
import { createEffects } from '../src/effects.js';
import { createSceneView, soften } from '../src/scene-view.js';
import { createScenes, MOST_LATE } from '../src/scenes.js';
import { magicWorld } from './magic-world.js';

globalThis.innerHeight = 700;
const [{ x, z }] = TOWERS;
const isHurt = (thing) => thing.pieces.some((p) => p.state !== 'solid' || p.frozen > 0);

// How long it takes until the spell has done something to the thing
function arrives(spell, withScenes) {
  const tower = createTower(x, z, '#d1493f');
  const magic = magicWorld({ structures: [tower], withScenes });
  magic.aimAt(x, 4, z);
  magic.spells.cast(spell);
  let at = null;
  magic.run(4, (time) => { if (at === null && isHurt(tower)) at = time; });
  return at;
}

for (const spell of ['fireball', 'lightning', 'telekinesis', 'ice', 'hole', 'ball']) {
  test(`${spell} arrives at most 0.15 s later because of its full scene`, () => {
    const [plain, late] = [arrives(spell, false), arrives(spell, true)];
    assert.ok(plain !== null && late !== null);
    assert.ok(late - plain <= MOST_LATE + 1e-6, `${plain} and ${late}`);
  });
}

test('a storm and healing are done at most 0.15 s later', () => {
  const done = (withScenes) => {
    const tower = createTower(x, z, '#d1493f');
    const magic = magicWorld({ structures: [tower], withScenes });
    magic.aimAt(x, 4, z);
    magic.spells.cast('fireball');
    magic.run(12);
    assert.ok(isHurt(tower));
    magic.spells.cast('heal');
    let [t, at] = [0, null];
    magic.run(5, () => { t += 1 / 60; if (at === null && !isHurt(tower)) at = t; });
    return at;
  };
  assert.ok(done(true) - done(false) <= MOST_LATE + 1 / 60, 'one picture more for the last piece');
});

test('no cast is lost during a scene, and each finds its own way', () => {
  const tower = createTower(x, z, '#d1493f');
  const drawn = [];
  const magic = magicWorld({ structures: [tower], withScenes: true, draw: (spell, part) => drawn.push(`${spell} ${part}`) });
  magic.aimAt(x, 4, z);
  magic.spells.cast('fireball');
  magic.run(0.05);
  magic.spells.cast('lightning');
  magic.run(0.05);
  magic.spells.cast('ice');
  magic.run(3);
  assert.deepEqual([...drawn].sort(), ['fireball cast', 'fireball hit', 'ice cast', 'ice hit', 'lightning cast'].sort());
  assert.equal(magic.calls.lightning, 1);
  assert.equal(magic.calls.fireball, 1);
});

test('what breaks in slowed time never falls through the ground', () => {
  const things = [createTower(x, z, '#d1493f'), createTree(-3, -16)];
  const magic = magicWorld({ structures: things, withScenes: true });
  magic.aimAt(x, 3, z);
  const names = ['fireball', 'lightning', 'ice', 'storm', 'lightning', 'fireball'];
  let next = 0;
  const check = () => {
    for (const { pieces } of things) for (const p of pieces) if (p.state === 'loose' || p.state === 'resting' || p.state === 'joined') {
      assert.ok(p.position.y > groundHeight(p.position.x, p.position.z) - 0.6, `${p.state} ${p.position.y - groundHeight(p.position.x, p.position.z)}`);
    }
  };
  for (const name of names) {
    magic.scenes.full(name, new THREE.Vector3(x, 0, z)); // slow each time
    magic.spells.cast(name);
    magic.run(0.9, () => { if (next++ % 6 === 0) check(); });
  }
  magic.run(5, () => { if (next++ % 6 === 0) check(); });
});

test('a full lightning first draws a thin line and then one great bolt out of the clouds', () => {
  const magic = magicWorld({ withScenes: true });
  const seen = [];
  magic.effects.leader = (sky, point, seconds) => seen.push({ sky: sky.clone(), point: point.clone(), seconds });
  magic.effects.lightning = (sky, point, things, places, power, look) => seen.push({ sky: sky.clone(), point: point.clone(), look });
  magic.aimAt(2, 0, -14);
  magic.spells.cast('lightning');
  assert.equal(seen.length, 1);
  magic.run(0.2);
  assert.deepEqual(seen[1].point, seen[0].point);
  assert.deepEqual(seen[1].sky, seen[0].sky);
  assert.ok(seen[1].look.thick > 1.5);
  magic.spells.cast('lightning');
  assert.equal(seen.length, 3, 'the short form strikes at once');
});

test('nothing of the scenes is drawn while there is none, and every sign follows the land', () => {
  const scene = new THREE.Scene();
  const view = createSceneView(scene, createEffects(new THREE.Scene()), new THREE.Vector3(0, 2, 8));
  const drawn = () => scene.children.filter((mesh) => mesh.visible).length;
  view.update(0.01);
  assert.equal(drawn(), scene.children.length, 'the first picture prepares them');
  view.update(0.01);
  assert.equal(drawn(), 0);
  const at = new THREE.Vector3(3, groundHeight(3, -30), -30);
  const places = { from: at, at };
  for (const [spell, part] of [['fireball', 'cast'], ['fireball', 'hit'], ['lightning', 'cast'], ['telekinesis', 'cast'], ['storm', 'cast'], ['heal', 'cast'], ['ice', 'hit'], ['hole', 'cast'], ['ball', 'cast']]) {
    view.draw(spell, part, false, places);
    view.update(0.01);
    assert.equal(drawn(), 0, `${spell}: only in the full scene`);
    view.draw(spell, part, true, places);
    view.update(0.01);
    for (let i = 0; i < 150; i++) view.update(0.01);
    assert.equal(drawn(), 0, `${spell} is over`);
  }
  view.draw('heal', 'cast', true, places);
  const { array } = scene.children[0].geometry.attributes.position;
  for (let i = 0; i < array.length; i += 3) {
    const high = array[i + 1] - groundHeight(array[i], array[i + 2]);
    assert.ok(high > 0 && high < 12, `${high}`);
  }
});

test('the picture comes a little nearer in a scene, and the view goes back exactly', () => {
  const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 100);
  const view = createView(camera, { freeWay: (from, way, distance) => distance });
  const eyes = new THREE.Vector3(0, 2, 0);
  const scenes = createScenes();
  scenes.full('lightning', eyes);
  let least = 70;
  for (let t = 0; t < 1.2; t += 1 / 60) {
    scenes.update(1 / 60);
    view.update(1 / 60, eyes, 1, 0.2, { pull: scenes.pull, quake: scenes.shake });
    least = Math.min(least, camera.fov);
    assert.ok(Math.abs(camera.rotation.y - 1) < 0.02 && Math.abs(camera.rotation.x - 0.2) < 0.02, 'she still looks where the mouse says');
  }
  assert.ok(least < 69 && least > 64);
  assert.ok(Math.abs(camera.fov - 70) < 0.05);
  assert.deepEqual([camera.rotation.x, camera.rotation.y], [0.2, 1]);
});

test('over a cliff a sign hangs softly instead of falling down in points, and never goes into the land', () => {
  const corners = 9;
  // Rings of 8 corners, 1 m apart: flat, and a cliff of 20 m behind two of the corners; a rock on another side
  const land = Array.from({ length: 6 * corners }, (_, n) => {
    const [ring, i] = [Math.floor(n / corners), (n % corners) % 8];
    return ring > 2 && (i === 2 || i === 3) ? -20 : ring === 4 && i === 6 ? 3 : 0;
  });
  const soft = soften([...land], corners, 1);
  soft.forEach((height, n) => {
    assert.ok(height >= land[n] - 1e-9);
    if (n >= corners) assert.ok(height > soft[n - corners] - 0.61, `corner ${n}`);
    if (n % corners === 8) assert.equal(height, soft[n - 8], 'it is closed all round');
  });
  assert.deepEqual(soften(Array(27).fill(4), corners, 1), Array(27).fill(4), 'flat land stays flat');
});
