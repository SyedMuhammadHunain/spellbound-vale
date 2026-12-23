// The forest on the mountains at the edge. It is only looked at: each tree is a few triangles and stays as it is.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chance, groundHeight, noise, smooth, WALK_RADIUS } from './ground.js';
import { edgeAt, FAR_FALL } from './mountains.js';
import { createPaint, weathered } from './paint.js';

const FROM = WALK_RADIUS + 28; // where the trees end that she can reach
const TO = 800;
const CELL = 8.2; // metres; at most one tree in each
const HIGHEST = 66; // metres; above is bare rock
const SECTORS = 14; // each is drawn alone, so that those behind her cost nothing
const GREENS = { true: ['#2f7d5c', '#37895a', '#2a7060', '#429455'], false: ['#5fa845', '#72b84a', '#4f9a45', '#86bf4c'] }; // pines and others

// Where they stand: { x, y, z, size, isPine, color }
export function farTrees() {
  const trees = [];
  const cells = Math.ceil(TO / CELL);
  for (let i = -cells; i <= cells; i++) {
    for (let j = -cells; j <= cells; j++) {
      const [x, z] = [(i + chance(i, j, 210)) * CELL, (j + chance(i, j, 211)) * CELL];
      const far = Math.hypot(x, z);
      if (far < FROM || far > TO) continue;
      const share = smooth((far - FROM) / 30) * smooth(noise(x / 45, z / 45, 212) * 2.5 + 1.3) * (1 - 0.6 * smooth((far - 640) / 120));
      if (chance(i, j, 213) > share) continue;
      const height = edgeAt(x, z).height + noise(x / 18, z / 18, 214) * 10;
      if (height < 3 || height > HIGHEST) continue;
      const steep = Math.hypot(groundHeight(x + 4, z) - groundHeight(x - 4, z), groundHeight(x, z + 4) - groundHeight(x, z - 4)) / 8;
      if (steep > 1.1 || Math.hypot(x - FAR_FALL.x(-5), z - FAR_FALL.z(-5)) < 13) continue; // none in the far waterfall
      const isPine = chance(i, j, 215) < 0.25 + height / 60;
      trees.push({ x, y: groundHeight(x, z) - 1 - steep, z, size: 0.75 + 0.6 * chance(i, j, 216), isPine, color: GREENS[isPine][Math.floor(chance(i, j, 217) * 4)] });
    }
  }
  return trees;
}

// Dark below, light on top
function shaded(parts) {
  const geometry = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));
  const { position } = geometry.attributes;
  const tones = Array.from({ length: position.count }, (_, i) => 0.62 + 0.55 * smooth((position.getY(i) - 1) / 9));
  return geometry.setAttribute('color', new THREE.Float32BufferAttribute(tones.flatMap((tone) => [tone, tone, tone]), 3));
}
const cone = (wide, high, y) => new THREE.ConeGeometry(wide, high, 6, 1, true).translate(0, y, 0);
const pine = () => shaded([cone(3.3, 6, 4), cone(2.4, 5.5, 8)]);
const heap = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
const round = () => shaded([heap(3.4, 1.2, 4.4, 0.6), heap(3, -1.6, 6, -0.5)]);

export function createFarForest() {
  const forest = new THREE.Group();
  const material = createPaint({ vertexColors: true });
  material.onBeforeCompile = (shader) => weathered(shader);
  const lists = Map.groupBy(farTrees(), ({ x, z, isPine }) => `${Math.floor((Math.atan2(z, x) / Math.PI + 1) * 0.4999 * SECTORS)} ${isPine}`);
  const geometries = { true: pine(), false: round() };
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const turn = new THREE.Quaternion();
  for (const list of lists.values()) {
    const mesh = new THREE.InstancedMesh(geometries[list[0].isPine], material, list.length);
    list.forEach(({ x, y, z, size, color: green }, i) => {
      turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, x);
      mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(size, size, size)));
      mesh.setColorAt(i, color.set(green));
    });
    mesh.computeBoundingSphere();
    forest.add(mesh);
  }
  return forest;
}
