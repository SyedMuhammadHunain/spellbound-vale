// Nothing is forgotten. The lists of the game each have their test in the part that sounds them:
//   spells: spell-sounds; grounds: steps; matters: breaking-sounds; creature kinds and boss attacks: creature-sounds;
//   people: voices; buttons: menu-sounds; regions: nature and music; town things and animals: town-sounds;
//   files and licences: sound-files.
// Here are only the gaps between them: the weathers, what the story gives, the small things of the world that are in
// no list of their own, and sounds that are in the list but that nobody plays.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { WEATHERS } from '../src/day.js';
import { createEffects } from '../src/effects.js';
import scarab from '../src/golden-scarab.js';
import { SPELLS } from '../src/gestures.js';
import { createMeadow } from '../src/meadow.js';
import { airAt } from '../src/nature.js';
import { groundHeight } from '../src/ground.js';
import { REGIONS, SPELL_IDS } from '../src/region-list.js';
import { SECRETS } from '../src/secrets.js';
import { createCutPlane } from '../src/slash.js';
import { BODIES } from '../src/sounds/bosses.js';
import { PARTS, SOUNDS } from '../src/sound-list.js';
import { END, FLIES, LASTS, NO_HIT } from '../src/spell-sounds.js';
import { GROUNDS } from '../src/steps.js';
import { KINDS as BREAKING } from '../src/breaking-sounds.js';
import { createTownSounds } from '../src/town-sounds.js';

test('the spells of the regions are the spells that are drawn', () => {
  assert.deepEqual([...SPELL_IDS].sort(), Object.keys(SPELLS).sort());
});

test('every weather is heard', () => {
  const here = { x: 0, y: 2, z: 0 };
  const clear = { feet: here, head: here, time: 'day', rain: 0, snow: 0, storm: 0, wind: 0, fog: 0, trees: 0.5 };
  const skies = {
    clear: {}, rain: { rain: 1 }, storm: { rain: 1, storm: 1, wind: 1 }, snow: { snow: 1 }, fog: { fog: 1 },
  };
  const heard = WEATHERS.map((weather) => {
    assert.ok(skies[weather], `a new weather: ${weather}`);
    const air = airAt({ ...clear, ...skies[weather] });
    return JSON.stringify([Object.keys(air.loops), air.dull]);
  });
  assert.equal(new Set(heard).size, WEATHERS.length);
});

// ---- what moves or happens and is in no list of the parts: its sounds, or why it is silent ---------------------

const SMALL_THINGS = {
  'grass cut in the fields': ['town-grass-cut'],
  'crops cut in the fields': ['crops-break'],
  'splashes, by size': ['town-splash'],
  'the golden scarab, when it knows of a page': ['animal-scarab'],
  'the purple flames of the story': ['town-flame', 'town-flame-flare', 'town-flame-out'],
  'the ring stone': ['town-ring-stone'],
  'the first rain in the desert': ['rain-light'],
  'the mirrors of the pyramid': ['town-mirror'],
  'the traps of the pyramid': ['town-trap-warn', 'town-trap-sand', 'town-trap-weight'],
  'chimney smoke': 'smoke makes no sound; a chimney that breaks is heard as breaking',
  'sky lanterns': 'paper lanterns rise without a sound, and the evening has its crickets',
  'shooting stars, meteors, rainbow, lights over the snow': 'they are far off in the sky, where nothing is heard',
  'butterflies and fireflies': 'they make no sound that an ear could hear',
  'falling leaves and petals': 'too light to be heard; the wind in the leaves is',
  'water lilies': 'they make no sound; the water they ride on does',
  'the golden light of the story': 'it is a guide far off, only light',
  'swimming': 'there is no swimming in the game: she wades (step-deep) or goes under (underwater)',
  'the torches and bowls of the castle': 'small flames high on the walls; only a fire that burns something crackles',
  'the colossi of the pyramid': 'their heads turn as the King wakes, under his own sounds and his music',
  'the rim of the island falling': 'it falls with her hand\'s blow and with her third form, which are heard',
};

test('every small thing has its sound, or is silent for a reason', () => {
  for (const [thing, what] of Object.entries(SMALL_THINGS)) {
    if (typeof what === 'string') assert.ok(what.length > 20, thing);
    else for (const name of what) assert.ok(SOUNDS[name], `${thing}: ${name} is not in the list`);
  }
});

// ---- nothing in the list that nobody plays ----------------------------------------------------------------------

test('every sound in the list is asked for somewhere', () => {
  const src = new URL('../src/', import.meta.url);
  const code = readdirSync(src).filter((file) => file.endsWith('.js') && file !== 'sound-list.js')
    .map((file) => readFileSync(new URL(file, src), 'utf8'))
    // a name that only stands in the maps of town-sounds is not yet played
    .join('\n').replace(/export const (KIND_SOUNDS|MOTION_SOUNDS|HOUSE_PARTS|ANIMALS|WATCHED) = \{[\s\S]*?\n\};/g, '');
  // names that are put together where they are played
  const spellParts = { hum: () => true, cast: () => true, hit: (id) => !NO_HIT.includes(id), fly: (id) => FLIES.includes(id), loop: (id) => LASTS.includes(id), end: (id) => END.includes(id) };
  const made = new Set([
    ...Object.keys(SPELLS).flatMap((id) => Object.entries(spellParts).filter(([, has]) => has(id)).map(([part]) => `spell-${id}-${part}`)),
    ...BREAKING.flatMap((kind) => [`${kind}-strike`, `${kind}-break`]),
    ...GROUNDS.map((ground) => `step-${ground}`),
  ]);
  // Put together from the game's own lists, and checked there: voices (voices.test.js), creatures and bosses
  // (creature-sounds.test.js), music (music.test.js)
  const elsewhere = new Set(['people', 'creatures', 'bosses', 'music'].flatMap((part) => Object.keys(PARTS[part])));
  assert.ok(Object.keys(BODIES).length >= 8);
  const nobody = Object.keys(SOUNDS).filter((name) => !elsewhere.has(name) && !made.has(name) && !code.includes(`'${name}'`));
  assert.deepEqual(nobody, []);
});

// ---- the small things, as they are heard --------------------------------------------------------------------

function ears() {
  const ear = {
    now: 0, played: [], loops: new Set(),
    play(name, options = {}) {
      assert.ok(SOUNDS[name], `${name} is not in the list`);
      ear.played.push({ name, ...options });
      return {};
    },
    loop(name, options = {}) {
      assert.ok(SOUNDS[name]?.loop, `${name} is no loop`);
      const one = { name, ...options };
      ear.loops.add(one);
      return { set: (change) => Object.assign(one, change), stop: () => ear.loops.delete(one) };
    },
    names: () => ear.played.map(({ name }) => name),
    looping: (name) => [...ear.loops].filter((one) => one.name === name),
  };
  return ear;
}
const DAY = { sun: { y: 0.6 }, rain: 0, snow: 0, stars: 0 };
const run = (ear, town, feet = { x: 0, y: 0, z: 0 }) => {
  ear.now += 1 / 60;
  town.update({ feet, look: DAY });
};

test('a flame of the story burns, flares at the wrong spell, and hisses out', () => {
  const ear = ears();
  const flames = [{ id: 'ice', x: 3, y: 1, z: 0, flare: 0 }, { id: 'wind', x: 300, y: 1, z: 0, flare: 0 }];
  const out = [];
  const town = createTownSounds({ sound: ear, quests: { story: { secrets: [] }, haveOf: (what) => (what === 'flame' ? out : []), stateOf: () => 'hidden', stepOf: () => null, listen() {} }, flames });
  run(ear, town);
  assert.equal(ear.looping('town-flame').length, 1, 'only the near one');
  flames[0].flare = 1;
  run(ear, town);
  flames[0].flare = 0.9;
  run(ear, town);
  assert.equal(ear.names().filter((name) => name === 'town-flame-flare').length, 1);
  out.push('ice');
  run(ear, town);
  run(ear, town);
  assert.equal(ear.names().filter((name) => name === 'town-flame-out').length, 1);
  assert.equal(ear.looping('town-flame').length, 0);
});

test('the ring stone hums while she is at it', () => {
  const ear = ears();
  let at = false;
  const town = createTownSounds({ sound: ear, ring: () => at });
  run(ear, town);
  assert.equal(ear.looping('town-ring-stone').length, 0);
  at = true;
  run(ear, town);
  assert.equal(ear.looping('town-ring-stone').length, 1);
  at = false;
  run(ear, town);
  assert.equal(ear.looping('town-ring-stone').length, 0);
});

test('the first rain is heard in the desert, a turned mirror clicks, a trap is heard before it acts', () => {
  const ear = ears();
  const town = createTownSounds({ sound: ear });
  let isOn = false;
  const mirror = { turns: 2, at: { x: 1, y: 0, z: 1 } };
  const trap = { id: 'weight', state: 'resting', at: { x: 2, y: 0, z: 2 } };
  town.watch('first-rain', () => isOn);
  town.watch('mirrors', () => [mirror]);
  town.watch('traps', () => [trap]);
  const desert = REGIONS.find(({ id }) => id === 'mummy-king');
  const feet = { x: desert.x, y: 0, z: desert.z };
  run(ear, town, feet);
  assert.deepEqual(ear.names(), []);
  isOn = true;
  mirror.turns = 3;
  trap.state = 'warning';
  run(ear, town, feet);
  assert.equal(ear.looping('rain-light').length, 1);
  assert.deepEqual(ear.names().sort(), ['town-mirror', 'town-trap-warn']);
  trap.state = 'acting';
  run(ear, town, feet);
  assert.equal(ear.names().at(-1), 'town-trap-weight');
  run(ear, town);
  assert.equal(ear.looping('rain-light').length, 0, 'it rains only there');
});

test('a slash through grass tells where it has cut, and nothing the second time', () => {
  const meadow = createMeadow();
  const eyes = new THREE.Vector3(0, groundHeight(0, 40) + 1.6, 40);
  const point = (x) => new THREE.Vector3(x, groundHeight(x, 37) + 0.2, 37);
  const plane = createCutPlane(eyes, point(-2), point(2));
  const cut = [];
  meadow.cut(plane, (x, z) => cut.push([x, z]));
  assert.ok(cut.length > 0);
  cut.length = 0;
  meadow.cut(plane, (x, z) => cut.push([x, z]));
  assert.equal(cut.length, 0);
});

test('a splash is told with its size, unless its sound is another one already', () => {
  globalThis.innerHeight = 720;
  const effects = createEffects(new THREE.Scene());
  const heard = [];
  effects.onSplash = (point, strength) => heard.push(strength);
  effects.splash(new THREE.Vector3(), 3);
  effects.splash(new THREE.Vector3(), 1.2, true);
  assert.deepEqual(heard, [3]);
});

test('the golden scarab chimes once when it knows of a page', () => {
  const ear = ears();
  const beetle = scarab({ scene: new THREE.Scene(), quests: { story: { secrets: [] } }, sound: ear });
  const page = Object.values(SECRETS)[0];
  beetle.update(0.1, { feet: new THREE.Vector3(page.x + 500, page.y, page.z) });
  assert.deepEqual(ear.names(), []);
  for (let i = 0; i < 3; i++) beetle.update(0.1, { feet: new THREE.Vector3(page.x + 4, page.y, page.z) });
  assert.deepEqual(ear.names(), ['animal-scarab']);
});
