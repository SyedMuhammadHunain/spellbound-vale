import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPiece } from '../src/debris.js';
import { createFight } from '../src/fight.js';
import { createGoblins } from '../src/goblin-crowd.js';
import gift, { colorOf, dye, DYES, nextDye } from '../src/goblin-gift.js';
import { BOSS } from '../src/goblin-king-boss.js';
import { createMending, WORKERS } from '../src/goblin-mend.js';
import { goblinPlaces, MIDDLE, WALL } from '../src/goblin-places.js';
import { PROPS } from '../src/goblin-shapes.js';
import { createBroomModel } from '../src/broom.js';
import region from '../src/region-goblin-king.js';

const her = () => ({ feet: new THREE.Vector3(0, 0, 0), velocity: new THREE.Vector3() });
const town = () => createGoblins({ places: goblinPlaces(), fight: createFight(), floorAt: () => 0 });

test('in peace some sweep, and before it nobody does', () => {
  const crowd = town();
  crowd.update(0.1, her());
  assert.ok(crowd.goblins.every((g) => g.prop !== PROPS.broom));
  crowd.isPeaceful = true;
  for (let i = 0; i < 10; i++) crowd.update(0.1, her());
  const sweepers = crowd.goblins.filter((g) => g.clip === 'sweep' && g.prop === PROPS.broom);
  assert.ok(sweepers.length > 8, `${sweepers.length}`);
});

test('a hole in the wall: three go there and it grows back piece by piece', () => {
  const crowd = town();
  const center = new THREE.Vector3(MIDDLE.x, 1, MIDDLE.z + WALL);
  const pieces = [0, 1].map((i) => createPiece({ shape: 'box', position: center.clone().setY(i), scale: new THREE.Vector3(1, 1, 1), color: '#885533' }));
  for (const piece of pieces) piece.state = 'loose';
  const mending = createMending({ crowd, structures: [{ kind: 'house', center, pieces }] });
  mending.update(0.1, false);
  assert.equal(mending.wall, null, 'not while they are at war');
  mending.update(2, true);
  assert.equal(mending.workers.length, WORKERS);
  for (let i = 0; i < 900 && pieces.some((p) => p.state === 'loose'); i++) {
    crowd.update(1 / 30, her());
    mending.update(1 / 30, true);
  }
  assert.ok(pieces.every((p) => p.state === 'returning'));
});

test('the gift: its id is that of the King\'s reward, and the hat takes the colour but keeps its gold', () => {
  assert.equal(region.gifts[0].id, BOSS.reward.id);
  const before = new Uint8Array([90, 52, 162, 255, 255, 190, 74, 255]);
  const pixels = before.slice();
  dye(pixels, before, colorOf('sea'));
  assert.ok(pixels[1] > pixels[0], 'sea, no longer purple');
  assert.deepEqual([...pixels.slice(4, 7)], [255, 190, 74]);
  dye(pixels, before, colorOf('plum'));
  assert.deepEqual([...pixels], [...before]);
  assert.equal(nextDye(DYES.at(-1)[0]), DYES[0][0]);
});

test('the gift: the drum hangs on the broom, can be left off, and the broom takes its colour', () => {
  const scene = new THREE.Scene();
  const broom = createBroomModel();
  scene.add(broom);
  const colors = {};
  const worn = gift({ scene, girl: () => null, quests: { story: { colors } } });
  worn.update(0.1);
  const handle = broom.getObjectByName('broom-handle').material;
  const own = handle.color.getHex();
  const drum = broom.children.at(-1);
  assert.ok(drum.visible);
  Object.assign(colors, { broom: 'sea', drum: 'off' });
  worn.update(0.1);
  assert.ok(!drum.visible && handle.color.getHex() !== own);
  colors.broom = 'plum';
  worn.update(0.1);
  assert.equal(handle.color.getHex(), own);
});

test('"Fight him again" sets her in the open, the King ahead of her and nothing behind her', async () => {
  const { BOSS } = await import('../src/goblin-king-boss.js');
  const { townSites } = await import('../src/goblin-town.js');
  const { middle, radius, standAt } = BOSS.arena;
  const far = Math.hypot(standAt.x - middle.x, standAt.z - middle.z);
  assert.ok(far > radius - 1.5 && far < radius, 'outside the part where he begins of itself, inside the yard');
  assert.ok(Math.abs(standAt.x - middle.x) < 1 && standAt.z > middle.z, 'she looks north, at him');
  const solid = townSites().flatMap((site) => site.create().pieces).map((piece) => piece.position).filter((p) => p.y > standAt.y + 0.2 && p.y < standAt.y + 5);
  for (let behind = 0; behind <= 6; behind++) {
    assert.ok(solid.every((p) => Math.hypot(p.x - standAt.x, p.z - standAt.z - behind) > 3), `something ${behind} m behind her`);
  }
});
