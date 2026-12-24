// So much rubble that the engine takes longer steps: it must still land on the ground and lie still.
import test from 'node:test';
import assert from 'node:assert/strict';
import { explode, updateStructures } from '../src/debris.js';
import { groundHeight } from '../src/ground.js';
import { createPhysics } from '../src/physics.js';
import { townSites } from '../src/town.js';

test('three houses blown to rubble at once fall at the right speed, stay above the ground and come to rest', () => {
  const structures = townSites().filter((s) => s.isBuilding && s.kind !== 'clockTower').slice(0, 3).map((s) => s.create());
  const physics = createPhysics(structures);
  const pieces = structures.flatMap((s) => s.pieces);
  const loose = () => pieces.filter((p) => p.state === 'loose').length;
  const step = () => { updateStructures(structures, 1 / 30); physics.update(1 / 30); };
  step();
  for (const { center } of structures) explode(structures, center, 9, 6);
  let most = 0;
  for (let t = 0; t < 3; t += 1 / 30) { step(); most = Math.max(most, loose()); }
  assert.ok(most > 400, `only ${most} pieces, not a crowd`);
  const late = pieces.filter((p) => p.state === 'loose' && p.position.y > groundHeight(p.position.x, p.position.z) + 9);
  assert.ok(late.length < 5, `${late.length} pieces still hang in the air`);
  for (let t = 0; t < 22; t += 1 / 30) step();
  for (const { state, position: { x, y, z } } of pieces) if (state !== 'solid') assert.ok(y > groundHeight(x, z) - 0.5, 'sank into the land');
  assert.ok(loose() < most * 0.1, `${loose()} of ${most} still move`);
});
