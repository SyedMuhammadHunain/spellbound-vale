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
import creatures from '../src/sounds/creatures.js';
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
