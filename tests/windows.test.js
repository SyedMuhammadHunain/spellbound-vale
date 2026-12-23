// Windows that shine at night, and go dark when they break or burn.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHouse, createTower } from '../src/buildings.js';
import { ignite, join, loosen, rebuild, updateStructures } from '../src/debris.js';
import { shineOf } from '../src/foliage.js';
import { materialOf } from '../src/shapes.js';
import { villageSites } from '../src/villages.js';

const NOWHERE = new THREE.Vector3();
const panesOf = ({ pieces }) => pieces.filter((p) => materialOf(p.shape) === 'pane');

test('towers, houses and the buildings of the villages have windows that shine', () => {
  const garden = [createTower(0, 0, '#d1493f'), createHouse(0, 0, '#d9743a')];
  const village = villageSites().filter((site) => ['chapel', 'cabin', 'stoneHouse', 'farmhouse', 'stiltHouse', 'windmill', 'barn'].includes(site.kind)).map((site) => site.create());
  assert.ok(village.length > 5);
  for (const building of [...garden, ...village]) {
    const panes = panesOf(building);
    assert.ok(panes.length >= 2, `${building.kind} has ${panes.length}`);
    for (const pane of panes) assert.ok(shineOf(pane.color) > 0.95, `${building.kind} ${pane.color.getHexString()}`);
  }
});

test('a window that comes off its wall goes dark, and shines again when it is healed', () => {
  const house = createHouse(0, 0, '#d9743a');
  const [first, second] = panesOf(house);
  loosen(first, NOWHERE);
  join([second], { direction: NOWHERE });
  for (const pane of [first, second]) assert.equal(shineOf(pane.color), 0);
  rebuild(house);
  for (let t = 0; t < 3; t += 0.05) updateStructures([house], 0.05);
  for (const pane of [first, second]) assert.ok(shineOf(pane.color) > 0.95);
});

test('a window that burns goes dark, also one between stones', () => {
  const chapel = villageSites().find((site) => site.kind === 'chapel').create();
  for (const building of [createHouse(0, 0, '#d9743a'), createTower(0, 0, '#d1493f'), chapel]) {
    const [pane] = panesOf(building);
    ignite(pane);
    for (let t = 0; t < 8; t += 0.05) updateStructures([{ ...building, pieces: [pane] }], 0.05);
    assert.ok(shineOf(pane.color) < 0.05, `${building.kind} ${shineOf(pane.color)}`);
  }
});
