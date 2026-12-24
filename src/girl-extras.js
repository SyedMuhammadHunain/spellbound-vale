// Small pictures that rise beside her head with a reaction: sparks, hearts, a drop, a cloud of breath.
import * as THREE from 'three';

const SIZE = 64;
const MOST = 8; // at once
const LIFE = 1.1; // seconds
const EVERY = 0.3;
const SMALL = 0.11; // metres
const { smoothstep } = THREE.MathUtils;

const blob = (x, y, cx, cy, r) => r - Math.hypot(x - cx, y - cy);
// Each one: how deep a place is inside it, from -1 to 1 on both sides, y up; and its colour.
const PICTURES = {
  spark: [(x, y) => 0.95 - Math.sqrt(Math.abs(x)) - Math.sqrt(Math.abs(y)), '#ffe27a'],
  heart: [(x, y) => { const [a, b] = [x * 1.25, y * 1.25 + 0.1]; return -((a * a + b * b - 0.8) ** 3 - a * a * b ** 3) * 3; }, '#ff7fb0'],
  drop: [(x, y) => Math.max(blob(x, y, 0, -0.3, 0.5), y > -0.3 && y < 0.8 ? 0.42 * (0.8 - y) - Math.abs(x) : -1), '#8fd4ff'],
  puff: [(x, y) => Math.max(blob(x, y, -0.35, -0.1, 0.45), blob(x, y, 0.35, -0.15, 0.4), blob(x, y, 0, 0.2, 0.45)), '#ffffff'],
  swirl(x, y) {
    const r = Math.hypot(x, y);
    const turn = (((r * 2.2 - Math.atan2(y, x) / (Math.PI * 2)) % 1) + 1) % 1;
    return r > 0.9 ? -1 : 0.2 - Math.abs(turn - 0.5);
  },
  flake(x, y) {
    const r = Math.hypot(x, y);
    const angle = Math.abs((((Math.atan2(y, x) / (Math.PI / 3)) % 1) + 1) % 1 - 0.5) * (Math.PI / 3); // 30 degrees is on an arm
    const beside = r * Math.sin(Math.PI / 6 - angle);
    const twig = r > 0.45 && r < 0.75 ? 0.08 - Math.abs(beside - (r - 0.45) * 0.7) : -1;
    return r > 0.95 ? -1 : Math.max(0.08 - beside, twig);
  },
  bubble: [(x, y) => Math.max(0.09 - Math.abs(Math.hypot(x, y) - 0.75), blob(x, y, -0.3, 0.35, 0.14)), '#e6f4ff'],
  note: [(x, y) => Math.max(0.3 - Math.hypot((x + 0.25) * 0.8, y + 0.55), Math.min(0.08 - Math.abs(x - 0.07), y + 0.55, 0.8 - y), Math.min(0.12 - Math.abs(y - 0.62 + (x - 0.07) * 0.6), x, 0.6 - x)), '#d9b3ff'],
};
PICTURES.swirl = [PICTURES.swirl, '#c79bff'];
PICTURES.flake = [PICTURES.flake, '#f2fbff'];

// Which one belongs to a reaction, and from which share of its time
const SHOWN = {
  chosen: [[0, 'spark']], blast: [[0.42, 'spark']], star: [[0, 'spark']], rainbow: [[0, 'spark']], friend: [[0, 'heart']],
  miss: [[0, 'drop'], [0.45, 'puff']], thrown: [[0, 'puff']], refused: [[0, 'swirl']], snow: [[0, 'puff'], [0.5, 'flake']],
  rain: [[0.4, 'drop']], tired: [[0, 'bubble'], [0.72, 'heart']], dance: [[0, 'note']], afraid: [[0, 'drop']], stagger: [[0, 'swirl']],
};

function draw([depth, name]) {
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  const [color, edge] = [new THREE.Color(name), new THREE.Color(name).multiplyScalar(0.45)];
  const mixed = new THREE.Color();
  for (let i = 0; i < SIZE * SIZE; i++) {
    const [x, y] = [((i % SIZE) + 0.5) / SIZE, (Math.floor(i / SIZE) + 0.5) / SIZE].map((v) => (v * 2 - 1) * 1.08);
    const inside = depth(x, y);
    mixed.lerpColors(edge, color, smoothstep(inside, 0, 0.09)).convertLinearToSRGB(); // a thin darker line around it
    pixels.set([mixed.r * 255, mixed.g * 255, mixed.b * 255, smoothstep(inside, -0.05, 0.02) * 255], i * 4);
  }
  const map = new THREE.DataTexture(pixels, SIZE, SIZE);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function createExtras() {
  const group = new THREE.Group();
  const maps = {};
  const sprites = Array.from({ length: MOST }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    sprite.visible = false;
    sprite.userData = { age: LIFE, from: new THREE.Vector3(), drift: 0 };
    group.add(sprite);
    return sprite;
  });
  let untilNext = 0;
  let last = null;
  let there = 0; // fades all of them when the reaction ends
  let side = 1;

  return {
    group,
    // now: from reactions.js. head: where it is. palm: her left hand. right: to her right, in the world
    update(dt, now, head, palm, right) {
      if (now.name !== last) untilNext = 0;
      last = now.name;
      there = now.name ? 1 : Math.max(0, there - dt * 6);
      const kind = now.name && SHOWN[now.name]?.findLast(([from]) => from <= now.along)?.[1];
      untilNext -= dt;
      if (kind && untilNext <= 0) {
        untilNext = EVERY;
        const sprite = sprites.reduce((oldest, one) => (one.userData.age > oldest.userData.age ? one : oldest));
        sprite.material.map = maps[kind] ??= draw(PICTURES[kind]);
        side = -side;
        const { from } = Object.assign(sprite.userData, { age: 0, drift: side * 0.1 });
        if (kind === 'flake') from.copy(palm).y += 0.12;
        else from.copy(head).addScaledVector(right, side * (0.3 + Math.random() * 0.1)).y += 0.05 + Math.random() * 0.15;
        from.sub(head); // it goes along with her
      }
      for (const sprite of sprites) {
        const data = sprite.userData;
        data.age += dt;
        const t = data.age / LIFE;
        sprite.visible = t < 1 && there > 0;
        if (!sprite.visible) { data.age = LIFE; continue; }
        sprite.position.copy(head).add(data.from).addScaledVector(right, data.drift * t).y += 0.28 * t;
        sprite.scale.setScalar(SMALL * smoothstep(t, 0, 0.2) * (1 + 0.25 * t));
        sprite.material.opacity = (1 - smoothstep(t, 0.6, 1)) * there;
      }
    },
  };
}
