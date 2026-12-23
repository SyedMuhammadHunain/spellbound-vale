import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandReader } from '../src/hand.js';

const palm = Array.from({ length: 21 }, (_, i) => ({ x: i * 0.01, y: 0.1 * (i % 4), z: 0 }));
const seen = { landmarks: [palm], worldLandmarks: [palm], gestures: [[{ categoryName: 'Open_Palm' }]] };
const nothing = { landmarks: [], worldLandmarks: [], gestures: [] };
const settle = () => new Promise((done) => setTimeout(done));

function setup({ takePicture = async () => ({ close() {} }) } = {}) {
  const sent = [];
  const worker = { postMessage: (message) => sent.push(message) };
  const video = { currentTime: 0 };
  const look = createHandReader(video, worker, takePicture);
  let now = 10;
  // One picture of the game, at 60 per second. The camera has a new picture each time.
  const frame = async () => {
    video.currentTime += 1 / 60;
    const hand = look((now += 1 / 60));
    await settle();
    return hand;
  };
  const answer = (data) => worker.onmessage({ data });
  return { sent, frame, answer };
}

test('the game goes on while the hand is being recognised', async () => {
  const { sent, frame, answer } = setup();
  assert.equal((await frame()).gesture, null);
  assert.equal(sent.length, 1);
  for (let i = 0; i < 20; i++) assert.equal((await frame()).gesture, null);
  answer({ result: seen });
  assert.equal((await frame()).gesture, 'Open_Palm');
});

test('only one picture is on its way, so the hand never lags behind a queue', async () => {
  const { sent, frame, answer } = setup();
  for (let i = 0; i < 30; i++) await frame();
  assert.equal(sent.length, 1);
  answer({ result: seen });
  await frame();
  assert.equal(sent.length, 2);
});

test('the hand is not looked at more often than needed', async () => {
  const { sent, frame, answer } = setup();
  for (let i = 0; i < 60; i++) {
    await frame();
    answer({ result: seen });
  }
  assert.ok(sent.length > 12 && sent.length <= 23, `${sent.length} looks in a second`);
});

test('a hand that is gone is forgotten', async () => {
  const { frame, answer } = setup();
  await frame();
  answer({ result: seen });
  answer({ result: nothing });
  assert.deepEqual(await frame(), { gesture: null, wrist: null, fingertips: null, joints: null });
});

test('one failed look does not stop the next ones', async () => {
  let fails = true;
  const { sent, frame, answer } = setup({
    takePicture: async () => {
      if (fails) throw new Error('no picture yet');
      return { close() {} };
    },
  });
  await frame();
  assert.equal(sent.length, 0);
  fails = false;
  for (let i = 0; i < 5; i++) await frame();
  assert.equal(sent.length, 1);
  answer({ error: 'could not read it' });
  for (let i = 0; i < 5; i++) await frame();
  assert.equal(sent.length, 2);
});
