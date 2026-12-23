// Draws everything in the forest that sleeps: fine copies nearby, simple ones far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createShapeGeometry } from './shapes.js';
import { looks } from './trees.js';

const NEAR = 75; // metres; further away the simple shape is drawn
const SHADOW_REACH = 55; // things behind the camera can still throw a shadow into the picture
const STONE_SEEN = 130; // metres for each metre of its size
const FADE = 0.2; // the last part of that way, where a stone shrinks into the ground

// One geometry for a whole tree or stone. Its colours are in the corners.
function wholeGeometry({ parts, isStone }, isFar) {
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const still = new THREE.Quaternion();
  const geometries = [];
  function add(geometry, position, scale, hex) {
    geometry.applyMatrix4(matrix.compose(position, still, scale));
    color.set(hex);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.deleteAttribute('uv');
    geometries.push(geometry);
  }
  for (const { shape, position, scale, color: hex, leaf } of parts) {
    if (isFar && !isStone && !leaf) continue;
    const geometry = isFar && leaf ? new THREE.IcosahedronGeometry(0.5, 0) : createShapeGeometry(shape, true);
    add(geometry, position, scale, hex);
  }
  if (isFar && !isStone) {
    const logs = parts.filter((p) => !p.leaf);
    const top = logs.at(-1);
    const high = top.position.y + 0.4;
    add(new THREE.CylinderGeometry(0.3, 0.5, 1, 5).toNonIndexed(), new THREE.Vector3(0, high / 2, 0), new THREE.Vector3(logs[0].scale.x, high, logs[0].scale.x), logs[0].color);
  }
  return mergeGeometries(geometries);
}

export function createForestView(scene, sites, createMaterial) {
  const material = createMaterial();
  const lists = {}; // look → { near, far }
  const frustum = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);

  const count = {};
  for (const { look } of sites) count[look] = (count[look] ?? 0) + 1;

  function createMesh(geometry, limit, hasShadow) {
    const mesh = new THREE.InstancedMesh(geometry, material, limit);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = hasShadow;
    mesh.receiveShadow = hasShadow;
    scene.add(mesh);
    return mesh;
  }
  for (const [look, amount] of Object.entries(count)) {
    const near = createMesh(wholeGeometry(looks[look], false), amount, true);
    lists[look] = { near, far: looks[look].isStone ? near : createMesh(wholeGeometry(looks[look], true), amount, false) };
  }

  for (const site of sites) {
    const { x, y, z, size, angle, stretch, tint } = site;
    const scale = stretch ? stretch.clone().multiplyScalar(size) : new THREE.Vector3(size, size, size);
    site.matrix = new Float32Array(matrix.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, angle), scale).elements);
    site.color = tint.toArray();
    site.seen = looks[site.look].isStone ? site.size * STONE_SEEN : Infinity;
  }

  function put(mesh, site, share) {
    const at = mesh.count++;
    const { array } = mesh.instanceMatrix;
    array.set(site.matrix, at * 16);
    if (share < 1) for (let i = 0; i < 11; i++) array[at * 16 + i] *= share;
    mesh.instanceColor.array.set(site.color, at * 3);
  }

  function sendToChip(mesh) {
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
      attribute.needsUpdate = mesh.count > 0;
    }
  }

  return {
    draw(camera) {
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const eyes = camera.position;
      for (const { near, far } of Object.values(lists)) near.count = far.count = 0;
      for (const site of sites) {
        if (site.isAwake) continue;
        const distance = Math.hypot(site.x - eyes.x, site.z - eyes.z);
        if (distance > site.seen) continue;
        if (distance > SHADOW_REACH) {
          ball.center.set(site.x, site.y + site.height / 2, site.z);
          ball.radius = Math.max(site.height / 2, site.reach);
          if (!frustum.intersectsSphere(ball)) continue;
        }
        const list = lists[site.look];
        put(distance < NEAR ? list.near : list.far, site, Math.min(1, (site.seen - distance) / (site.seen * FADE)));
      }
      for (const { near, far } of Object.values(lists)) {
        sendToChip(near);
        if (far !== near) sendToChip(far);
      }
    },
  };
}
