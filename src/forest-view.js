// Draws everything in the forest that sleeps: fine copies nearby, simple ones far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { thinCrown, DARK_KINDS } from './dark-trees.js';
import { createShapeGeometry, materialOf } from './shapes.js';
import { drawnScale, markSurface } from './surface.js';
import { farCrown } from './tree-kinds.js';
import { looks } from './trees.js';

const NEAR = 60; // metres; further away trunks are simple, and trees throw no shadow
const SHADOW_REACH = 55; // things behind the camera can still throw a shadow into the picture
const STONE_SEEN = 130; // metres for each metre of its size
const STONE_SIMPLE = 9; // metres for each metre of its size; further away it has few sides
const STONE_NEAR = 8; // metres; up to here even the smallest is fine
const KEEP = { way: 2, turn: Math.cos(0.045), zoom: 0.02 }; // so far she may go, look aside or see wider before the lists are made anew
const SPARE = 0.08; // for each metre away: so much more is in the lists than she sees, for the same reason
const FADE = 0.2; // the last part of that way, where a stone shrinks into the ground

// All parts of a tree or stone that share a material, as one geometry. Their colours are in the corners.
function wholeGeometry(parts) {
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const still = new THREE.Quaternion();
  const size = new THREE.Vector3();
  return mergeGeometries(parts.map(({ shape, position, scale, color: paint, matter, leaf: isLeaf, turn: own = still }) => {
    const geometry = createShapeGeometry(shape, true);
    drawnScale(scale, isLeaf, size);
    if (materialOf(shape) === 'solid') markSurface(geometry, size, matter);
    geometry.applyMatrix4(matrix.compose(position, own, size));
    color.set(paint);
    const { color: colors, leaf, uv } = geometry.attributes;
    for (let i = 0; i < colors.count; i++) {
      colors.setXYZ(i, color.r, color.g, color.b);
      leaf?.setXY(i, leaf.getX(i) * scale.x, leaf.getY(i) * scale.y);
    }
    if (uv && materialOf(shape) === 'solid') geometry.deleteAttribute('uv');
    return geometry;
  }));
}

// A stone from the pack has its own simple shape for far away.
function stoneGeometry(shape, { parts: [{ matter, color }], sink }) {
  const geometry = markSurface(shape.clone().translate(0, -sink, 0), undefined, matter);
  const grey = new THREE.Color(color).toArray();
  return geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geometry.attributes.position.count }, () => grey).flat(), 3));
}

// From far away a trunk is one simple pole.
function poleGeometry(logs) {
  const parts = logs.filter((p) => p.shape === 'trunk');
  const high = parts.at(-1).position.y + 0.35;
  const wide = parts[0].scale.x;
  const geometry = new THREE.CylinderGeometry(wide * 0.25, wide * 0.5, high, 5, 1, true).translate(0, high / 2, 0).toNonIndexed();
  geometry.deleteAttribute('uv');
  const color = new THREE.Color(logs[0].color);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function createForestView(scene, sites, materials) {
  const lists = {}; // look → { near: meshes, far: meshes }
  const frustum = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  const ball = new THREE.Sphere();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);

  const count = {};
  for (const { look } of sites) count[look] = (count[look] ?? 0) + 1;

  function createMesh(geometry, material, limit, hasShadow) {
    const mesh = new THREE.InstancedMesh(geometry, material, limit);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.customDepthMaterial = material.shadow;
    mesh.castShadow = hasShadow;
    mesh.receiveShadow = hasShadow && material !== materials.leaves;
    scene.add(mesh);
    return mesh;
  }
  for (const [look, amount] of Object.entries(count)) {
    const { parts, isStone, whole } = looks[look];
    if (whole) {
      lists[look] = { near: [createMesh(stoneGeometry(whole.near, looks[look]), materials.solid, amount, true)], far: [createMesh(stoneGeometry(whole.far, looks[look]), materials.solid, amount, true)], isStone: true };
      continue;
    }
    const isCrown = ({ shape }) => materialOf(shape) !== 'solid';
    const logs = parts.filter((p) => !isCrown(p));
    // A crown can have parts of several materials, and each material needs its own call.
    const crowns = Object.entries(Object.groupBy(parts.filter(isCrown), ({ shape }) => materialOf(shape)));
    const { seen } = looks[look];
    const fine = (mesh) => createMesh(wholeGeometry(mesh[1]), materials[mesh[0]], amount, !seen); // the small ones throw no shadow
    const near = logs.length > 0 ? [createMesh(wholeGeometry(logs), materials.solid, amount, !seen)] : [];
    const thin = (leaves) => (look in DARK_KINDS ? thinCrown(leaves) : farCrown(leaves));
    lists[look] = isStone ? { near } : {
      near: [...near, ...crowns.map(fine)],
      far: seen ? undefined : [createMesh(poleGeometry(logs), materials.solid, amount, false), ...crowns.map(([name, leaves]) => createMesh(wholeGeometry(thin(leaves)), materials[name], amount, false))],
    };
  }

  for (const site of sites) {
    const { x, y, z, size, angle, stretch, tint } = site;
    const scale = stretch ? stretch.clone().multiplyScalar(size) : new THREE.Vector3(size, size, size);
    site.matrix = new Float32Array(matrix.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, angle), scale).elements);
    site.color = tint.toArray();
    site.seen = looks[site.look].isStone ? site.size * STONE_SEEN : looks[site.look].seen ?? Infinity;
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

  // Making the lists costs more than drawing them, so they are kept while they are still right.
  const madeFor = { eyes: new THREE.Vector3(Infinity, 0, 0), way: new THREE.Vector3(), zoom: 1 };
  const wasAwake = new Uint8Array(sites.length);
  const way = new THREE.Vector3();
  function areStillRight(camera) {
    let hasChanged = false;
    for (let i = 0; i < sites.length; i++) {
      const isAwake = sites[i].isAwake ? 1 : 0;
      if (wasAwake[i] !== isAwake) hasChanged = true;
      wasAwake[i] = isAwake;
    }
    way.setFromMatrixColumn(camera.matrixWorld, 2);
    const zoom = camera.projectionMatrix.elements[5];
    if (!hasChanged && camera.position.distanceTo(madeFor.eyes) < KEEP.way && way.dot(madeFor.way) > KEEP.turn && Math.abs(zoom / madeFor.zoom - 1) < KEEP.zoom) return true;
    madeFor.eyes.copy(camera.position);
    madeFor.way.copy(way);
    madeFor.zoom = zoom;
    return false;
  }

  return {
    draw(camera) {
      if (areStillRight(camera)) return;
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const eyes = camera.position;
      const meshes = Object.values(lists).flatMap(({ near, far = [] }) => [...near, ...far]);
      for (const mesh of meshes) mesh.count = 0;
      for (const site of sites) {
        if (site.isAwake) continue;
        const distance = Math.hypot(site.x - eyes.x, site.z - eyes.z);
        if (distance > site.seen) continue;
        if (distance > SHADOW_REACH) {
          ball.center.set(site.x, site.y + site.height / 2, site.z);
          ball.radius = Math.max(site.height / 2, site.reach) + KEEP.way + distance * SPARE;
          if (!frustum.intersectsSphere(ball)) continue;
        }
        const list = lists[site.look];
        const isNear = !list.far || distance < (list.isStone ? STONE_NEAR + STONE_SIMPLE * site.size : NEAR);
        const share = Math.min(1, (site.seen - distance) / (site.seen * FADE));
        for (const mesh of isNear ? list.near : list.far) put(mesh, site, site.seen < Infinity ? share : 1);
      }
      meshes.forEach(sendToChip);
    },
  };
}
