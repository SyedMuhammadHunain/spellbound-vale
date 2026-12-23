// The mountains beyond the land. Nobody gets there, so they are drawn with few triangles and only looked at.
import * as THREE from 'three';
import { groundHeight, LAND_SIZE } from './ground.js';
import { groundColor, sides, TILE, tileIndex } from './land.js';
import { createPaint, weathered } from './paint.js';

const CELL = LAND_SIZE / 2 / TILE; // metres; the land in the middle is as wide as two tiles
const SKIRT = 12;
const COARSE_FROM = 900; // metres from her to the middle of a tile

function createTile(left, top, indexes, material) {
  const row = TILE + 1;
  const around = row + 2; // one more point on each side, for the slopes at the edge
  const heights = new Float32Array(around * around);
  for (let j = 0; j < around; j++) for (let i = 0; i < around; i++) heights[j * around + i] = groundHeight(left + (i - 1) * CELL, top + (j - 1) * CELL);
  const [position, normals, colors] = [[], [], []];
  const [normal, color] = [new THREE.Vector3(), new THREE.Color()];
  const add = (i, j, drop) => {
    const n = (j + 1) * around + i + 1;
    const [x, z] = [left + i * CELL, top + j * CELL];
    position.push(x, heights[n] - drop, z);
    normals.push(...normal.set(heights[n - 1] - heights[n + 1], 2 * CELL, heights[n - around] - heights[n + around]).normalize());
    colors.push(...groundColor(x, z, heights[n], color));
  };
  for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) add(i, j, 0);
  for (const side of sides()) for (let i = 0; i < row; i++) add(side(i) % row, Math.floor(side(i) / row), SKIRT);
  const geometries = indexes.map((index) => new THREE.BufferGeometry().setIndex(index));
  for (const [name, values] of Object.entries({ position, normal: normals, color: colors })) {
    const attribute = new THREE.Float32BufferAttribute(values, 3);
    for (const geometry of geometries) geometry.setAttribute(name, attribute);
  }
  const tile = new THREE.Mesh(geometries[0], material);
  tile.levels = geometries;
  geometries[0].computeBoundingSphere();
  geometries[1].boundingSphere = geometries[0].boundingSphere;
  return tile;
}

export function createFarLand() {
  const land = new THREE.Group();
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => weathered(shader);
  const indexes = [tileIndex(1), tileIndex(2)];
  const wide = TILE * CELL;
  for (let j = -2; j < 2; j++) {
    for (let i = -2; i < 2; i++) {
      const isLand = i >= -1 && i < 1 && j >= -1 && j < 1;
      if (!isLand) land.add(createTile(i * wide, j * wide, indexes, material));
    }
  }
  land.update = ({ x, z }) => {
    for (const tile of land.children) {
      const { center } = tile.geometry.boundingSphere;
      tile.geometry = tile.levels[Math.hypot(center.x - x, center.z - z) < COARSE_FROM ? 0 : 1];
    }
  };
  return land;
}
