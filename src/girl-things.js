// Small things she wears: a bow at her back, a bag, earrings, and a star on the tip of her hat.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPaint } from './paint.js';
import { loosen } from './swing.js';

const RIBBON = '#f2a8d4';
const GOLD = '#f0b94a';
const LEATHER = '#a5673d';
const STONE = '#d65be8';
const { smoothstep } = THREE.MathUtils;

const painted = (geometry, name) => {
  const color = new THREE.Color(name);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geometry.attributes.position.count }, () => color.toArray()).flat(), 3));
  geometry.deleteAttribute('uv');
  return geometry.index ? geometry.toNonIndexed() : geometry;
};

// One half of the bow: thin at the knot, full and round outside
function loopGeometry(side) {
  const loop = new THREE.SphereGeometry(1, 16, 12);
  const { position } = loop.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = (position.getX(i) + 1) / 2;
    const full = 0.3 + 0.7 * smoothstep(x, 0.05, 0.75);
    const dent = 1 - 0.25 * smoothstep(x, 0.8, 1) * (1 - Math.abs(position.getY(i)));
    position.setXYZ(i, side * x * 0.105 * dent, position.getY(i) * 0.052 * full, position.getZ(i) * 0.03 * full);
  }
  if (side < 0) loop.setIndex([...loop.index.array].reverse()); // its right side out
  loop.computeVertexNormals();
  return loop.rotateZ(side * 0.2);
}

// A ribbon that hangs from the knot, with a notch at its end
function tailGeometry(side) {
  const shape = new THREE.Shape([[-0.012, 0], [0.012, 0], [0.026, -0.15], [0, -0.128], [-0.026, -0.15]].map(([x, y]) => new THREE.Vector2(x, y)));
  const tail = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, steps: 1 });
  return tail.rotateX(-0.45).rotateZ(side * 0.3);
}

// It sits at the back of her belt, so the player sees it all the time.
export function createBow(swing) {
  const loops = [1, -1].map((side) => loosen(painted(loopGeometry(side), RIBBON), (x) => 0.55 * Math.min(1, Math.abs(x) / 0.1)));
  const tails = [1, -1].map((side) => loosen(painted(tailGeometry(side), RIBBON), (x, y) => Math.min(1, -y / 0.15)));
  const knot = loosen(painted(new THREE.SphereGeometry(0.024, 12, 10).scale(1, 1.1, 0.9), GOLD), () => 0);
  const whole = mergeGeometries([...loops, ...tails, knot]).scale(1.35, 1.35, 1.35).rotateY(Math.PI);
  const bow = new THREE.Mesh(whole, swing.show(createPaint({ vertexColors: true, side: THREE.DoubleSide, emissive: '#5a2f52' })));
  bow.name = 'bow';
  return bow;
}

export function starGeometry(size, thick) {
  const corners = Array.from({ length: 10 }, (_, i) => {
    const out = i % 2 ? size * 0.5 : size;
    return new THREE.Vector2(Math.sin((i * Math.PI) / 5) * out, Math.cos((i * Math.PI) / 5) * out);
  });
  const star = new THREE.ExtrudeGeometry(new THREE.Shape(corners), { depth: thick, bevelEnabled: true, bevelSize: size * 0.16, bevelThickness: thick * 0.5, bevelSegments: 2, steps: 1 });
  return star.translate(0, 0, -thick / 2);
}

export function createBag(swing) {
  const pouch = painted(new THREE.SphereGeometry(0.058, 16, 12).scale(1, 0.95, 0.72).translate(0, -0.055, 0), LEATHER);
  const flap = painted(new THREE.SphereGeometry(0.061, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45).scale(1, 1, 0.76).translate(0, -0.053, 0), '#7d4a2b');
  const star = painted(starGeometry(0.016, 0.006).translate(0, -0.045, 0.047), GOLD);
  const bag = new THREE.Mesh(mergeGeometries([pouch, flap, star].map((part) => loosen(part, (x, y) => Math.min(1, -y / 0.1 + 0.1) * 0.8))), swing.show(createPaint({ vertexColors: true })));
  bag.name = 'bag';
  bag.scale.setScalar(1.2);
  return bag;
}

export function createEarring() {
  const ring = painted(new THREE.TorusGeometry(0.0105, 0.0026, 6, 16).rotateY(Math.PI / 2), GOLD);
  const stone = painted(new THREE.OctahedronGeometry(0.0075).scale(1, 1.5, 1).translate(0, -0.026, 0), STONE);
  return new THREE.Mesh(mergeGeometries([ring, stone]), createPaint({ vertexColors: true }));
}

// The star swings below the tip of her hat, wherever the cloth of the hat goes.
const STRING = 0.05;
export function createCharm() {
  const charm = new THREE.Mesh(starGeometry(0.034, 0.014), createPaint({ color: GOLD, emissive: '#7a5210' }));
  charm.name = 'charm';
  charm.castShadow = true;
  const [now, before, move] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let isNew = true;
  return {
    mesh: charm,
    // tip: the end of the hat. yaw: where she looks
    update(tip, steps, push, yaw) {
      if (isNew || now.distanceTo(tip) > 1) {
        now.copy(tip).y -= STRING;
        before.copy(now);
        isNew = false;
      }
      for (let i = 0; i < steps; i++) {
        move.subVectors(now, before).clampLength(0, 0.2).multiplyScalar(0.94);
        before.copy(now);
        now.add(move).addScaledVector(push, 0.0001);
        now.y -= 9.8 / 3600;
        now.sub(tip).setLength(STRING).add(tip);
      }
      charm.position.copy(now);
      charm.rotation.set(0, yaw + (now.x - tip.x) * 9, 0);
    },
  };
}
