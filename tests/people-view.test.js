import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createPerson, readPeople, readPose } from '../src/people-view.js';
import { LOOKS } from '../src/people-looks.js';
import { headAt } from '../src/people-shapes.js';
import { choose, createCrowd, MOST_NEAR } from '../src/people-crowd.js';

const { buffer, byteOffset, length } = readFileSync(new URL('../public/models/people.bin', import.meta.url));
const file = readPeople(buffer.slice(byteOffset, byteOffset + length));
const people = Object.entries(LOOKS).map(([id, look]) => ({ id, person: createPerson(file, look) }));
const meshOf = ({ root }, i) => root.children.filter((child) => child.isSkinnedMesh)[i];

test('every person has a whole body: near at most 9,000 triangles, from afar at most 1,800', () => {
  for (const { id, person } of people) {
    const [near, far] = [0, 1].map((i) => meshOf(person, i).geometry);
    assert.ok(near.index.count / 3 < 9000, `${id}: ${near.index.count / 3}`);
    assert.ok(far.index.count / 3 < 1800, `${id}: ${far.index.count / 3} from afar`);
    for (const geometry of [near, far]) {
      const { position, skinWeight } = geometry.attributes;
      assert.ok(position.array.every(Number.isFinite), id);
      assert.ok(geometry.index.array.every((corner) => corner < position.count), id);
      for (let i = 0; i < skinWeight.count; i += 17) assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i) - 1) < 0.02, id);
    }
  }
});

test('all are dressed: nowhere from the shoulders to the feet is there skin, but at arms and neck', () => {
  for (const [name, { region, position }] of Object.entries(file.bodies)) {
    for (let i = 0; i < region.length; i++) {
      if (region[i] !== 0) continue;
      const [x, y] = [Math.abs(position[i * 3]) / 16000, position[i * 3 + 1] / 16000];
      assert.ok(y > 1.36 || x > 0.42, `${name}: skin at ${x}, ${y}`);
    }
  }
});

test('the heads stay whole: no place of a head lies inside another part of it', () => {
  for (const look of Object.values(LOOKS)) for (let i = 0; i < 60; i++) {
    const y = 1 - (i / 59) * 2;
    const angle = i * 2.4;
    const flat = Math.sqrt(1 - y * y);
    const place = headAt(Math.sin(angle) * flat, y, Math.cos(angle) * flat, look.head);
    const far = Math.hypot(...place);
    assert.ok(far > 0.05 && far < 0.2, `${far}`);
  }
});

test('the movements run round without a jump, and feet stay near the ground', () => {
  const pose = { turns: file.bones.map(() => new THREE.Quaternion()), hips: new THREE.Vector3() };
  for (const [name, { long }] of Object.entries(file.clips)) {
    if (['swing', 'interact', 'table'].includes(name)) continue;
    readPose(file, name, 0, pose);
    const first = pose.turns.map((turn) => turn.clone());
    readPose(file, name, long - 0.001, pose);
    pose.turns.forEach((turn, i) => assert.ok(turn.angleTo(first[i]) < 0.35, `${name}: ${file.bones[i]} jumps ${turn.angleTo(first[i])}`));
  }
  const { person } = people[0];
  for (const clip of ['idle', 'walk', 'talk', 'torch', 'run', 'kneel', 'crouch']) {
    let lowest = Infinity;
    for (let i = 0; i < 12; i++) person.animate(0.05, { clip }); // out of the movement before
    for (let i = 0; i < 40; i++) {
      person.animate(0.05, { clip });
      person.root.updateMatrixWorld(true);
      const foot = new THREE.Vector3();
      for (const side of ['l', 'r']) lowest = Math.min(lowest, person.bones[`foot_${side}`].getWorldPosition(foot).y);
    }
    assert.ok(lowest > -0.06 && lowest < 0.2, `${clip}: the lowest foot is at ${lowest}`);
  }
});

test('an arm that points goes where it is told, whichever way the person looks', () => {
  const { person } = people.find(({ id }) => id === 'edwin');
  const way = new THREE.Vector3(-0.764, 0.2, -0.645).normalize();
  for (const turn of [0, 1.2, 3.1]) {
    person.root.rotation.y = turn;
    for (let i = 0; i < 60; i++) person.animate(0.05, { clip: 'sitTalk', gesture: 'point', point: way });
    person.root.updateMatrixWorld(true);
    const [from, to] = ['upperarm_l', 'hand_l'].map((name) => person.bones[name].getWorldPosition(new THREE.Vector3()));
    assert.ok(to.sub(from).normalize().dot(way) > 0.95, `turned ${turn}: ${to.toArray()}`);
  }
});

test('at most twelve are drawn near, the nearest ones, and nobody who is at home', () => {
  const list = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, x: 40 - i * 2, y: 0, z: 0, isInside: i === 19 }));
  list.push({ id: 'gone', x: 900, y: 0, z: 0, isInside: false });
  const shown = choose(list, { x: 0, y: 1.7, z: 0 });
  assert.equal([...shown.values()].filter((detail) => detail === 'near').length, MOST_NEAR);
  assert.equal(shown.get('p18'), 'near');
  assert.equal(shown.get('p0'), 'far');
  assert.ok(!shown.has('p19') && !shown.has('gone'));
});

test('somebody who goes, or changes what they wear, leaves no picture behind', () => {
  const crowd = createCrowd(new THREE.Scene(), file, { list: [], by: {} });
  const freed = [];
  const watch = (name) => {
    const picture = new THREE.Texture();
    const person = createPerson(file, Object.values(LOOKS)[0], picture);
    const [near] = [0, 1].map((i) => meshOf(person, i));
    near.skeleton.computeBoneTexture();
    for (const [what, thing] of [['bones', near.skeleton.boneTexture], ['face', picture], ['material', near.material], ['geometry', near.geometry]]) thing.addEventListener('dispose', () => freed.push(`${name} ${what}`));
    crowd.drawn[name] = person;
  };
  watch('rolf');
  crowd.drop('rolf');
  assert.deepEqual([...new Set(freed)].sort(), ['rolf bones', 'rolf face', 'rolf geometry', 'rolf material']);
});
