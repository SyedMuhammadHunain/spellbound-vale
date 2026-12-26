import test from 'node:test';
import assert from 'node:assert/strict';
import { BEAST_KINDS } from '../src/beast-creatures.js';

const SPELLS = ['fireball', 'lightning', 'telekinesis', 'storm', 'heal', 'slash', 'ice', 'hole', 'ball', 'flame'];

test('the stone ram and the dust whirler answer all ten spells and warn before they strike', () => {
  assert.deepEqual(BEAST_KINDS.map((kind) => kind.id), ['stone-ram', 'dust-whirler']);
  for (const kind of BEAST_KINDS) {
    assert.ok(kind.life > 0);
    assert.deepEqual(Object.keys(kind.answers).sort(), [...SPELLS].sort(), kind.id);
    for (const answer of Object.values(kind.answers)) assert.ok(answer.does.length > 0);
    for (const attack of Object.values(kind.attacks)) assert.ok(attack.announces >= 0.8, kind.id);
    const { bones, parts } = kind.shape;
    assert.ok(parts.length <= 40, `${kind.id} ${parts.length}`);
    for (const one of parts) assert.ok(bones[one.bone], `${kind.id}: no bone ${one.bone}`);
    const set = [];
    kind.shape.pose({ state: 'announcing', share: 0.5 }, { set: (name) => set.push(name), lift: () => {}, time: 1, speed: 1 });
    assert.ok(set.length > 2 && set.every((name) => bones[name]));
  }
});

// With the region kit there: they wake, run at her and hit who stands still
const groups = await import('../src/groups.js').catch(() => null);
test('the kit takes both kinds', { skip: !groups && 'groups.js is not here yet' }, () => {
  for (const kind of BEAST_KINDS) assert.doesNotThrow(() => groups.registerKind(kind));
});
