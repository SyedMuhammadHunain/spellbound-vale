// A small model is made into a file by the tool and worn by a shape. raja.bin is read by the same reader.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import * as THREE from 'three';
import { createActorShape, loadActor, readActor } from '../src/actor.js';
import { makeActor } from '../tools/make-actor.js';

const dir = mkdtempSync(path.join(tmpdir(), 'actor-'));
after(() => rmSync(dir, { recursive: true, force: true }));

// Two bones one above the other (hips at 1 m, head at 2 m), a triangle on each, and a movement:
// the head turns a quarter about z while the hips rise by half a metre.
function model(high = 1) {
  const q = Math.SQRT1_2;
  const lists = {
    position: ['VEC3', Float32Array, [0, 0, 0, 0.5, 0, 0, 0, high, 0, 0, 2 * high, 0, 0.5, 2 * high, 0, 0, 2.5 * high, 0]],
    joints: ['VEC4', Uint8Array, [0, 1, 2, 3, 4, 5].flatMap((i) => [i < 3 ? 0 : 1, 0, 0, 0])],
    weights: ['VEC4', Float32Array, [0, 1, 2, 3, 4, 5].flatMap(() => [1, 0, 0, 0])],
    index: ['SCALAR', Uint16Array, [0, 1, 2, 3, 4, 5]],
    binds: ['MAT4', Float32Array, [1, 2].flatMap((y) => new THREE.Matrix4().makeTranslation(0, -y * high, 0).toArray())],
    times: ['SCALAR', Float32Array, [0, 1]],
    turns: ['VEC4', Float32Array, [0, 0, 0, 1, 0, 0, q, q]],
    hips: ['VEC3', Float32Array, [0, high, 0, 0, 1.5 * high, 0]],
  };
  const sizes = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 };
  const chunks = [];
  const [accessors, views] = [[], []];
  let at = 0;
  for (const [type, Type, values] of Object.values(lists)) {
    const bytes = Buffer.from(new Type(values).buffer);
    views.push({ buffer: 0, byteOffset: at, byteLength: bytes.length });
    accessors.push({ bufferView: views.length - 1, type, count: values.length / sizes[type], componentType: { Float32Array: 5126, Uint8Array: 5121, Uint16Array: 5123 }[Type.name] });
    const padded = Buffer.alloc(Math.ceil(bytes.length / 4) * 4);
    bytes.copy(padded);
    chunks.push(padded);
    at += padded.length;
  }
  const n = Object.fromEntries(Object.keys(lists).map((name, i) => [name, i]));
  const gltf = {
    asset: { version: '2.0' },
    buffers: [{ byteLength: at, uri: `data:application/octet-stream;base64,${Buffer.concat(chunks).toString('base64')}` }],
    bufferViews: views, accessors,
    nodes: [{ name: 'hips', translation: [0, high, 0], children: [1] }, { name: 'head', translation: [0, high, 0] }, { mesh: 0, skin: 0 }],
    skins: [{ joints: [0, 1], inverseBindMatrices: n.binds }],
    meshes: [{ name: 'body', primitives: [{ attributes: { POSITION: n.position, JOINTS_0: n.joints, WEIGHTS_0: n.weights }, indices: n.index }] }],
    animations: [{
      name: 'nod',
      channels: [{ sampler: 0, target: { node: 1, path: 'rotation' } }, { sampler: 1, target: { node: 0, path: 'translation' } }],
      samplers: [{ input: n.times, output: n.turns }, { input: n.times, output: n.hips }],
    }],
  };
  const file = path.join(dir, `model${high}.gltf`);
  writeFileSync(file, JSON.stringify(gltf));
  return file;
}

async function made(high = 1) {
  const { file } = await makeActor({ parts: [{ file: model(high), region: (c) => (c.share(/head/) > 0.5 ? 1 : 0) }] });
  return readActor(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
}

test('the tool makes a file with the bones, movements and colour regions of a model', async () => {
  const file = await made();
  assert.deepEqual(file.bones, ['hips', 'head']);
  assert.deepEqual(file.parents, [-1, 0]);
  assert.deepEqual(file.joints, [[0, 1, 0], [0, 2, 0]]);
  assert.equal(file.clips.nod.long, 1);
  assert.equal(file.index.length, 6);
  assert.deepEqual([...file.region], [0, 0, 0, 1, 1, 1]);
});

test('a big model keeps its size', async () => {
  const file = await made(8);
  assert.ok(Math.abs(Math.max(...file.position) / file.unit - 20) < 0.01);
});

test('a shape moves with the movement, softly from one to the next, and takes colours', async () => {
  const file = await made();
  const scene = new THREE.Scene();
  const shape = createActorShape(scene, file, { id: 't1', size: 2, colors: ['#ff0000', '#0000ff'] });
  const at = new THREE.Vector3(5, 0, 5);
  const head = new THREE.Vector3();
  shape.update(1 / 60, { at, clip: 'nod', time: 0 });
  assert.ok(shape.jointAt('head', head).distanceTo(new THREE.Vector3(5, 4, 5)) < 0.01, 'twice as big, at its place');
  shape.update(1 / 60, { at, clip: 'nod', time: 1, loops: false });
  assert.ok(Math.abs(shape.jointAt('head', head).y - 5) < 0.01, 'the hips rose');
  const color = shape.mesh.geometry.attributes.color;
  assert.deepEqual([color.getX(0), color.getZ(0), color.getX(3), color.getZ(3)], [1, 0, 0, 1]);
  shape.dispose();
  assert.equal(scene.children.length, 0);
});

test('a worn piece follows its bone and breaks off once', async () => {
  const file = await made();
  const shape = createActorShape(new THREE.Scene(), file, {
    id: 't2', pieces: [{ name: 'crown', bone: 'head', geometry: new THREE.BoxGeometry(0.4, 0.2, 0.4).translate(0, 2.3, 0), color: '#ffcc00' }],
  });
  const at = new THREE.Vector3();
  shape.update(1 / 60, { at, clip: 'nod', time: 0 });
  const [crown] = shape.pieces;
  assert.ok(crown.worn && Math.abs(crown.position.y - 2.3) < 0.01);
  shape.update(1 / 60, { at, clip: 'nod', time: 1, loops: false });
  assert.ok(crown.position.x > 0.2, 'the head turned, and facing 0 the body looks along -z');
  assert.equal(shape.breakOff('crown', new THREE.Vector3(0, 3, 0)).length, 1);
  assert.ok(crown.state === 'loose' && !crown.worn && !shape.has('crown'));
  assert.equal(shape.breakOff('crown', new THREE.Vector3()).length, 0);
});

test('raja.bin is read by the same reader and moves', async () => {
  const file = await loadActor('/models/raja.bin');
  assert.equal(file.unit, 16000);
  const shape = createActorShape(new THREE.Scene(), file, { id: 't3' });
  for (const clip of Object.keys(file.clips)) shape.update(1 / 60, { at: new THREE.Vector3(), clip, time: 0.5 });
  assert.ok(shape.height > 1.6 && shape.height < 2, `${shape.height}`);
  assert.ok(readFileSync('public/models/raja.bin').length > 0);
});

test('a movement that the model lacks is refused', async () => {
  await assert.rejects(makeActor({ parts: [{ file: model() }], clips: { x: 'missing' } }), /no movement/);
});
