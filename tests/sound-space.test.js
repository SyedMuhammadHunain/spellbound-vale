import assert from 'node:assert/strict';
import { test } from 'node:test';
import { airAt, createNature, echoAt, ICE_CAVE } from '../src/nature.js';
import { HALL } from '../src/dark-places.js';
import { groundHeight, PONDS } from '../src/ground.js';
import { iceCaveSites } from '../src/ice-cave.js';
import { PYRAMID, roomOf } from '../src/pyramid-plan.js';
import { TEMPLE } from '../src/region-goddess.js';
import { createSound } from '../src/sound.js';
import { fakeAudio, reaches } from './web-audio.js';

const place = (x, z, up = 0) => ({ x, y: groundHeight(x, z) + up, z });
const here = (feet, more = {}) => ({ feet, head: { x: feet.x, y: feet.y + 1.5, z: feet.z }, time: 'day', rain: 0, snow: 0, storm: 0, wind: 0, fog: 0, flash: 0, isAway: false, underRoof: false, trees: 0, isBehindFall: false, ...more });

test('echo in the pyramid, the hall, the cave of ice, behind the fall and at the temple', () => {
  const king = roomOf('king');
  const inKing = place(PYRAMID.x + (king.x0 + king.x1) / 2, PYRAMID.z + (king.z0 + king.z1) / 2);
  const site = iceCaveSites()[0];
  assert.deepEqual([ICE_CAVE.x, ICE_CAVE.z], [site.x, site.z]);
  for (const h of [here(inKing), here(place(HALL.x, HALL.z)), here(place(site.x, site.z)),
    here(place(100, 100), { isBehindFall: true }), here({ x: TEMPLE.x, y: TEMPLE.floor, z: TEMPLE.z })]) {
    assert.ok(echoAt(h) > 0.1, JSON.stringify(h.feet));
  }
  assert.equal(echoAt(here(place(0, 0))), 0);
  assert.equal(echoAt(here({ ...inKing, y: inKing.y + 40 })), 0, 'flying over the pyramid');
  assert.equal(echoAt(here(place(TEMPLE.x, TEMPLE.z))), 0, 'on the land under the temple');
});

test('dull under water and in fog, and no dullness in the open air', () => {
  const pond = PONDS[3];
  const under = here({ x: pond.x, y: pond.height - 1.6, z: pond.z });
  assert.ok(airAt(under).dull > 0.7);
  assert.ok(airAt(under).loops.underwater.loud > 0.5);
  // lying in the water: her eyes are under it, though the camera behind her is not
  const lying = here(under.feet, { head: { x: pond.x, y: pond.height + 2, z: pond.z }, eyes: { x: pond.x, y: pond.height - 0.2, z: pond.z } });
  assert.ok(airAt(lying).dull > 0.7);
  assert.ok(airAt(here(place(0, 0), { fog: 1 })).dull > 0.2);
  assert.equal(airAt(here(place(0, 0))).dull, 0);
});

test('it changes at once when she goes in or out, and the music stays clear', () => {
  const calls = [];
  let h = here(place(HALL.x, HALL.z));
  const sound = { now: 0, loop: () => ({ set() {}, stop() {} }), play() {}, setEcho: (v) => calls.push(['echo', v]), setDull: (v, groups) => calls.push(['dull', v, groups]) };
  const nature = createNature({ sound, listen: () => h });
  nature.update(0.2);
  assert.ok(calls.some(([what, v]) => what === 'echo' && v > 0));
  h = here(place(0, 0), { fog: 1 });
  calls.length = 0;
  nature.update(0.2);
  assert.ok(calls.some(([what, v]) => what === 'echo' && v === 0));
  const [, , groups] = calls.find(([what]) => what === 'dull');
  assert.ok(!groups?.includes('music'));
});

test('the echo itself: made only where it is wanted, and as loud as the sounds', () => {
  const audio = fakeAudio();
  const list = { beep: { group: 'sounds', recipe: [{ wave: 'sine', freq: 440, dur: 0.5 }] } };
  const sound = createSound({ context: audio.make, target: audio.window, page: audio.page, list });
  audio.click();
  const made = () => audio.context.nodes.filter((n) => n.kind === 'convolver');
  const { groups, echoIn, echoOut, out } = sound.graph();
  sound.setEcho(0);
  assert.equal(made().length, 0, 'it costs nothing in the open');
  sound.setEcho(0.4);
  const [echo] = made();
  assert.ok(echo.buffer && echo.buffer.duration < 2);
  assert.ok(reaches(echoIn, echo) && reaches(echo, echoOut) && reaches(echoOut, out));
  assert.ok(reaches(groups.sounds.volume, echoIn) && reaches(groups.voices.volume, echoIn), 'a slider at 0 takes its echo too');
  assert.ok(!reaches(groups.music.input, echo));
  sound.setEcho(0.4);
  assert.equal(made().length, 1);
  sound.setEcho(0);
  audio.context.currentTime = 1;
  sound.update();
  assert.ok(reaches(echoIn, echo), 'the tail may still ring');
  audio.context.currentTime = 5;
  sound.update();
  assert.ok(!reaches(echoIn, echo), 'then it is taken away');
  sound.setEcho(0.3);
  assert.equal(made().length, 2);
});
