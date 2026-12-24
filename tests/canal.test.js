// The canal: its stone edges, steps and bridges.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { canalSites } from '../src/canal.js';
import { explode, ignite, isDamaged, rebuild, updateStructures } from '../src/debris.js';
import { quietCorners } from '../src/falling-leaves.js';
import { groundHeight, riverAt, waterAt } from '../src/ground.js';
import { reedsAt } from '../src/meadow.js';
import { pathDistance } from '../src/paths.js';
import { createPhysics } from '../src/physics.js';

const DT = 1 / 60;
const sites = canalSites();
const bridges = sites.filter((s) => s.isBuilding);
const along = ({ turn }) => ({ x: Math.cos(turn), z: -Math.sin(turn) });

test('two bridges, one of stone and one of wood, stand where paths cross the canal', () => {
  assert.deepEqual(bridges.map((s) => s.kind), ['stoneBridge', 'woodBridge']);
  for (const site of bridges) {
    const { x, z } = along(site);
    assert.ok(riverAt(site.x, site.z).off < 0.5);
    for (const s of [-1, 0, 1]) assert.ok(pathDistance(site.x + x * s * site.half, site.z + z * s * site.half) < 1, 'it lies on the path');
    for (const s of [-1, 1]) assert.ok(!waterAt(site.x + x * s * (site.half + 0.3), site.z + z * s * (site.half + 0.3)), 'it ends on land');
  }
});

for (const site of bridges) {
  test(`she walks over the ${site.kind} from both sides, and wades under it`, () => {
    const { x, z } = along(site);
    const physics = createPhysics([site.create()]);
    const walker = physics.addWalker(new THREE.Vector3(0, 0, 0));
    const place = (px, pz) => { walker.feet.set(px, groundHeight(px, pz) + 0.05, pz); };
    for (const way of [-1, 1]) {
      const far = site.half + 2.5;
      place(site.x - x * way * far, site.z - z * way * far);
      let highest = -Infinity;
      for (let t = 0; t < (2 * far) / 5 + 0.4; t += DT) {
        physics.update(DT);
        walker.move(x * way * 5 * DT, z * way * 5 * DT, DT);
        highest = Math.max(highest, walker.feet.y - site.y);
      }
      const gone = (walker.feet.x - site.x) * x * way + (walker.feet.z - site.z) * z * way;
      assert.ok(gone > site.half + 1, `she came to ${gone}`);
      assert.ok(highest > 1 && highest < 2.2, `${highest} m above the water`);
    }
    const { flow } = riverAt(site.x, site.z);
    const speed = Math.hypot(flow.x, flow.z);
    const [dx, dz] = [flow.x / speed, flow.z / speed];
    place(site.x - dx * 5, site.z - dz * 5);
    for (let t = 0; t < 2.6; t += DT) {
      physics.update(DT);
      walker.move(dx * 4 * DT, dz * 4 * DT, DT);
      assert.ok(walker.feet.y < site.y, 'she stays below');
    }
    assert.ok((walker.feet.x - site.x) * dx + (walker.feet.z - site.z) * dz > 3, 'she came through');
  });

  test(`the ${site.kind} breaks and heals`, () => {
    const bridge = site.create();
    const physics = createPhysics([bridge]);
    const run = (seconds) => { for (let t = 0; t < seconds; t += DT) { updateStructures([bridge], DT); physics.update(DT); } };
    run(1);
    assert.ok(!isDamaged(bridge), 'it stands by itself');
    explode([bridge], new THREE.Vector3(site.x, site.y + 1, site.z), 2.6, 9, false);
    run(3);
    assert.ok(isDamaged(bridge));
    rebuild(bridge);
    run(6);
    assert.ok(!isDamaged(bridge) && bridge.pieces.every((p) => p.position.distanceTo(p.home.position) < 1e-6));
  });
}

test('the wooden bridge burns, the stone one does not', () => {
  const [stone, wood] = bridges.map((site) => site.create());
  for (const { pieces } of [stone, wood]) pieces.filter((p) => p.burns).slice(0, 6).forEach(ignite);
  assert.equal(stone.pieces.filter((p) => p.burns).length, 0);
  for (let t = 0; t < 25; t += 0.05) updateStructures([wood], 0.05);
  assert.ok(wood.pieces.filter((p) => p.charred || p.scale.x < 0.1).length > wood.pieces.length * 0.5);
});

test('stone edges line both sides, with gaps, and leave room for bridges and steps', () => {
  const edges = sites.filter((s) => s.kind === 'canalEdge');
  const stones = edges.flatMap((s) => s.stones.map((o) => ({ x: s.x + o.x, z: s.z + o.z, y: s.y + o.y })));
  assert.ok(stones.length > 200 && stones.length < 330, `${stones.length} stones`);
  for (const { x, z, y } of stones) {
    const water = riverAt(x, z);
    assert.ok(water.off > water.half - 0.9 && water.off < water.half + 0.1, `${water.off - water.half}`);
    assert.ok(Math.abs(water.height - y) < 0.2);
    assert.ok(pathDistance(x, z) > 1.5 || bridges.every((b) => Math.hypot(b.x - x, b.z - z) > 8));
  }
  assert.equal(sites.filter((s) => s.kind === 'canalSteps').length, 2);
  assert.ok(sites.every((s) => s.reach <= 8), 'sleepers are only looked for so far');
});

test('two boats lie at the edge of the canal, along it and out of the way', () => {
  const boats = sites.filter((s) => s.kind === 'boat');
  assert.equal(boats.length, 2);
  for (const boat of boats) {
    const water = riverAt(boat.x, boat.z);
    assert.ok(water.isBuilt && Math.abs(water.height - boat.y) < 0.01 && boat.motion === 'rocking' && boat.clock === 0);
    assert.ok(water.half - water.off > 1.2 && water.half - water.off < 2, `${water.half - water.off} m from the edge`);
    assert.ok(Math.abs(Math.cos(boat.turn) * water.flow.x - Math.sin(boat.turn) * water.flow.z) > Math.hypot(water.flow.x, water.flow.z) * 0.98, 'along the canal');
    for (const s of sites) if (!['boat', 'canalEdge'].includes(s.kind)) assert.ok(Math.hypot(s.x - boat.x, s.z - boat.z) > s.reach + boat.reach);
  }
  for (const { x, z } of boats) assert.ok(quietCorners.every((c) => Math.hypot(c.x - x, c.z - z) > 4), 'in a corner where leaves gather');
  assert.ok(boats[0].paint !== boats[1].paint);
});

test('she gets out of the water by the steps and over the edge', () => {
  for (const site of [sites.find((s) => s.kind === 'canalSteps'), sites.filter((s) => s.kind === 'canalEdge')[5]]) {
    const physics = createPhysics([site.create()]);
    const water = riverAt(site.x, site.z);
    const out = { x: -water.middle.x, z: -water.middle.z };
    const from = [site.x - out.x * 2.4, site.z - out.z * 2.4];
    const walker = physics.addWalker(new THREE.Vector3(from[0], groundHeight(...from) + 0.05, from[1]));
    for (let t = 0; t < 2; t += DT) { physics.update(DT); walker.move(out.x * 3 * DT, out.z * 3 * DT, DT); }
    assert.ok(!waterAt(walker.feet.x, walker.feet.z), `${site.kind}: she is still in the water`);
  }
});

test('reeds stand here and there in the water along the wall', () => {
  let [places, reeds] = [0, 0];
  for (let x = 110; x < 210; x += 0.5) for (let z = -100; z < 30; z += 0.5) {
    const water = riverAt(x, z);
    if (!water?.isBuilt || water.off > water.half + 2) continue;
    places++;
    if (reedsAt(x, z) < 0.3) continue;
    reeds++;
    assert.ok(water.off < water.half - 0.7 && water.off > water.half - 1.6, `${water.half - water.off} m from the edge`);
    assert.ok(bridges.every((b) => Math.hypot(b.x - x, b.z - z) > 3));
  }
  assert.ok(reeds > places * 0.01 && reeds < places * 0.12, `${reeds} of ${places}`);
});
