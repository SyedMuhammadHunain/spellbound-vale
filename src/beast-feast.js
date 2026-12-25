// What is laid out when the old king has been stood before: low tables with bread and fruit, cushions, two tall banners
// with the sun, strings of ribbons and three fires. And the camp's floor: earth, woven rings and mats before the drums.
// Nothing here can be broken, so it is merged into a few drawings.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './ground.js';
import { ARENAS } from './beast-places.js';

const { PI, sin, cos } = Math;
const WOOD = '#7b4f30';
const RED = '#a5202f';
const GOLD = '#efb850';
const CREAM = '#f4e8cc';
const BLUE = '#506592';
const PLUM = '#6e2c5e';

// A shape in one colour, set down at its place
function piece(geometry, color, [x, y, z], turn = 0) {
  const made = geometry.index ? geometry.toNonIndexed() : geometry;
  made.deleteAttribute('uv');
  const tone = new THREE.Color(color);
  const count = made.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) tone.toArray(colors, i * 3);
  made.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return made.rotateY(turn).translate(x, y, z);
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const round = (top, bottom, high, sides = 12) => new THREE.CylinderGeometry(top, bottom, high, sides);
const ball = (r) => new THREE.IcosahedronGeometry(r, 0);
const solid = (parts, more = {}) => new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true, ...more }));

export function createFeast({ x, z } = ARENAS.court) {
  const g = groundHeight(x, z);
  const parts = [];
  const add = (geometry, color, at, turn) => parts.push(piece(geometry, color, [x + at[0], g + at[1], z + at[2]], turn));

  // three tables round the open side towards the palace
  for (const [tx, tz, long, turn] of [[0, 4.5, 7, 0], [-5.6, 0.6, 5, PI / 2], [5.6, 0.6, 5, PI / 2]]) {
    const along = (d) => [tx + cos(turn) * d, tz - sin(turn) * d];
    add(box(long, 0.14, 1.1), WOOD, [tx, 0.55, tz], turn);
    add(box(long * 0.98, 0.03, 0.5), RED, [tx, 0.64, tz], turn);
    for (const s of [-1, 1]) add(box(0.14, 0.55, 0.9), WOOD, [along(s * (long / 2 - 0.3))[0], 0.27, along(s * (long / 2 - 0.3))[1]], turn);
    for (let i = 0; i < long; i++) {
      const [dx, dz] = along(i - (long - 1) / 2);
      add(round(0.24, 0.15, 0.12), i % 2 ? GOLD : CREAM, [dx, 0.71, dz]);
      if (i % 3 === 0) add(ball(0.2), '#c98a4a', [dx, 0.84, dz]); // a loaf
      else for (let k = 0; k < 3; k++) add(ball(0.09), [RED, '#e06a2a', PLUM][(i + k) % 3], [dx + sin(k * 2.1) * 0.1, 0.83, dz + cos(k * 2.1) * 0.1]);
      for (const s of [-1, 1]) add(round(0.42, 0.46, 0.2, 10), [RED, BLUE, PLUM][(i + (s > 0 ? 1 : 0)) % 3], [dx + sin(turn) * s * 1.1, 0.1, dz + cos(turn) * s * 1.1]);
    }
  }
  // two banners with the sun
  for (const s of [-1, 1]) {
    add(round(0.11, 0.14, 6.4, 8), WOOD, [s * 7.6, 3.2, 4.5]);
    add(box(2, 0.12, 0.12), GOLD, [s * 7.6, 6.2, 4.4]);
    add(box(1.7, 3.6, 0.06), RED, [s * 7.6, 4.35, 4.3]);
    add(box(1.7, 0.25, 0.08), GOLD, [s * 7.6, 2.7, 4.3]);
    add(round(0.42, 0.42, 0.08, 16).rotateX(PI / 2), GOLD, [s * 7.6, 4.6, 4.24]);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      add(box(0.1, 0.34, 0.06).translate(0, 0.66, 0).rotateZ(a), GOLD, [s * 7.6, 4.6, 4.24]);
    }
  }
  // ribbons from banner to banner and down to two posts in front
  const lines = [[[-7.6, 6.2, 4.4], [7.6, 6.2, 4.4]], [[-7.6, 6.2, 4.4], [-7.6, 3, -5]], [[7.6, 6.2, 4.4], [7.6, 3, -5]]];
  for (const s of [-1, 1]) add(round(0.09, 0.11, 3, 8), WOOD, [s * 7.6, 1.5, -5]);
  for (const [a, b] of lines) {
    for (let i = 1; i < 24; i++) {
      const t = i / 24;
      const at = a.map((v, k) => v + (b[k] - v) * t - (k === 1 ? sin(t * PI) * 0.7 : 0));
      add(box(0.26, 0.42, 0.03), [BLUE, CREAM, PLUM, RED, GOLD][i % 5], at, Math.atan2(a[2] - b[2], b[0] - a[0]));
    }
  }
  const look = new THREE.Group();
  const table = solid(parts);
  table.castShadow = table.receiveShadow = true;
  look.add(table);

  // three fires in bronze bowls, their flames one drawing each, so that each flickers by itself
  const fires = [[0, -1], [-4.2, 4.6], [4.2, 4.6]].map(([fx, fz]) => {
    const flames = mergeGeometries([0, 1, 2].map((i) => piece(new THREE.ConeGeometry(0.34 - i * 0.08, 0.8 - i * 0.14, 6), ['#ff7a2a', '#ffb03a', '#ffe27a'][i], [sin(i * 2.4) * 0.07 * i, 0.4 + i * 0.05, cos(i * 2.4) * 0.07 * i], i)));
    const flame = new THREE.Mesh(flames, new THREE.MeshBasicMaterial({ vertexColors: true }));
    flame.position.set(x + fx, g + 0.5, z + fz);
    look.add(flame);
    parts.length = 0;
    return flame;
  });
  let age = 0;
  return {
    look,
    update(dt) {
      age += dt;
      fires.forEach((flame, i) => flame.scale.set(1 + 0.08 * sin(age * 9 + i), 1 + 0.18 * sin(age * 7 + i * 2) + 0.08 * sin(age * 17 + i), 1 + 0.08 * cos(age * 8 + i)));
    },
  };
}

export function createCampFloor({ x, z, radius }) {
  const g = groundHeight(x, z);
  const parts = [];
  const flat = (geometry, color, up, turn = 0, dx = 0, dz = 0) => parts.push(piece(geometry, color, [x + dx, g + up, z + dz], turn));
  const ring = (inner, outer, color, up = 0.04) => flat(new THREE.RingGeometry(inner, outer, 48).rotateX(-PI / 2), color, up);
  // woven rings in the colours of the wolves, and a star in the middle
  for (const [inner, outer, color] of [[0, 2.2, '#9a7a52'], [2.2, 2.6, BLUE], [2.6, 2.85, CREAM], [5.8, 6.1, CREAM], [6.1, 6.7, BLUE], [radius - 0.4, radius, '#7b5a3a']]) ring(inner, outer, color);
  for (let i = 0; i < 8; i++) flat(box(0.34, 0.02, 3.4), i % 2 ? CREAM : RED, 0.06, (i / 8) * PI, 0, 0);
  // mats before the drums, and trodden stones between
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    if (cos(a) < -0.86) continue;
    const r = radius - 1.4;
    flat(box(1.3, 0.03, 0.9), i % 2 ? RED : BLUE, 0.05, a, sin(a) * r, cos(a) * r);
    flat(box(1.3, 0.04, 0.1), CREAM, 0.06, a, sin(a) * (r + 0.3), cos(a) * (r + 0.3));
    flat(round(0.5, 0.55, 0.05, 7), '#b59a72', 0.03, i, sin(a + 0.22) * 4.3, cos(a + 0.22) * 4.3);
  }
  const look = new THREE.Group();
  const floor = solid(parts);
  floor.receiveShadow = true;
  look.add(floor);
  return { look, update() {} };
}
