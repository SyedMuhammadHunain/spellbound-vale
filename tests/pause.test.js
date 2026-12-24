import test from 'node:test';
import assert from 'node:assert/strict';
import { createPause } from '../src/pause.js';

function setup({ isPlaying = true } = {}) {
  let real = 100;
  const log = [];
  const pause = createPause({
    clock: () => real,
    open: () => log.push('open'),
    close: () => log.push('close'),
    freeMouse: () => log.push('free'),
    lockMouse: () => log.push('lock'),
  });
  if (isPlaying) {
    pause.start();
    pause.lockChanged(true);
    log.length = 0;
  }
  return { pause, log, wait: (seconds) => { real += seconds; } };
}

test('time runs with the clock, and stands still while the book is open', () => {
  const { pause, wait } = setup();
  const begin = pause.now();
  wait(2);
  assert.equal(pause.now() - begin, 2);
  pause.escape();
  wait(500);
  assert.equal(pause.now() - begin, 2);
  assert.ok(pause.isOpen);
  pause.escape();
  assert.equal(pause.now() - begin, 2, 'no jump when it closes');
  wait(1);
  assert.equal(pause.now() - begin, 3);
});

test('Esc opens and closes the book, and the mouse goes and comes with it', () => {
  const { pause, log, wait } = setup();
  pause.escape();
  assert.deepEqual(log.splice(0), ['open', 'free']);
  pause.lockChanged(false);
  wait(3);
  pause.escape();
  assert.deepEqual(log, ['close', 'lock']);
});

test('the browser takes Esc for itself and only frees the mouse: the book opens all the same', () => {
  const { pause, log } = setup();
  pause.lockChanged(false);
  assert.deepEqual(log, ['open']);
});

test('when the key comes as well, before or after, the book still opens once and stays open', () => {
  for (const steps of [['lock', 'key'], ['key', 'lock']]) {
    const { pause, log, wait } = setup();
    for (const step of steps) {
      if (step === 'key') pause.escape();
      else pause.lockChanged(false);
      wait(0.05);
    }
    assert.equal(log.filter((entry) => entry === 'open').length, 1);
    assert.ok(pause.isOpen);
  }
});

test('Tab frees the mouse without the book, and takes it back', () => {
  const { pause, log } = setup();
  pause.tab();
  pause.lockChanged(false);
  assert.deepEqual(log.splice(0), ['free']);
  assert.equal(pause.isOpen, false);
  pause.tab();
  pause.lockChanged(true);
  assert.deepEqual(log.splice(0), ['lock']);
  pause.lockChanged(false); // now it was Esc
  assert.deepEqual(log, ['open']);
});

test('Esc opens the book too while Tab has freed the mouse, and Tab does nothing to the game while it is open', () => {
  const { pause, log } = setup();
  pause.tab();
  pause.lockChanged(false);
  log.length = 0;
  pause.escape();
  assert.deepEqual(log.splice(0), ['open']);
  assert.equal(pause.tab(), false, 'left to the browser: it goes from button to button');
  assert.deepEqual(log, []);
});

test('a lock that comes late, when the book is open already, is given back and closes nothing', () => {
  const { pause, log } = setup();
  pause.escape();
  pause.lockChanged(false);
  log.length = 0;
  pause.lockChanged(true);
  pause.lockChanged(false);
  assert.deepEqual(log, ['free']);
  assert.ok(pause.isOpen);
});

test('before the game has started Esc and the mouse do nothing, and starting twice is starting once', () => {
  const { pause, log } = setup({ isPlaying: false });
  pause.escape();
  pause.lockChanged(false);
  assert.deepEqual(log, []);
  assert.equal(pause.isPlaying, false);
  pause.start();
  pause.start();
  assert.deepEqual(log, ['lock']);
  assert.ok(pause.isPlaying);
});

test('a lock the browser refuses right after Esc is asked for again with the next key', () => {
  const { pause, log } = setup();
  pause.escape();
  pause.lockChanged(false);
  pause.goOn();
  log.length = 0;
  pause.anyKey();
  assert.deepEqual(log.splice(0), ['lock']);
  pause.lockChanged(true);
  pause.anyKey();
  assert.deepEqual(log.splice(0), []);
  pause.tab();
  pause.lockChanged(false);
  log.length = 0;
  pause.anyKey();
  assert.deepEqual(log, [], 'whoever freed it with Tab wants it free');
});
