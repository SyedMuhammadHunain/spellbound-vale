// Draws the parrots. Their movements are kept as pictures of all bones, one row for each moment, which the
// graphics card reads; so all parrots of one kind are drawn at once. public/models/LICENSE.txt says who made them.
import * as THREE from 'three';
import { createPaint } from './paint.js';

const BLEND = 0.18; // seconds from one movement to the next
export const NEAR = 22; // metres; farther away they are drawn with fewer triangles

// The file: length of the list of contents, the list, and then all numbers one after the other.
export function readParrots(buffer) {
  const start = 4 + new DataView(buffer).getUint32(0, true);
  const { clips, kinds, frames } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, start - 4)));
  const list = (Type, at, count) => new Type(buffer, start + at, count);

  function shape({ vertices, triangles, position, normal, color, bones, index }) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(list(Int16Array, position, vertices * 4), 4, true));
    geometry.setAttribute('normal', new THREE.BufferAttribute(list(Int8Array, normal, vertices * 4), 4, true));
    geometry.setAttribute('color', new THREE.BufferAttribute(list(Uint8Array, color, vertices * 4), 4, true));
    geometry.setAttribute('bones', new THREE.BufferAttribute(list(Uint8Array, bones, vertices * 4), 4)); // two bones and the weight of the first
    geometry.setIndex(new THREE.BufferAttribute(list(Uint16Array, index, triangles * 3), 1));
    return geometry;
  }
  const read = ({ near, far, boneCount, matrices }) => {
    const width = boneCount * 3; // three rows for each bone
    const texture = new THREE.DataTexture(list(Uint16Array, matrices, width * frames * 4), width, frames, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.needsUpdate = true;
    return { near: shape(near), far: shape(far), matrices: texture };
  };
  return { clips, kinds: Object.fromEntries(Object.entries(kinds).map(([name, kind]) => [name, read(kind)])) };
}

// Where a movement is after some seconds: between two of its pictures.
export function poseAt({ from, frames, seconds }, time) {
  const at = ((time / seconds) % 1) * frames;
  const frame = Math.min(frames - 1, Math.floor(at));
  return { from: from + frame, to: from + ((frame + 1) % frames), share: at - frame };
}

// Gives a bird its pose. When its movement changes, it goes over softly from the last picture.
export function animate(bird, clips, dt) {
  const next = poseAt(clips[bird.clip], bird.clipTime);
  if (bird.shown !== bird.clip) {
    bird.last = bird.pose ? (bird.pose.share < 0.5 ? bird.pose.from : bird.pose.to) : next.from;
    bird.blend = bird.shown ? 0 : 1;
    bird.shown = bird.clip;
  }
  bird.blend = Math.min(1, bird.blend + dt / BLEND);
  bird.pose = bird.blend < 1 ? { from: bird.last, to: next.from, share: bird.blend } : next;
}

const HEAD = `
  attribute vec4 bones;
  attribute vec3 pose; // two rows of the picture, and how far it is on the way to the second
  uniform sampler2D matrices;
  vec4 boneRow(float bone, int row) {
    int x = int(bone) * 3 + row;
    return mix(texelFetch(matrices, ivec2(x, int(pose.x)), 0), texelFetch(matrices, ivec2(x, int(pose.y)), 0), pose.z);
  }
  vec4 birdRow(int row) { return mix(boneRow(bones.y, row), boneRow(bones.x, row), bones.z / 255.0); }
`;

// Moves the corners of a material with the bones.
function moved(material, matrices) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.matrices = { value: matrices };
    shader.vertexShader = HEAD + shader.vertexShader
      .replace('void main() {', 'void main() {\n vec4 rows[3] = vec4[3](birdRow(0), birdRow(1), birdRow(2));')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(dot(rows[0].xyz, normal), dot(rows[1].xyz, normal), dot(rows[2].xyz, normal)) + vec3(0.0, 0.7, 0.0); // light feathers stay light below')
      .replace('#include <begin_vertex>', 'vec4 rest = vec4(position, 1.0); vec3 transformed = vec3(dot(rows[0], rest), dot(rows[1], rest), dot(rows[2], rest));');
  };
  material.customProgramCacheKey = () => 'parrot';
  return material;
}

export function createParrotView(scene, { kinds }, most) {
  const meshes = {};
  for (const [name, kind] of Object.entries(kinds)) {
    const paint = moved(createPaint({ vertexColors: true, side: THREE.DoubleSide }), kind.matrices);
    const shadow = moved(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), kind.matrices);
    meshes[name] = ['near', 'far'].map((distance) => {
      const mesh = new THREE.InstancedMesh(kind[distance], paint, most);
      mesh.geometry.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3));
      mesh.name = `${name} ${distance}`;
      mesh.customDepthMaterial = shadow;
      mesh.castShadow = true;
      mesh.frustumCulled = false; // they are never where the mesh is
      scene.add(mesh);
      return mesh;
    });
  }
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const all = Object.values(meshes).flat();

  return {
    // birds: a list of { kind, position, turn, size, pose }
    draw(birds, eyes) {
      for (const mesh of all) mesh.count = 0;
      for (const { kind, position, turn, size, pose } of birds) {
        const mesh = meshes[kind][position.distanceTo(eyes) < NEAR ? 0 : 1];
        const at = mesh.count++;
        mesh.setMatrixAt(at, matrix.compose(position, turn, scale.setScalar(size)));
        mesh.geometry.attributes.pose.setXYZ(at, pose.from, pose.to, pose.share);
      }
      for (const mesh of all) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.pose.needsUpdate = true;
      }
    },
  };
}
