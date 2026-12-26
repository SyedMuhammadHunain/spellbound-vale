import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { BEAST_KINDS } from '../src/beast-creatures.js';
import { createPack, KINDS } from '../src/creatures.js';
import { createCreatureSounds } from '../src/creature-sounds.js';
import { registerDesertCreatures } from '../src/desert-creatures.js';
import { registerDragonCreatures } from '../src/dragon-creatures.js';
import { createFight } from '../src/fight.js';
import { registerKind } from '../src/groups.js';
import { registerSkyCreatures } from '../src/sky-temple-creatures.js';
import { checkSound, SOUNDS } from '../src/sound-list.js';
import { createSound } from '../src/sound.js';
import bosses, { BODIES, WARNINGS } from '../src/sounds/bosses.js';
import creatures from '../src/sounds/creatures.js';
import { ATTACKS } from '../src/raja.js';
import { knowCrawlers } from '../src/stone-giant-crawler.js';
import { fakeAudio } from './web-audio.js';

registerDesertCreatures();
registerDragonCreatures();
registerSkyCreatures();
BEAST_KINDS.forEach(registerKind);
knowCrawlers();

const PARTS = ['call', 'warn', 'blow', 'hurt', 'end'];
const isBig = (kind) => KINDS[kind].life >= 100;
// The goblins of the town are no KINDS, they have rules of their own
const ALL = [...Object.keys(KINDS), 'goblin', 'goblin-barrel'];

test('this test knows every file that brings a kind of foe', () => {
  const src = new URL('../src/', import.meta.url);
  const found = readdirSync(src).filter((name) => name.endsWith('.js') && !['groups.js', 'actor-body.js'].includes(name)
    && /^(?!\s*\/\/).*\b(registerKind|addKind)\b/m.test(readFileSync(new URL(name, src), 'utf8')) && name !== 'creatures.js');
  assert.deepEqual(found.sort(), ['beast-content.js', 'desert-creatures.js', 'dragon-creatures.js', 'sky-temple-creatures.js', 'stone-giant-crawler.js']);
});

test('no kind of foe is silent, and the big ones breathe and step', () => {
  const needed = ['creature-goblin-crowd'];
  for (const kind of ALL) {
    needed.push(...PARTS.map((part) => `creature-${kind}-${part}`));
    if (KINDS[kind] && isBig(kind)) needed.push(`creature-${kind}-breath`, `creature-${kind}-step`);
  }
  for (const name of needed) {
    const entry = SOUNDS[name];
    assert.ok(entry, `${name} is not in the list`);
    assert.deepEqual(checkSound(name, entry), []);
    assert.equal(Boolean(entry.loop), /-(warn|breath|crowd)$/.test(name), `${name} loop`);
    if (name.endsWith('-warn')) assert.equal(entry.rank, 'always', name);
  }
  assert.deepEqual(Object.keys(creatures).filter((name) => !needed.includes(name)), [], 'a sound that nothing plays');
});

test('each sound can be made, and what is no loop comes to an end', () => {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  for (const name of Object.keys(creatures)) {
    const voice = SOUNDS[name].loop ? sound.loop(name) : sound.play(name);
    assert.ok(voice?.isOn, name);
    assert.ok(audio.context.nodes.every((n) => n.stoppedAt == null || Number.isFinite(n.stoppedAt)), name);
    voice.stop(0.1);
    audio.context.currentTime += 10;
    sound.update();
    assert.equal(audio.playing().length, 0, `${name} goes on`);
  }
});

// The real sound with a stand-in for Web Audio; what is asked for is written down
function ears() {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  const played = [];
  const loops = [];
  return {
    audio, played, loops,
    open: (start) => loops.filter((one) => !one.isStopped && one.name.startsWith(start)),
    sound: {
      get now() { return sound.now; },
      play(name, options) { played.push(name); return sound.play(name, options); },
      loop(name, options) {
        const voice = sound.loop(name, options);
        const one = { name, voice, rank: voice.rank, isStopped: false, loud: options.loud ?? 1 };
        loops.push(one);
        const [set, stop] = [voice.set, voice.stop];
        voice.set = (change, ramp) => { one.loud = change.loud ?? one.loud; set(change, ramp); };
        voice.stop = (fade) => { one.isStopped = true; stop(fade); };
        return voice;
      },
    },
    on(seconds = 0.03) { audio.context.currentTime += seconds; sound.update({ x: 0, y: 1, z: 0 }, 0); },
  };
}

function scene(kind) {
  const her = { feet: new THREE.Vector3(0, 0, 0), velocity: new THREE.Vector3(), looks: new THREE.Vector3(0, 0, -1) };
  const fight = createFight({ onHurt() {}, onFall() {}, onStand() {} });
  const pack = createPack({ arena: { middle: new THREE.Vector3(), radius: 30, stones: [] }, fight, floorAt: () => 0, random: () => 0.4 });
  const e = ears();
  const heard = createCreatureSounds({ sound: e.sound, combat: { pack }, player: her });
  fight.begin(her.feet);
  const creature = pack.add(kind, new THREE.Vector3(0, 0, -(KINDS[kind].near + 0.5)));
  const step = (dt = 1 / 30) => { fight.update(dt); pack.update(dt, her); e.on(dt); heard.update(); };
  return { ...e, pack, creature, heard, step, her };
}

test('every kind calls when it wakes, warns with its sign and strikes; the warning ends with the sign', () => {
  for (const kind of Object.keys(KINDS)) {
    const s = scene(kind);
    s.step();
    assert.ok(s.played.includes(`creature-${kind}-call`), kind);
    let signs = 0;
    for (let i = 0; i < 900 && s.creature.state !== 'attacking'; i++) {
      s.step();
      const isSign = s.creature.state === 'announcing';
      // in the very picture in which the sign is there, and only then
      assert.equal(s.open(`creature-${kind}-warn`).length, isSign ? 1 : 0, `${kind} ${s.creature.state}`);
      if (isSign) {
        signs++;
        assert.equal(s.open(`creature-${kind}-warn`)[0].voice.isOn, true, kind);
      }
    }
    assert.ok(signs > 0, `${kind} never warned`);
    assert.equal(s.played.filter((n) => n === `creature-${kind}-blow`).length, 1, kind);
  }
});

test('hurt, its end, and its loops end with it', () => {
  const s = scene('giant');
  for (let i = 0; i < 60; i++) s.step();
  assert.equal(s.open('creature-giant-breath').length, 1);
  s.creature.hit(s.creature.at, 'lightning');
  s.step();
  assert.ok(s.played.includes('creature-giant-hurt'));
  s.creature.hit(s.creature.at, 'ball', 10);
  s.pack.remove(s.creature); // as foes.js does in the same picture
  s.step();
  assert.ok(s.played.includes('creature-giant-end'));
  assert.deepEqual(s.open('creature-'), []);
});

test('a warning stops when a spell stops the attack, and nothing is left when the pack goes home', () => {
  const s = scene('wolf');
  for (let i = 0; i < 900 && s.creature.state !== 'announcing'; i++) s.step();
  s.creature.hit(s.creature.at, 'ice');
  s.step();
  assert.deepEqual(s.open('creature-wolf-warn'), []);
  s.pack.leave();
  for (let i = 0; i < 90; i++) s.step();
  assert.deepEqual(s.open('creature-'), []);
  assert.ok(!s.played.includes('creature-wolf-end'));
});

test('a crowd of goblins is one murmur and a few voices', () => {
  const e = ears();
  const heard = createCreatureSounds({ sound: e.sound, combat: { pack: { creatures: [] } }, player: { feet: new THREE.Vector3() } });
  const goblins = Array.from({ length: 40 }, (_, i) => ({ kind: i % 5 ? 'grubber' : 'barrel', state: 'home', at: new THREE.Vector3(i % 6, 0, -4 - (i % 7)) }));
  heard.watch(goblins);
  e.on();
  heard.update();
  for (const goblin of goblins) goblin.state = 'chase';
  e.on();
  heard.update();
  assert.equal(e.open('creature-goblin-crowd').length, 1);
  assert.ok(e.played.length <= 2, `${e.played}`);
  goblins[1].state = 'announcing';
  e.on();
  heard.update();
  assert.equal(e.open('creature-goblin-warn').length, 1);
  assert.equal(e.open('creature-goblin-warn')[0].rank, 'always');
  goblins[1].state = 'attacking';
  goblins[2].state = 'flying';
  e.on();
  heard.update();
  assert.deepEqual(e.open('creature-goblin-warn'), []);
  assert.ok(e.played.includes('creature-goblin-blow') && e.played.includes('creature-goblin-hurt'));
  heard.watch(null); // the region is put away
  e.on();
  heard.update();
  assert.deepEqual(e.open('creature-'), []);
});

// ---- The bosses ----

// Every fight of the game: each file that writes an entrance, and the Demon Raja
async function everyBoss() {
  const src = new URL('../src/', import.meta.url);
  const found = new Map([['raja', { id: 'raja', attacks: ATTACKS }]]); // he has no BOSS
  for (const file of readdirSync(src).filter((name) => name.endsWith('.js') && name !== 'boss.js')) {
    if (!file.endsWith('-boss.js') && !/entrance:\s*\{/.test(readFileSync(new URL(file, src), 'utf8'))) continue;
    for (const one of Object.values(await import(new URL(file, src)))) {
      if (one?.id && one.attacks && one.forms) for (const boss of [...(one.before ?? []), one]) found.set(boss.id, boss);
    }
  }
  return [...found.values()];
}

test('every attack of every boss has its own warning and blow, and each boss a body', async () => {
  const all = await everyBoss();
  assert.ok(all.length >= 10, all.map((one) => one.id).join());
  const needed = [];
  for (const { id, attacks } of all) {
    needed.push(...['breath', 'roar', 'hurt', 'end'].map((part) => `boss-${id}-${part}`));
    for (const attack of Object.keys(attacks)) needed.push(`boss-${id}-${attack}-warn`, `boss-${id}-${attack}-blow`);
    const { step, wing } = BODIES[id];
    if (id !== 'demon-rani') assert.ok(step || wing, `${id} neither steps nor flies`);
    if (step) needed.push(`boss-${id}-step`);
    if (wing) needed.push(`boss-${id}-wing`);
    if (BODIES[id].laugh) needed.push(`boss-${id}-laugh`);
  }
  for (const name of needed) {
    const entry = SOUNDS[name];
    assert.ok(entry, `${name} is not in the list`);
    assert.deepEqual(checkSound(name, entry), []);
    assert.equal(Boolean(entry.loop), /-(warn|breath)$/.test(name), `${name} loop`);
    if (name.endsWith('-warn')) assert.equal(entry.rank, 'always', name);
  }
  assert.deepEqual(Object.keys(bosses).filter((name) => !needed.includes(name)), [], 'a sound that nothing plays');
});

test('the warnings of one boss are told apart, by their pitch or their beat', async () => {
  for (const { id, attacks } of await everyBoss()) {
    const signs = Object.keys(attacks).map((name) => [name, WARNINGS[id][name]]);
    for (const [i, [name, a]] of signs.entries()) {
      for (const [other, b] of signs.slice(i + 1)) {
        const tones = Math.abs(Math.log2(a.tone[0] / b.tone[0]));
        const beats = Math.abs(Math.log2(a.beat / b.beat));
        assert.ok(tones >= 0.55 || beats >= 0.6, `${id}: ${name} and ${other} sound alike`);
      }
    }
  }
});

test('each sound of the bosses made in code can be made', () => {
  const audio = fakeAudio();
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page });
  audio.click();
  for (const name of Object.keys(bosses).filter((n) => bosses[n].recipe)) {
    const voice = SOUNDS[name].loop ? sound.loop(name) : sound.play(name);
    assert.ok(voice?.isOn, name);
    voice.stop(0.1);
    audio.context.currentTime += 10;
    sound.update();
    assert.equal(audio.playing().length, 0, `${name} goes on`);
  }
});

// A boss as far as the sounds look at him, see boss.js
function stand(def) {
  const b = { def, id: def.id, at: new THREE.Vector3(0, 0, -10), state: 'waiting', attack: null, running: [], age: 0, share: 0, announce: 0, life: 100, full: 100 };
  const e = ears();
  let now = b;
  const fight = { life: 100 };
  const isRaja = def.id === 'raja';
  const heard = createCreatureSounds({ sound: e.sound, combat: { pack: { creatures: [] }, fight }, player: { feet: new THREE.Vector3() },
    bosses: () => (isRaja ? null : now), raja: () => (isRaja ? now : null) });
  const step = (state, age, dt = 0.03) => {
    Object.assign(b, { state, age });
    e.on(dt);
    heard.update();
  };
  return { ...e, b, fight, step, gone: () => { now = null; e.on(); heard.update(); } };
}

test('a warning of a boss starts with its sign and lasts as long as it; then the blow', async () => {
  for (const def of await everyBoss()) {
    for (const [name, attack] of Object.entries(def.attacks)) {
      const s = stand(def);
      const warn = `boss-${def.id}-${name}-warn`;
      s.step('roaming', 1);
      Object.assign(s.b, { attack: name, running: [name] });
      s.step('announcing', 0);
      assert.equal(s.open(warn).length, 1, warn);
      assert.equal(s.open(warn)[0].rank, 'always', warn);
      assert.equal(s.open(warn)[0].voice.isOn, true, warn);
      s.step('announcing', 1);
      s.step('attacking', 0);
      assert.ok(s.played.includes(`boss-${def.id}-${name}-blow`), name);
      s.step('attacking', attack.lasts * 0.9);
      assert.equal(s.open(warn).length, 1, `${warn} ends before its sign`);
      s.step('attacking', attack.lasts + 0.05);
      assert.deepEqual(s.open(warn), [], `${warn} outlasts its sign`);
    }
  }
});

test('two attacks at once warn twice; a stun ends both, and the fight\'s end all', async () => {
  const rani = (await everyBoss()).find((one) => one.id === 'demon-rani');
  const s = stand(rani);
  s.step('roaming', 1);
  assert.equal(s.open('boss-demon-rani-breath').length, 1);
  Object.assign(s.b, { attack: 'meteors', running: ['meteors', 'statues'] });
  s.step('announcing', 0);
  assert.equal(s.open('boss-demon-rani-').filter((one) => one.name.endsWith('-warn')).length, 2);
  s.step('stunned', 0);
  assert.deepEqual(s.open('boss-demon-rani-').filter((one) => one.name.endsWith('-warn')), []);
  s.b.life = 60;
  s.step('stunned', 0.5);
  assert.ok(s.played.includes('boss-demon-rani-hurt'));
  s.b.life = 0;
  s.step('dead', 0);
  assert.ok(s.played.includes('boss-demon-rani-end'));
  s.gone();
  assert.deepEqual(s.open('boss-'), []);
});
