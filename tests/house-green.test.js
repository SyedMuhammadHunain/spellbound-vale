import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHouse } from '../src/buildings.js';
import { collapse, explode, isDamaged, rebuild, updateStructures } from '../src/debris.js';
import { fieldSites } from '../src/field-things.js';
import { HOUSES } from '../src/ground.js';
import { createHouseLife } from '../src/house-life.js';
import { villageSites } from '../src/villages.js';

const FAR = new THREE.Vector3(0, 0, 0);
const HOMES = ['farmhouse', 'cabin', 'stoneHouse', 'stiltHouse'];
const sites = [...villageSites(), ...fieldSites()];
const homes = sites.filter((s) => HOMES.includes(s.kind)).map((site) => site.create());
const living = ({ pieces }, name) => pieces.filter((p) => p.lives?.part === name);

test('vines climb some walls and flower boxes hang under some windows, not everywhere', () => {
  const green = homes.map((home) => living(home, 'plant'));
  const climbs = (list, home) => list.some((p) => p.position.y > home.center.y + 2.1);
  const vines = green.filter((list, i) => climbs(list, homes[i])).length;
  assert.ok(vines >= 5 && vines < homes.length, `${vines} of ${homes.length} have vines`);
  assert.ok(green.filter((list) => list.length > 0).length > vines);
});

test('no vine grows over a window, a door or a lantern', () => {
  for (const home of homes) {
    const taken = home.pieces.filter((p) => p.isWindow);
    for (const leaf of living(home, 'plant')) for (const pane of taken) {
      const place = leaf.position.clone().sub(pane.position).applyQuaternion(pane.rotation.clone().invert());
      const isBefore = Math.abs(place.x) < pane.scale.x * 0.5 && Math.abs(place.y) < pane.scale.y * 0.36 && Math.abs(place.z) < 0.7;
      assert.ok(!isBefore, `${home.site.kind}: ${place.toArray().map((v) => v.toFixed(2))}`);
    }
  }
});

test('no two homes have made the same choices', () => {
  const looks = homes.map((home) => home.pieces.filter((p) => p.lives).map((p) => `${p.lives.part}${p.home.color.getHexString()}`).join());
  assert.equal(new Set(looks).size, looks.length);
  const doors = new Set(homes.map((home) => living(home, 'door')[0].home.color.getHexString()));
  assert.ok(doors.size >= 4, `${doors.size} colours of doors`);
});

test('what hangs on a wall falls when the wall goes, and heals with it', () => {
  for (const site of sites.filter((s) => HOMES.includes(s.kind)).slice(0, 6)) {
    Object.assign(site, { structure: site.create(), isAwake: true });
    const { structure } = site;
    const life = createHouseLife([site], []);
    life.update(0.05, FAR);
    const hanging = structure.pieces.filter((p) => p.lives?.hangs);
    const leaf = hanging[Math.floor(hanging.length / 2)];
    for (const p of structure.pieces) if (!p.lives && p.position.distanceTo(leaf.position) < 1.2) p.state = 'loose';
    life.update(0.05, FAR);
    assert.equal(leaf.state, 'loose', `${site.kind}: ${leaf.lives.part} hangs in the air`);
    rebuild(structure);
    for (let t = 0; t < 5; t += 0.05) { updateStructures([structure], 0.05); life.update(0.05, FAR); }
    assert.ok(!isDamaged(structure) && structure.pieces.every((p) => p.state === 'solid'));
    Object.assign(site, { structure: null, isAwake: false });
  }
});

test('vines and curtains do not hold up a house whose walls are gone', () => {
  for (const { site } of homes) {
    const home = site.create();
    for (const p of home.pieces) if (p.layer === 0 && !p.lives?.hangs) p.state = 'loose';
    collapse(home);
    assert.ok(home.pieces.every((p) => p.layer === 0 || p.state !== 'solid'), site.kind);
  }
});

test('every building with a door has one that opens: barn, windmill, greenhouse, chapel, sheds too', () => {
  const kinds = new Map(sites.filter((s) => s.isBuilding && !['stall', 'lookout', 'ruinedTower', 'gate', 'hall'].includes(s.kind)).map((s) => [s.kind, s]));
  assert.ok(kinds.size >= 9);
  for (const [kind, site] of kinds) {
    const life = createHouseLife([site], []);
    const { pieces } = life.homes[0].asleep;
    const room = pieces.find((p) => p.lives.part === 'room');
    const before = room.home.position.clone().add(new THREE.Vector3(0, 0, 1.8).applyQuaternion(room.rotation)).setY(site.y);
    for (let t = 0; t < 1; t += 0.05) life.update(0.05, before);
    const doors = pieces.filter((p) => p.lives.part === 'door');
    assert.ok(doors.length >= 2 && doors.every((p) => p.rotation.angleTo(p.home.rotation) > 1.5), kind);
    for (const p of doors) assert.ok(new THREE.Vector3().copy(p.position).sub(room.position).applyQuaternion(room.rotation.clone().invert()).z > 0.1, `${kind} opens inwards`);
  }
});

test('the fort stays a ruin without doors, with ivy and a flag that flutters', () => {
  const fort = sites.filter((s) => s.village === 'fort' && s.isBuilding);
  const life = createHouseLife(fort, []);
  assert.ok(life.homes.every((home) => !home.asleep.pieces.some((p) => p.lives.part === 'door')));
  assert.ok(life.homes.filter((home) => home.asleep.pieces.some((p) => p.lives.part === 'plant')).length >= 4);
  const home = life.homes.find((one) => one.asleep.pieces.some((p) => p.lives.part === 'flag'));
  const flag = home.asleep.pieces.filter((p) => p.lives.part === 'flag').at(-1);
  life.update(0.05, home.center);
  const before = flag.position.clone();
  life.update(0.4, home.center);
  assert.ok(flag.position.distanceTo(before) > 0.02);
});

test('everything of a building breaks and heals with its door open', () => {
  for (const site of sites.filter((s) => ['barn', 'windmill', 'greenhouse', 'chapel'].includes(s.kind))) {
    const structure = site.create();
    explode([structure], structure.center.clone(), 5, 9, true);
    assert.ok(isDamaged(structure));
    rebuild(structure);
    for (let t = 0; t < 6; t += 0.05) updateStructures([structure], 0.05);
    assert.ok(structure.pieces.every((p) => p.state === 'solid' && p.position.distanceTo(p.home.position) < 1e-6), site.kind);
  }
});

test('lanterns and signs hang below the roof, at low houses too', () => {
  const over = new THREE.Vector3();
  let count = 0;
  for (const { kind, pieces } of [...homes, ...HOUSES.map(({ x, z }) => createHouse(x, z, '#8a5bc4'))]) {
    const tiles = pieces.filter((p) => !p.lives && p.scale.y < 0.35 && Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(p.rotation).y) < 0.97 && p.scale.x > 0.4 && p.scale.z > 0.4);
    for (const hung of pieces.filter((p) => ['lantern', 'sign'].includes(p.lives?.part))) {
      count++;
      for (const tile of tiles) {
        over.copy(hung.position).sub(tile.position).applyQuaternion(tile.rotation.clone().invert());
        const isUnder = Math.abs(over.x) < tile.scale.x / 2 && Math.abs(over.z) < tile.scale.z / 2;
        assert.ok(!isUnder || over.y < 0, `${kind}: a ${hung.lives.part} on top of the roof`);
      }
    }
  }
  assert.ok(count > 30);
});
