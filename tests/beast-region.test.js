import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRegion, REGIONS } from '../src/region-list.js';
import region from '../src/region-beast-people.js';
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
  assert.equal(added.length, 2, 'two groups asleep');
  content.dispose();
});
