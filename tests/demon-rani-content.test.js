import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { checkRegion, REGIONS } from '../src/region-list.js';
import { GARDEN_SIGN, SPARKS } from '../src/demon-rani-words.js';

const { createSave } = await import('../src/save.js');
const { createQuests } = await import('../src/quests.js');
const { BOSS } = await import('../src/demon-rani-boss.js');
const { build, TIMES } = await import('../src/demon-rani-content.js');
const region = REGIONS.find((r) => r.id === 'demon-rani');

test('the region keeps the rules of region data', () => {
  assert.deepEqual(checkRegion(region), []);
});

// The game as far as the frame meets it
function game() {
  let text = JSON.stringify({ steps: {}, have: {}, secrets: [], colors: {}, bosses: Object.fromEntries(['dragons', 'goddess', 'goblin-king', 'beast-people', 'stone-giant', 'mummy-king'].map((id) => [id, { beaten: true }])) });
  const quests = createQuests(createSave({ getItem: () => text, setItem: (_, v) => { text = v; } }));
  const log = [];
  const fight = { isOn: false };
  const kit = {
    region, quests, add: (thing) => thing, say: (words) => log.push(words),
    world: { structures: [], farShape: { power: 0 } },
    combat: { fight, foes: { isEmpty: true }, meet: ({ onWon }) => { onWon(); return true; } },
    player: { feet: new THREE.Vector3(), eyes: new THREE.Vector3(), isUp: true, noFly: false, stopFlight() {} },
    realm: {
      isAway: false,
      enter(floor) { log.push('enter'); this.isAway = true; this.back = kit.player.feet.clone(); return Boolean(floor.floorAt); },
      leave() { log.push('leave'); this.isAway = false; kit.world.structures.length = 0; kit.player.feet.copy(this.back); },
      setPull: (on) => log.push(`pull ${on}`),
    },
    bosses: { isBusy: false, loads: 2, add: (boss) => log.push(`add ${boss.id}`), start(id) { if (this.loads-- > 0) return false; log.push(`start ${id}`); this.isBusy = true; return true; } },
  };
  const content = build(kit, { document: null, floor: () => 0 });
  const run = (seconds, x = kit.player.feet.x, z = kit.player.feet.z) => {
    for (let t = 0; t < seconds; t += 0.05) content.update(0.05, { feet: kit.player.feet.set(x, kit.player.feet.y, z), realDt: 0.05 });
  };
  const sign = () => content.things.find((thing) => thing.isNear(new THREE.Vector3(GARDEN_SIGN.x, 0, GARDEN_SIGN.z)));
  return { kit, quests, content, log, run, sign };
}

test('talk, three sparks, the sign: the great hand carries her up, the boss starts, and she comes home', () => {
  const g = game();
  assert.ok(g.log.includes('add demon-rani'));
  assert.equal(g.sign(), undefined, 'cold before the sparks');
  g.quests.heard('edwin', 'demon-rani');
  for (const spark of Object.values(SPARKS)) g.run(0.2, spark.x, spark.z);
  g.run(0.1, GARDEN_SIGN.x, GARDEN_SIGN.z);
  g.sign().use();
  g.run(TIMES.rise / 2);
  assert.ok(g.kit.player.feet.y > 8, 'on the hand, in the air');
  assert.equal(g.sign(), undefined);
  g.run(TIMES.rise);
  assert.ok(g.log.includes('enter') && g.log.includes('start demon-rani'), g.log.join());
  assert.ok(g.kit.world.structures.length > 10, 'statues and stones stand there');
  const { standAt } = BOSS.arena;
  assert.ok(g.kit.world.structures.every((s) => Math.hypot(s.thing.x - standAt.x, s.thing.z - standAt.z) > 3), 'she does not arrive inside a stone');
  assert.equal(BOSS.arena.structures.length, g.kit.world.structures.length);
  BOSS.arena.setPull(true, 16);
  assert.ok(g.log.includes('pull true'));
  g.run(TIMES.home * 2);
  assert.ok(g.kit.realm.isAway, 'as long as the fight is on');
  g.kit.bosses.isBusy = false;
  g.kit.player.isUp = false; // she lies on the ground
  g.run(TIMES.home + 2);
  assert.ok(g.kit.realm.isAway);
  g.kit.player.isUp = true;
  g.run(TIMES.home + TIMES.clouds + 0.5);
  assert.ok(!g.kit.realm.isAway, 'home again');
  assert.ok(Math.hypot(g.kit.player.feet.x - GARDEN_SIGN.x, g.kit.player.feet.z - GARDEN_SIGN.z) < 8 && g.kit.player.feet.y < 8);
  g.run(0.1, GARDEN_SIGN.x, GARDEN_SIGN.z);
  assert.ok(g.sign(), 'she may go again');
});

test('the book brings her there without the hand, and does not start the boss twice', async () => {
  const g = game();
  await BOSS.bring();
  g.run(1);
  assert.deepEqual(g.log.filter((l) => l === 'enter' || l.startsWith('start')), ['enter']);
});

test('the high secret is taken by her who floats over its stone in the turned world', async () => {
  const { createAfter } = await import('../src/demon-rani-after.js');
  const found = [];
  const after = createAfter({ add: (o) => o, say() {}, realm: { isAway: true }, quests: { story: { secrets: [] }, find: (id) => found.push(id) } });
  const high = after.pages.find((page) => page.id === 'demon-rani-high');
  after.update(0.1, { feet: { x: high.x, y: 416, z: high.z } }); // the world pulls her to 16 m over the floor
  assert.deepEqual(found, ['demon-rani-high']);
});
