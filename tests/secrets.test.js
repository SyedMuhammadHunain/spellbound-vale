import './own-story-only.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave } from '../src/save.js';
import { createQuests, QUESTS } from '../src/quests.js';
import { createSecrets, SECRETS } from '../src/secrets.js';
import { SECRET_WORDS } from '../src/story.js';
import { secretDrawing } from '../src/secret-art.js';
import { questPages } from '../src/quest-pages.js';
import { groundHeight, waterAt, waterHeight, WALK_RADIUS } from '../src/ground.js';
import { bigAt, FALL } from '../src/mountains.js';
import { iceCaveSites } from '../src/ice-cave.js';
import { townSites } from '../src/town.js';
import { villageSites } from '../src/villages.js';
import { canalSites } from '../src/canal.js';
import { fieldSites } from '../src/field-things.js';
import { forestSites } from '../src/forest.js';
import { CASTLE, GLADE } from '../src/dark-places.js';

const ids = Object.keys(SECRETS);
const sites = [...villageSites(), ...canalSites(), ...fieldSites(), ...townSites(), ...iceCaveSites()];

test('twelve secrets, each with its own words and its own drawing', () => {
  assert.equal(ids.length, 12);
  assert.deepEqual(ids.toSorted(), Object.keys(SECRET_WORDS).toSorted());
  const drawings = new Set(ids.map(secretDrawing));
  assert.equal(drawings.size, 12);
  for (const id of ids) {
    const { name, clue, text } = SECRET_WORDS[id];
    for (const words of [name, clue, text]) assert.ok(words.length > 3 && words.length < 100, id);
    assert.match(secretDrawing(id), /<svg/);
  }
});

test('each can be reached: she fits there, on land, in the air or in water she can wade in', () => {
  for (const id of ids) {
    const { x, y, z } = SECRETS[id];
    assert.ok(Math.hypot(x, z) < WALK_RADIUS - 5, `${id} is within the land`);
    const floor = groundHeight(x, z);
    assert.ok(y > floor + 0.3 && y < floor + 30, `${id}: ${y - floor} above the floor`);
    // Room for her within reach: a place beside it that is in no solid piece
    const pieces = sites.filter((site) => Math.hypot(site.x - x, site.z - z) < (site.reach ?? 4) + 3).flatMap((site) => site.create().pieces);
    const isFree = (px, py, pz) => pieces.every(({ position, rotation, scale, leaf }) => {
      if (leaf) return true;
      const local = position.clone().set(px, py, pz).sub(position).applyQuaternion(rotation.clone().invert());
      return Math.abs(local.x) > scale.x / 2 + 0.3 || Math.abs(local.y) > scale.y / 2 + 0.3 || Math.abs(local.z) > scale.z / 2 + 0.3;
    });
    let places = 0;
    for (let i = 0; i < 24; i++) for (const r of [0, 1, 2]) {
      const [px, pz] = [x + Math.sin(i * 0.262) * r, z + Math.cos(i * 0.262) * r];
      const feet = Math.max(groundHeight(px, pz), y - 1.1);
      if (feet - groundHeight(px, pz) < 30 && isFree(px, feet + 0.5, pz) && isFree(px, feet + 1.4, pz)) places++;
    }
    assert.ok(places > 6, `${id}: only ${places} places to stand or fly beside it`);
    for (const tree of forestSites()) assert.ok(Math.hypot(tree.x - x, tree.z - z) > 0.8, `${id} is in a tree`);
  }
});

test('they are where their names say', () => {
  const { waterfall, mountain, lake, ice, bridge, bell } = SECRETS;
  const behind = FALL.lip;
  assert.ok(Math.hypot(waterfall.x - FALL.x(behind + 5), waterfall.z - FALL.z(behind + 5)) < 7, 'close to the rock');
  assert.ok(bigAt(mountain.x, mountain.z).height > 100);
  const water = waterAt(lake.x, lake.z);
  assert.ok(water && lake.y < waterHeight(water) - 0.5, 'deep down');
  const [cave] = iceCaveSites();
  assert.ok(Math.hypot(ice.x - cave.x, ice.z - cave.z) < 2.5);
  const span = sites.find(({ kind }) => kind === 'stoneBridge');
  assert.ok(Math.hypot(bridge.x - span.x, bridge.z - span.z) < 3);
  assert.ok(bell.y > groundHeight(bell.x, bell.z) + 15);
});

test('she finds one by coming near, only once, and it stays found', () => {
  let text = null;
  const store = { getItem: () => text, setItem: (_, value) => { text = value; } };
  const quests = createQuests(createSave(store));
  const found = [];
  const secrets = createSecrets(quests, (id) => found.push(id));
  const { x, y, z } = SECRETS.mountain;
  secrets.update({ x: x + 30, y, z });
  assert.deepEqual(found, []);
  secrets.update({ x: x + 1, y: y - 1, z });
  secrets.update({ x, y, z });
  assert.deepEqual(found, ['mountain']);
  assert.deepEqual(createQuests(createSave(store)).story.secrets, ['mountain']);
  // Under the bridge is not on the bridge
  const { bridge } = SECRETS;
  secrets.update({ x: bridge.x, y: bridge.y + 3.4, z: bridge.z });
  assert.deepEqual(found, ['mountain']);
});

test('no quest needs a secret', () => {
  for (const { steps } of Object.values(QUESTS)) for (const step of steps) assert.ok(!('secret' in step));
});

test('the book shows found drawings, only a clue for the others, and the colours that were won', () => {
  const [, right] = questPages({ secrets: [ids[0]], light: null });
  assert.ok(right.includes(SECRET_WORDS[ids[0]].name));
  assert.ok(!right.includes(SECRET_WORDS[ids[1]].name) && right.includes(SECRET_WORDS[ids[1]].clue));
  const wins = ids.filter((id) => SECRETS[id].light);
  assert.ok(wins.length >= 3);
  const all = questPages({ secrets: ids, light: SECRETS[wins[0]].light })[1];
  for (const id of wins) assert.ok(all.includes(`data-light="${SECRETS[id].light}"`), id);
  assert.doesNotMatch(questPages({ secrets: [] })[1], /data-light/);
});

test('the page of the glade is not there before the white deer has led to it', () => {
  const quests = createQuests(createSave(null));
  const found = [];
  const secrets = createSecrets(quests, (id) => found.push(id));
  const { x, y, z } = SECRETS.glade;
  assert.ok(Math.hypot(x - GLADE.x, z - GLADE.z) < GLADE.r);
  secrets.update({ x, y: y - 1, z });
  assert.deepEqual([found, secrets.isHidden('glade')], [[], true]);
  quests.happened('glade');
  secrets.update({ x, y: y - 1, z });
  assert.deepEqual(found, ['glade']);
});

test('the page of the broken tower lies within the castle', () => {
  assert.ok(Math.hypot(SECRETS.tower.x - CASTLE.x, SECRETS.tower.z - CASTLE.z) < CASTLE.r);
});
