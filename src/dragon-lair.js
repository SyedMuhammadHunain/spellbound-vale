// What makes the bare top his lair: broken spikes of rock round the rim, scorched rings and claw marks in the
// ground, old scales, ice and embers. All still, in three drawings; the middle stays open for the fight.
import * as THREE from 'three';
import { groundHeight } from './ground.js';

export const LAIR = { x: 130, z: 330, open: 20.5, far: 27 }; // nothing stands nearer the middle than `open`

// The same top in every game
function dice(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

export function createLair(add, floor = groundHeight) {
  const random = dice(77);
  const between = (a, b) => a + random() * (b - a);
  const solid = { position: [], color: [] };
  const marks = { position: [], color: [] };
  const glows = { position: [], color: [] };
  const color = new THREE.Color();
  const put = (into, point, tint, alpha) => {
    into.position.push(point.x, point.y, point.z);
    color.set(tint);
    into.color.push(color.r, color.g, color.b);
    if (alpha !== undefined) into.color.push(alpha);
  };
  const spot = (angle, far, lift = 0) => {
    const [x, z] = [LAIR.x + Math.cos(angle) * far, LAIR.z + Math.sin(angle) * far];
    return new THREE.Vector3(x, floor(x, z) + lift, z);
  };

  // a leaning, broken point: an uneven ring at the foot, one at the middle and a tip off to the side
  function spike(into, foot, wide, high, lean, dark, light) {
    const sides = 6;
    const turn = between(0, 6);
    const ring = (share, size) => Array.from({ length: sides }, (_, i) => {
      const a = turn + (i / sides) * Math.PI * 2;
      const r = wide * size * between(0.45, 1.45);
      return new THREE.Vector3(Math.cos(a) * r, high * share * between(0.9, 1.1), Math.sin(a) * r).add(foot).addScaledVector(lean, share * share);
    });
    const low = ring(-0.1, 1);
    const middle = ring(0.5, 0.58);
    const tip = new THREE.Vector3(0, high, 0).add(foot).add(lean);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      for (const [p, t] of [[low[i], dark], [middle[i], dark], [low[j], dark], [low[j], dark], [middle[i], dark], [middle[j], dark], [middle[i], dark], [tip, light], [middle[j], dark]]) put(into, p, t);
    }
  }

  // a splinter of glowing stone lying in the ground
  function ember(at, tint) {
    const turn = between(0, 7);
    const size = between(0.07, 0.2);
    for (const [a, r] of [[0, 1.8], [2.3, 0.6], [-2.3, 0.6]]) put(glows, new THREE.Vector3(at.x + Math.cos(turn + a) * size * r, at.y, at.z + Math.sin(turn + a) * size * r), tint);
  }

  // rock, in eight clumps with wide gaps between them
  for (let clump = 0; clump < 8; clump++) {
    const at = (clump / 8) * Math.PI * 2 + between(-0.15, 0.15);
    for (let i = 0; i < 6; i++) {
      const angle = at + between(-0.14, 0.14);
      const far = between(LAIR.open + 1.6, LAIR.far - 2);
      const high = i === 0 ? between(5, 8.5) : between(1, 3.5);
      const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(high * between(0.1, 0.45));
      spike(solid, spot(angle, far), high * between(0.16, 0.28), high, out, random() < 0.5 ? '#55506e' : '#6a6486', '#bdb8d2');
    }
    // ice between them
    for (let i = 0; i < 4; i++) {
      const angle = at + Math.PI / 8 + between(-0.12, 0.12);
      const high = between(0.6, 2.2);
      spike(solid, spot(angle, between(LAIR.open + 0.8, LAIR.open + 3)), high * 0.14, high, new THREE.Vector3(between(-0.5, 0.5), 0, between(-0.5, 0.5)), '#6fa8d8', '#e4f6ff');
    }
  }
  // old scales he has shed, lying as they fell
  for (let i = 0; i < 70; i++) {
    const middle = spot(between(0, 7), between(5, LAIR.open), 0.07);
    const turn = between(0, 7);
    const size = between(0.25, 0.85);
    const corner = (a, r, lift) => new THREE.Vector3(middle.x + Math.cos(turn + a) * size * r, middle.y + lift, middle.z + Math.sin(turn + a) * size * r);
    const [tip, left, back, right] = [corner(0, 1, 0.02), corner(1.9, 0.62, 0), corner(Math.PI, 0.55, between(0.05, 0.3)), corner(-1.9, 0.62, 0)];
    const tint = random() < 0.5 ? '#1d2a55' : '#2c2a5e';
    for (const [p, t] of [[tip, '#5468b0'], [left, tint], [back, tint], [tip, '#5468b0'], [back, tint], [right, tint]]) put(solid, p, t);
  }

  // flat marks, laid on the ground point by point
  const strip = (points, widths, tint, alphas) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const across = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
      const side = (p, w, s) => {
        const q = p.clone().addScaledVector(across, w * s);
        q.y = floor(q.x, q.z) + 0.09;
        return q;
      };
      const quad = [[side(a, widths[i], -1), alphas[i]], [side(a, widths[i], 1), alphas[i]], [side(b, widths[i + 1], -1), alphas[i + 1]], [side(b, widths[i + 1], -1), alphas[i + 1]], [side(a, widths[i], 1), alphas[i]], [side(b, widths[i + 1], 1), alphas[i + 1]]];
      for (const [p, alpha] of quad) put(marks, p, tint, alpha);
    }
  };
  // scorched rings, where his lightning struck before: ragged, broken here and there, with soot in the middle
  for (const [angle, far, radius] of [[0.4, 11, 3.4], [2.3, 14, 2.6], [3.9, 8, 2.2], [5.3, 15, 3]]) {
    const middle = spot(angle, far);
    const at = (a, r) => new THREE.Vector3(middle.x + Math.cos(a) * r, 0, middle.z + Math.sin(a) * r);
    const ragged = Array.from({ length: 25 }, () => between(0.78, 1.18));
    ragged[24] = ragged[0];
    const ring = ragged.map((much, i) => at((i / 24) * Math.PI * 2, radius * much));
    strip(ring, ragged.map(() => between(0.12, 0.6)), '#2a2238', ragged.map(() => (random() < 0.2 ? 0 : between(0.4, 0.75))));
    for (let i = 0; i < 16; i++) { // tongues of soot
      const a = between(0, 7);
      strip([at(a, radius * between(0.2, 0.7)), at(a + between(-0.2, 0.2), radius * between(1.2, 1.7))], [between(0.3, 0.8), 0.02], '#221b30', [0.5, 0]);
    }
    for (let i = 0; i < 8; i++) {
      const p = at(between(0, 7), radius * between(0.6, 1.1));
      ember(p.setY(floor(p.x, p.z) + 0.12), random() < 0.6 ? '#ff8a2a' : '#ff5a1e');
    }
  }
  // claw marks: four long grooves side by side
  for (let group = 0; group < 6; group++) {
    const from = spot(between(0, 7), between(6, 16));
    const way = between(0, 7);
    const along = new THREE.Vector3(Math.cos(way), 0, Math.sin(way));
    for (let claw = 0; claw < 4; claw++) {
      const start = from.clone().add(new THREE.Vector3(-along.z, 0, along.x).multiplyScalar((claw - 1.5) * 0.65));
      const points = Array.from({ length: 6 }, (_, i) => start.clone().addScaledVector(along, i * 0.9).addScaledVector(new THREE.Vector3(-along.z, 0, along.x), Math.sin(i * 0.5) * 0.3));
      strip(points, [0.02, 0.13, 0.17, 0.14, 0.09, 0.01], '#14112a', [0.3, 0.8, 0.85, 0.75, 0.6, 0.2]);
    }
  }
  // embers in the cracks, also near the rim
  for (let i = 0; i < 40; i++) ember(spot(between(0, 7), between(7, LAIR.open + 3), 0.12), random() < 0.5 ? '#ff7a22' : '#5fc8ff');

  const geometry = (from, size) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(from.position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(from.color, size));
    g.computeBoundingSphere();
    return g;
  };
  const rock = geometry(solid, 3);
  rock.computeVertexNormals();
  const stones = new THREE.Mesh(rock, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }));
  stones.castShadow = stones.receiveShadow = true;
  const burns = new THREE.Mesh(geometry(marks, 4), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  const embers = new THREE.Mesh(geometry(glows, 3), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const meshes = [stones, burns, embers];
  add(...meshes);
  return {
    meshes,
    triangles: (solid.position.length + marks.position.length) / 9,
    // the embers breathe slowly
    update(time) { embers.material.opacity = 0.65 + 0.35 * Math.sin(time * 1.3); },
  };
}
