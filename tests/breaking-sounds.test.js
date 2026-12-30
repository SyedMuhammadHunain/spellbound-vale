import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { createPiece, freeze, ignite, loosen, onTold, sendHome, updateStructures, vanish, join } from '../src/debris.js';
import { createBreakingSounds, kindOf, KINDS, OF_MATTER, sizeOf } from '../src/breaking-sounds.js';
import { MATTERS } from '../src/surface.js';
import { SOUNDS } from '../src/sound-list.js';

const piece = (more = {}) => createPiece({
  shape: 'box', position: new THREE.Vector3(0, 1, 0), scale: new THREE.Vector3(0.5, 0.5, 0.5), color: '#999999', burns: false, ...more,
});

// A sound that only writes down what was asked of it
function spy() {
  const sound = { now: 1, played: [], loops: [] };
  const voice = (name, options, isLoop) => ({
    name, options, isLoop, isOn: true, stopped: false,
    set(change) { Object.assign(this.options, change); }, stop() { this.stopped = true; this.isOn = false; },
  });
  sound.play = (name, options = {}) => {
    const one = voice(name, options, false);
    sound.played.push(one);
    return one;
  };
  sound.loop = (name, options = {}) => {
    const one = voice(name, { ...options }, true);
    sound.loops.push(one);
    return one;
  };
  sound.names = () => sound.played.map((v) => v.name);
  return sound;
}
function setup() {
  const sound = spy();
  const breaking = createBreakingSounds({ sound });
  const pass = (seconds = 0.2, state) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) {
      sound.now += 0.1;
      breaking.update(state);
    }
  };
  return { sound, breaking, pass };
}
// As in the game: a little in every picture
function burnOut(one, pass, state) {
  const structure = { pieces: [one], center: new THREE.Vector3() };
  while (one.burning > 0) {
    updateStructures([structure], 0.05, state?.rain);
    pass(0.1, state);
  }
  pass(0.3, state);
}
const burningLoops = (sound) => sound.loops.filter((v) => v.name === 'fire-crackle' && !v.stopped);

test('every matter the game knows has a break, a strike and a size', () => {
  for (const matter of MATTERS) {
    assert.ok(matter in OF_MATTER, `${matter}: say in OF_MATTER what it sounds like`);
    const kind = kindOf(piece({ matter }));
    assert.ok(KINDS.includes(kind), matter);
  }
  for (const kind of KINDS) {
    for (const what of ['break', 'strike']) assert.ok(SOUNDS[`${kind}-${what}`], `${kind}-${what}`);
  }
  assert.ok(sizeOf(8) > sizeOf(0.1));
});

test('what the matter does not say is told by the piece itself', () => {
  assert.equal(kindOf(piece({ burns: true })), 'wood');
  assert.equal(kindOf(piece()), 'stone');
  assert.equal(kindOf(piece({ isWindow: true })), 'glass');
  assert.equal(kindOf(piece({ leaf: true, burns: true })), 'leaves');
  assert.equal(kindOf(piece({ shape: 'crop-pumpkin', burns: true, dry: true })), 'crops');
  assert.equal(kindOf(piece({ dry: true, burns: true })), 'crops');
  assert.equal(kindOf(piece({ burns: true, lives: { part: 'curtain' } })), 'cloth');
  assert.equal(kindOf(piece({ burns: true, waves: 0.3 })), 'cloth');
  assert.equal(kindOf(piece({ color: '#4a4f57' })), 'metal');
  assert.equal(kindOf(piece({ color: '#3f434c' })), 'metal');
  const frozen = piece({ matter: 'wood' });
  freeze(frozen, 3);
  assert.equal(kindOf(frozen), 'ice');
});

test('a hundred pieces at once are a handful of voices', () => {
  const { sound, breaking, pass } = setup();
  const matters = ['wood', 'stone', 'tiles', 'plaster'];
  for (let i = 0; i < 100; i++) {
    const one = piece({ matter: matters[i % 4], position: new THREE.Vector3((i % 10) * 3, 1, Math.floor(i / 10) * 3) });
    breaking.physics.onBreak(one, {});
    breaking.physics.onStrike(one, 6);
  }
  pass(0.2);
  assert.ok(sound.played.length >= 2 && sound.played.length <= 7, `${sound.played.length} voices`);
  assert.ok(sound.names().includes('rubble-pile'));
});

test('one piece is heard by its matter, speed and weight', () => {
  const { sound, breaking, pass } = setup();
  breaking.physics.onStrike(piece({ matter: 'wood', scale: new THREE.Vector3(0.2, 0.2, 0.2) }), 2);
  pass();
  breaking.physics.onStrike(piece({ matter: 'wood', scale: new THREE.Vector3(2, 2, 2) }), 9);
  pass();
  assert.deepEqual(sound.names(), ['wood-strike', 'wood-strike']);
  const [small, big] = sound.played.map((v) => v.options);
  assert.ok(big.size > small.size && big.loud > small.loud);
  assert.equal(big.at.y, 1);
});

test('nothing sounds for pieces that lie still, nor for creatures', () => {
  const { sound, breaking, pass } = setup();
  breaking.physics.onStrike(piece(), 0.05);
  breaking.physics.onBreak(piece(), { foe: {} });
  breaking.physics.onStrike(piece({ shape: 'wolf-paw' }), 6);
  pass(2);
  assert.deepEqual(sound.names(), []);
  assert.deepEqual(sound.loops, []);
});

test('a heavy piece that slides scrapes, and stops scraping when it stops', () => {
  const { sound, breaking, pass } = setup();
  const block = piece({ scale: new THREE.Vector3(1, 0.6, 1) });
  block.velocity.set(2, 0, 0);
  breaking.physics.onStrike(block, 0.9);
  pass(0.1);
  assert.deepEqual(sound.loops.map((v) => v.name), ['scrape']);
  pass(1);
  assert.ok(sound.loops[0].stopped);
});

test('a burning thing crackles as long as it burns', () => {
  const { sound, pass } = setup();
  const one = piece({ burns: true });
  ignite(one);
  pass(0.3);
  assert.equal(burningLoops(sound).length, 1);
  burnOut(one, pass);
  assert.equal(burningLoops(sound).length, 0);
  assert.ok(!sound.names().includes('fire-hiss'), 'it burnt out by itself');
});

test('water puts it out with a hiss', () => {
  const { sound, pass } = setup();
  const one = piece({ burns: true });
  ignite(one);
  pass(0.3);
  one.burning = 0.001; // as physics.js does in water
  pass(0.3);
  one.burning = 0;
  pass(0.3);
  assert.equal(burningLoops(sound).length, 0);
  assert.deepEqual(sound.names().filter((n) => n === 'fire-hiss'), ['fire-hiss']);
});

test('rain puts it out with a hiss', () => {
  const { sound, pass } = setup();
  const one = piece({ burns: true });
  ignite(one);
  pass(0.3, { rain: 0.8 });
  burnOut(one, pass, { rain: 0.8 });
  assert.deepEqual(sound.names().filter((n) => n === 'fire-hiss'), ['fire-hiss']);
});

test('the loop ends when it is healed, or taken away', () => {
  for (const end of [(one) => sendHome(one), (one) => vanish(one), (one, breaking) => breaking.physics.onForget([one])]) {
    const { sound, breaking, pass } = setup();
    const one = piece({ burns: true });
    ignite(one);
    pass(0.3);
    end(one, breaking);
    pass(0.3);
    assert.equal(burningLoops(sound).length, 0, String(end));
    assert.ok(!sound.names().includes('fire-hiss'), String(end));
  }
});

test('many fires are a few loops', () => {
  const { sound, pass } = setup();
  for (let i = 0; i < 200; i++) ignite(piece({ burns: true, position: new THREE.Vector3((i % 20) * 8, 1, Math.floor(i / 20) * 8) }));
  pass(0.5);
  assert.ok(burningLoops(sound).length <= 4, `${burningLoops(sound).length}`);
});

test('a burning field crackles too', () => {
  const sound = spy();
  const places = [{ x: 1, z: 2 }];
  const breaking = createBreakingSounds({ sound, field: () => places });
  breaking.update();
  assert.equal(burningLoops(sound).length, 1);
  places.length = 0;
  sound.now += 0.5;
  breaking.update();
  assert.equal(burningLoops(sound).length, 0);
});

test('frozen things ring, and crack when they burst', () => {
  const { sound, pass } = setup();
  const one = piece();
  freeze(one, 3);
  freeze(one, 3); // it is frozen already
  pass();
  assert.deepEqual(sound.names(), ['ice-ring']);
  vanish(one);
  pass();
  assert.deepEqual(sound.names(), ['ice-ring', 'ice-break']);
});

test('what flies back together is heard once for each place, and only if it was broken', () => {
  const { sound, pass } = setup();
  const whole = piece();
  sendHome(whole);
  pass();
  assert.deepEqual(sound.names(), []);
  for (let i = 0; i < 80; i++) {
    const one = piece();
    loosen(one, new THREE.Vector3());
    sendHome(one);
  }
  pass();
  assert.deepEqual(sound.names(), ['heal-gather']);
});

test('a tower rumbles from its lean until it lies, then it crashes once', () => {
  const { sound, breaking, pass } = setup();
  const pieces = Array.from({ length: 40 }, (_, i) => piece({ scale: new THREE.Vector3(1, 1, 1), position: new THREE.Vector3(0, i / 2, 0) }));
  join(pieces, { direction: new THREE.Vector3(1, 0, 0) });
  const part = pieces[0].part;
  part.velocity = new THREE.Vector3();
  part.spin = new THREE.Vector3();
  breaking.physics.onFall(part);
  pass(0.1);
  assert.deepEqual(sound.loops.map((v) => v.name), ['tower-rumble']);
  const soft = sound.loops[0].options.loud;
  part.velocity.set(6, -4, 0);
  pass(0.3);
  assert.ok(sound.loops[0].options.loud > soft);
  for (const one of pieces) loosen(one, new THREE.Vector3()); // it breaks apart
  pass(0.3);
  assert.ok(sound.loops[0].stopped);
  assert.deepEqual(sound.names().filter((n) => n === 'tower-crash'), ['tower-crash']);
});

test('a tree creaks before it falls, and then thuds with its leaves', () => {
  const { sound, breaking, pass } = setup();
  const pieces = [piece({ burns: true }), ...Array.from({ length: 6 }, () => piece({ leaf: true, burns: true }))];
  join(pieces, { direction: new THREE.Vector3(1, 0, 0) });
  const part = pieces[0].part;
  part.spin = new THREE.Vector3(0, 0, 0.5);
  breaking.physics.onFall(part);
  assert.deepEqual(sound.names(), ['tree-creak']);
  pass(1);
  part.spin.set(0, 0, 0); // it lies, still in one piece
  pass(1.5);
  assert.deepEqual(sound.names(), ['tree-creak', 'tree-thud']);
  for (const one of pieces) loosen(one, new THREE.Vector3());
  pass(0.3);
  assert.deepEqual(sound.names(), ['tree-creak', 'tree-thud']);
});

test('a wide tower that folds into loose pieces rumbles too, and crashes once', () => {
  const { sound, breaking, pass } = setup();
  const tower = { pieces: [] };
  for (let i = 0; i < 60; i++) tower.pieces.push(piece({ position: new THREE.Vector3(0, i / 4, 0) }));
  for (const [i, one] of tower.pieces.entries()) {
    loosen(one, new THREE.Vector3(1, -5, 0));
    breaking.physics.onBreak(one, tower);
    if (i % 20 === 19) pass(0.1); // they come loose one after the other
  }
  pass(0.3);
  assert.deepEqual(sound.loops.map((v) => v.name), ['tower-rumble']);
  for (const one of tower.pieces) one.velocity.set(0, 0, 0); // they lie
  pass(1.5);
  assert.ok(sound.loops[0].stopped);
  assert.deepEqual(sound.names().filter((n) => n === 'tower-crash'), ['tower-crash']);
});

test('one collapse is one rumble and one crash, though some pieces are cleared away', () => {
  const { sound, breaking, pass } = setup();
  const tower = {};
  const fall = (from) => Array.from({ length: 60 }, (_, i) => {
    const one = piece({ position: new THREE.Vector3(0, from + i / 4, 0) });
    loosen(one, new THREE.Vector3(0, -6, 0));
    breaking.physics.onBreak(one, tower);
    return one;
  });
  const first = fall(0);
  pass(0.2);
  for (let i = 0; i < 60; i += 10) vanish(first[i]); // see loose-limit.js
  for (const one of first) one.velocity.set(0, 0, 0);
  pass(1.5);
  fall(2); // what still held gives way a moment later
  pass(0.5);
  assert.equal(sound.loops.length, 1);
  assert.deepEqual(sound.names().filter((n) => n === 'tower-crash'), ['tower-crash']);
});

test('never more than two rumbles at once', () => {
  const { sound, breaking, pass } = setup();
  for (let i = 0; i < 6; i++) {
    const pieces = Array.from({ length: 10 }, (_, k) => piece({ scale: new THREE.Vector3(1, 1, 1), position: new THREE.Vector3(i * 4, k, 0) }));
    join(pieces, { direction: new THREE.Vector3(1, 0, 0) });
    pieces[0].part.spin = new THREE.Vector3();
    breaking.physics.onFall(pieces[0].part);
  }
  pass(0.2);
  assert.equal(sound.loops.length, 2);
});

test('a low fence that breaks does not rumble', () => {
  const { sound, breaking, pass } = setup();
  const fence = {};
  for (let i = 0; i < 60; i++) breaking.physics.onBreak(piece({ position: new THREE.Vector3(i / 4, 1, 0) }), fence);
  pass(0.3);
  assert.deepEqual(sound.loops, []);
});

test('what is healed while it falls does not crash', () => {
  const { sound, breaking, pass } = setup();
  const pieces = Array.from({ length: 40 }, () => piece({ scale: new THREE.Vector3(1, 1, 1) }));
  join(pieces, { direction: new THREE.Vector3(1, 0, 0) });
  pieces[0].part.spin = new THREE.Vector3();
  breaking.physics.onFall(pieces[0].part);
  pass(0.1);
  for (const one of pieces) sendHome(one);
  pass(0.3);
  assert.ok(sound.loops[0].stopped);
  assert.ok(!sound.names().includes('tower-crash'));
});

test('the recordings are fetched before the first of them is needed', () => {
  const sound = spy();
  const asked = [];
  sound.load = (names) => asked.push(names);
  const breaking = createBreakingSounds({ sound });
  breaking.update({ isPlaying: false });
  assert.equal(asked.length, 0, 'not while the book still lies closed in front');
  breaking.update();
  breaking.update();
  assert.equal(asked.length, 1);
  assert.ok(asked[0].includes('tower-crash'));
});

test('debris.js tells nobody when nobody listens', () => {
  onTold();
  ignite(piece({ burns: true }));
});

test('physics tells of what breaks, falls and strikes, and of nothing when all is at rest', async () => {
  const { createPhysics } = await import('../src/physics.js');
  const blocks = Array.from({ length: 4 }, (_, i) => piece({ position: new THREE.Vector3(0, 0.25 + i * 0.5, 0), layer: i }));
  const structure = { kind: 'thing', pieces: blocks, center: new THREE.Vector3() };
  const told = { onBreak: 0, onStrike: 0, onFall: 0, onForget: 0 };
  const physics = createPhysics([structure], Object.fromEntries(Object.keys(told).map((name) => [name, () => { told[name]++; }])));
  const run = (seconds) => { for (let t = 0; t < seconds; t += 1 / 60) physics.update(1 / 60); };
  run(0.5);
  assert.deepEqual(told, { onBreak: 0, onStrike: 0, onFall: 0, onForget: 0 });
  for (const one of blocks) loosen(one, new THREE.Vector3(4, 1, 0));
  run(0.1);
  assert.equal(told.onBreak, 4);
  run(10);
  assert.ok(told.onStrike > 0);
  told.onStrike = 0;
  run(3);
  assert.equal(told.onStrike, 0);
  physics.forget(structure);
  assert.equal(told.onForget, 1);
});

test('a broken thing that has gone from the game is not kept in memory', async () => {
  setFlagsFromString('--expose-gc');
  const collect = runInNewContext('gc');
  const { breaking, pass } = setup();
  const kept = [];
  for (let i = 0; i < 20; i++) {
    const structure = { pieces: [piece()] };
    breaking.physics.onBreak(structure.pieces[0], structure);
    breaking.physics.onForget(structure.pieces);
    kept.push(new WeakRef(structure));
  }
  pass(1); // what was gathered has been played
  await new Promise((done) => setTimeout(done, 10));
  collect();
  assert.ok(kept.filter((one) => one.deref()).length <= 1);
});

test('the time in the book does not count: a tower that leans when it is opened is heard when it lands', () => {
  const { sound, breaking, pass } = setup();
  const part = { direction: { x: 1, z: 0 }, velocity: new THREE.Vector3(), spin: new THREE.Vector3() };
  part.pieces = Array.from({ length: 30 }, () => Object.assign(piece({ scale: new THREE.Vector3(1, 1, 1) }), { state: 'joined', part }));
  breaking.physics.onFall(part);
  pass(1);
  pass(20, { isPaused: true });
  pass(1);
  for (const one of part.pieces) one.state = 'loose';
  pass(0.2);
  assert.equal(sound.names().filter((name) => name === 'tower-crash').length, 1);
});
