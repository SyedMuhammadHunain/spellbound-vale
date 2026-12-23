import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { animate, createParrotView, NEAR, poseAt, readParrots } from '../src/parrot-view.js';

const file = readFileSync(new URL('../public/models/parrots.bin', import.meta.url));
const flock = readParrots(Uint8Array.from(file).buffer);
const KINDS = ['macaw', 'hyacinth', 'cockatoo', 'lovebird', 'lorikeet'];

test('five kinds of parrots are light enough, near and far, and the file is small', () => {
  assert.deepEqual(Object.keys(flock.kinds), KINDS);
  assert.ok(file.length < 1.5e6);
  for (const [name, kind] of Object.entries(flock.kinds)) {
    assert.ok(kind.near.index.count / 3 <= 3050, name);
    assert.ok(kind.far.index.count / 3 <= 550, name);
    kind.near.computeBoundingBox();
    const size = kind.near.boundingBox.getSize(new THREE.Vector3());
    assert.ok(size.length() > 0.3 && size.length() < 2, `${name}: ${size.length()} m`);
  }
});

test('every corner hangs on bones that exist, and no movement tears a bird apart', () => {
  for (const [name, { near, matrices }] of Object.entries(flock.kinds)) {
    const { width, height, data } = matrices.image;
    const { position, bones } = near.attributes;
    const corner = new THREE.Vector3();
    const row = (frame, bone, r) => new THREE.Vector4(...[0, 1, 2, 3].map((i) => THREE.DataUtils.fromHalfFloat(data[(frame * width + bone * 3 + r) * 4 + i])));
    for (const clip of Object.values(flock.clips)) {
      assert.ok(clip.from + clip.frames <= height);
      const frame = clip.from + (clip.frames >> 1);
      for (let i = 0; i < position.count; i += 23) {
        const bone = bones.getX(i);
        assert.ok(bone < width / 3);
        corner.fromBufferAttribute(position, i);
        const spot = [0, 1, 2].map((r) => { const m = row(frame, bone, r); return m.x * corner.x + m.y * corner.y + m.z * corner.z + m.w; });
        assert.ok(Math.hypot(...spot) < 1.3, `${name} ${spot}`);
      }
    }
  }
});

test('a pose lies between two pictures of a movement and goes round without a jump', () => {
  const { Fly } = flock.clips;
  assert.deepEqual(poseAt(Fly, 0), { from: Fly.from, to: Fly.from + 1, share: 0 });
  const last = poseAt(Fly, Fly.seconds * (1 - 0.5 / Fly.frames));
  assert.deepEqual([last.from, last.to], [Fly.from + Fly.frames - 1, Fly.from]);
  assert.ok(Math.abs(last.share - 0.5) < 1e-6);
  assert.ok(Math.abs(poseAt(Fly, Fly.seconds * 3.25).from - (Fly.from + Fly.frames / 4)) <= 1);
});

test('near parrots are drawn finely, far ones simply, and the rest not at all', () => {
  const scene = new THREE.Scene();
  const view = createParrotView(scene, flock, 4);
  const bird = (kind, x) => ({ kind, position: new THREE.Vector3(x, 0, 0), turn: new THREE.Quaternion(), size: 1, pose: poseAt(flock.clips.Idle, 0) });
  view.draw([bird('macaw', 3), bird('macaw', NEAR + 5), bird('macaw', NEAR + 9), bird('lorikeet', 2)], new THREE.Vector3());
  const drawn = scene.children.filter((mesh) => mesh.visible).map((mesh) => [mesh.name, mesh.count]);
  assert.deepEqual(drawn, [['macaw near', 1], ['macaw far', 2], ['lorikeet near', 1]]);
  view.draw([], new THREE.Vector3());
  assert.ok(scene.children.every((mesh) => !mesh.visible));
});

test('from one movement to the next there is no jump', () => {
  const { clips } = flock;
  const bird = { clip: 'Idle', clipTime: 0 };
  animate(bird, clips, 1 / 60);
  Object.assign(bird, { clip: 'Fly', clipTime: 0 });
  animate(bird, clips, 1 / 60);
  assert.ok(bird.pose.from < clips.Idle.frames && bird.pose.share < 0.2, 'still almost as it sat');
  for (let i = 0; i < 20; i++) animate(bird, clips, 1 / 60);
  assert.ok(bird.pose.from >= clips.Fly.from);
});
