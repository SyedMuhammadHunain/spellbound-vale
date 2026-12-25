import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRegion, REGIONS } from '../src/region-list.js';
import region from '../src/region-beast-people.js';
import { ODRAN } from '../src/lion.js';
import { STORY } from '../src/beast-story.js';
import { FLOORS } from '../src/beast-places.js';
import { groundHeight } from '../src/ground.js';

test('the country of the beast people is a region with three level floors', () => {
  assert.ok(REGIONS.includes(region));
  assert.deepEqual(checkRegion(region), []);
  for (const [name, { x, z, r }] of Object.entries(FLOORS)) {
    const middle = groundHeight(x, z);
    for (let i = 0; i < 8; i++) {
      const height = groundHeight(x + Math.cos(i) * r * 0.9, z + Math.sin(i) * r * 0.9);
      assert.ok(Math.abs(height - middle) < 0.01, `${name} is level: ${height} and ${middle}`);
    }
  }
});

test('its content brings the buildings and the two wild kinds', async () => {
  const { build } = await region.content();
  const sites = [];
  const added = [];
  const content = build({
    sites: (list) => sites.push(...list), add: (o) => (added.push(o), o), combat: {}, player: { feet: { x: 0, y: 0, z: 0 } },
    world: { plantSites: [] }, structures: [], isTalking: () => false,
  });
  assert.ok(sites.length > 10);
  assert.equal(added.length, 5, 'two groups asleep and three lamps');
  content.dispose();
});

test('the three are stood before in their order, each in its own arena', async () => {
  const { fightAt, turnOf } = await region.content();
  const ids = [ODRAN.before[0].id, ODRAN.before[1].id, ODRAN.id];
  assert.equal(ODRAN.id, region.id);
  for (let done = 0; done < 3; done++) assert.equal(turnOf((id) => ids.indexOf(id) < done), ids[done]);
  assert.equal(turnOf(() => true), null);
  for (const boss of [...ODRAN.before, ODRAN]) {
    const { x, z } = boss.arena.middle;
    assert.equal(fightAt(boss.id, { x, z }), boss.id);
    assert.equal(fightAt(boss.id, { x: x + 30, z }), null);
  }
});

test('the quest and the secrets, ready to be taken in, keep the rules of a region', () => {
  assert.deepEqual(checkRegion({ ...region, ...STORY }), []);
  assert.deepEqual(STORY.quest.steps.filter((s) => s.beat).map((s) => s.beat), [ODRAN.before[0].id, ODRAN.before[1].id, ODRAN.id]);
});
