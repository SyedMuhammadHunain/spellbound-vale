// The great dark forest: great trees where the north-eastern forest was, and room for what happens there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDarkness, darknessAt, isKept, inDark, setLifted, wayDistance } from '../src/dark-forest.js';
import { createDay } from '../src/day.js';
import { CASTLE, FLAMES, GLADE, GROUPS, HOLLOW, WAY } from '../src/dark-places.js';
import { DARK_KINDS, UNDERGROWTH } from '../src/dark-trees.js';
import { forestSites, growthSites } from '../src/forest.js';
import { createSleepers } from '../src/sleepers.js';
import { explode, rebuild, updateStructures } from '../src/debris.js';
import { looks } from '../src/trees.js';

const sites = forestSites();
const dark = sites.filter((s) => s.look in DARK_KINDS);
const trees = sites.filter((s) => !looks[s.look].isStone);

test('great trees up to 35 m stand there, fewer than the small ones before, and higher the deeper one goes', () => {
  assert.ok(dark.length > 220 && dark.length < 520, `${dark.length}`);
  assert.deepEqual(trees.filter((s) => inDark(s.x, s.z)).filter((s) => !(s.look in DARK_KINDS)), []);
  assert.ok(dark.every((s) => inDark(s.x, s.z)));
  const heights = dark.map((s) => s.height);
  assert.ok(Math.max(...heights) > 31 && Math.max(...heights) <= 35.5, `${Math.max(...heights)} m`);
  const mean = (list) => list.reduce((sum, s) => sum + s.size, 0) / list.length;
  const depth = (s) => 115 - Math.hypot(s.x - 235, s.z + 320);
  assert.ok(mean(dark.filter((s) => depth(s) > 50)) > mean(dark.filter((s) => depth(s) < 25)) + 0.15);
});

test('the other forest is as it was', () => {
  const own = trees.filter((s) => Math.hypot(s.x + 285, s.z - 85) < 100);
  assert.ok(own.length > 500, `${own.length}`);
  assert.ok(own.every((s) => !(s.look in DARK_KINDS)));
});

test('the way, the hollow tree, the flames, the glade, the groups and the castle are kept free', () => {
  const round = [HOLLOW, ...Object.values(FLAMES), GLADE, ...GROUPS, { ...CASTLE, r: CASTLE.r + 1 }];
  for (const s of dark) {
    assert.ok(wayDistance(s.x, s.z) > WAY[0].w / 2 + 0.8, `${s.look} in the way at ${s.x}, ${s.z}`);
    for (const c of round) assert.ok(Math.hypot(s.x - c.x, s.z - c.z) > c.r, `${s.look} at ${s.x}, ${s.z}`);
  }
  for (const s of sites.filter((t) => looks[t.look].isStone && inDark(t.x, t.z))) assert.ok(!isKept(s.x, s.z), `a stone at ${s.x}, ${s.z}`);
});

test('a great tree sleeps, wakes into pieces, can be broken and burnt, and heals', () => {
  const structures = [];
  const site = dark.find((s) => s.look === 'elder');
  const sleepers = createSleepers(structures, [site]);
  sleepers.wakeNear(site, 2);
  assert.equal(structures.length, 1);
  const [tree] = structures;
  assert.ok(tree.pieces.length > 60 && tree.pieces.length < 130, `${tree.pieces.length} pieces`);
  explode(structures, tree.pieces[13].position.clone(), 4, 10, true);
  assert.ok(tree.pieces.some((p) => p.state !== 'solid'));
  assert.ok(tree.pieces.some((p) => p.burning > 0));
  updateStructures(structures, 1);
  rebuild(tree);
  for (let i = 0; i < 1200; i++) updateStructures(structures, 1 / 60);
  assert.ok(tree.pieces.every((p) => p.state === 'solid' && !p.charred && p.burning === 0));
});

test('one can walk under the roots of an elder', () => {
  const roots = DARK_KINDS.elder.parts.filter((p) => p.layer === 0);
  const trunkFoot = Math.min(...DARK_KINDS.elder.parts.filter((p) => p.shape === 'trunk').map((p) => p.position.y - p.scale.y / 2));
  assert.ok(roots.length >= 10);
  assert.ok(trunkFoot > 2.4, `${trunkFoot} m of room under the trunk`);
});

test('giant ferns, thorns and shining mushrooms grow below, never in the way; mushrooms show where it goes', () => {
  const small = growthSites(sites);
  const count = (look) => small.filter((s) => s.look === look).length;
  for (const look of Object.keys(UNDERGROWTH)) assert.ok(count(look) > 20 && count(look) < 450, `${count(look)} ${look}`);
  assert.ok(small.length < 1300, `${small.length}`);
  assert.ok(small.filter((s) => s.look === 'giantfern').some((s) => s.height > 1.7), 'as high as she is');
  for (const s of small) assert.ok(inDark(s.x, s.z) && wayDistance(s.x, s.z) > WAY[0].w / 2, `${s.look} at ${s.x}, ${s.z}`);
  for (const s of small.filter((t) => t.look === 'thorns')) assert.ok(wayDistance(s.x, s.z) > WAY[0].w / 2 + 1.5);
  for (let k = 1; k < WAY.length; k++) {
    const [x, z] = [(WAY[k - 1].x + WAY[k].x) / 2, (WAY[k - 1].z + WAY[k].z) / 2];
    assert.ok(small.some((s) => s.look.endsWith('caps') && Math.hypot(s.x - x, s.z - z) < 6), `no light at ${x}, ${z}`);
  }
});

test('a fern and a mushroom can be burnt, and grow back', () => {
  for (const look of ['giantfern', 'thorns', 'bluecaps']) {
    const structures = [];
    const site = growthSites(sites).find((s) => s.look === look);
    createSleepers(structures, [site]).wakeNear(site, 1);
    explode(structures, site.structure.pieces[0].position.clone(), 2, 6, true);
    assert.ok(site.structure.pieces.some((p) => p.burning > 0 || p.charred), look);
    rebuild(site.structure);
    for (let i = 0; i < 1200; i++) updateStructures(structures, 1 / 60);
    assert.ok(site.structure.pieces.every((p) => p.state === 'solid' && p.burning === 0), look);
  }
});

const brightness = ({ r, g, b }) => 0.3 * r + 0.55 * g + 0.15 * b;

test('it is dark only in the forest, the more the deeper, and smoothly', () => {
  assert.equal(darknessAt(0, 0), 0);
  assert.equal(darknessAt(-285, 85), 0);
  assert.equal(darknessAt(235, -200), 0);
  assert.ok(darknessAt(196, -246) < darknessAt(226, -292) && darknessAt(226, -292) <= darknessAt(235, -320));
  assert.equal(darknessAt(235, -320), 1);
  for (let z = -200; z > -330; z -= 1) assert.ok(Math.abs(darknessAt(235, z - 1) - darknessAt(235, z)) < 0.04);
});

test('deep inside the light is darker and more purple, by day and at night, but one can still see', () => {
  for (const turns of [0, 2]) {
    const day = createDay();
    for (let i = 0; i < turns; i++) day.nextTime();
    for (let i = 0; i < 400; i++) day.update(1 / 60);
    const plain = { power: day.look.power, ambient: day.look.ambient, above: day.look.above.clone(), low: day.look.low.clone() };
    const darkness = createDarkness();
    for (let i = 0; i < 600; i++) darkness.update(1 / 60, { x: 235, y: 6, z: -320 }, 4.5);
    day.shade = darkness.shade;
    day.update(0);
    day.update(0); // it does not pile up
    const { look } = day;
    assert.ok(look.power < plain.power && look.power > plain.power * 0.55, `${look.power} of ${plain.power}`);
    assert.ok(look.ambient > plain.ambient * 0.85);
    assert.ok(brightness(look.above) > brightness(plain.above) * 0.6, 'the shadows are not black');
    assert.ok(look.above.b / look.above.g > plain.above.b / plain.above.g, 'more purple');
    assert.ok(brightness(look.low) < brightness(plain.low));
  }
});

test('outside and high above nothing changes, and after the boss it gets light again', () => {
  const darkness = createDarkness();
  const stay = (x, y, z) => { for (let i = 0; i < 900; i++) darkness.update(1 / 60, { x, y, z }, 2); return darkness.share; };
  assert.ok(stay(0, 3, 0) < 1e-6);
  assert.ok(stay(235, 80, -320) < 0.01);
  const deep = stay(235, 4, -320);
  setLifted(1);
  assert.ok(darkness.share < deep * 0.4, `${darkness.share}`);
  setLifted(0);
});
