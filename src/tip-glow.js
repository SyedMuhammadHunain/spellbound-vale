// The living light at the tip of the wand, or at the finger while the wand is away:
// a soft light, small parts that differ for each spell, and a trail when the hand moves.
import * as THREE from 'three';

const COUNT = 48; // small parts at once
const TRAIL = 14; // places the trail remembers
const TRAIL_TIME = 0.22; // seconds until a place is forgotten
const TRAIL_FROM = [0.5, 2.5]; // metres per second of the tip: from here it shows
const LIGHT = 0.046; // metres, half as wide as the soft light
const PINCH = 2.4; // how much bigger it is in a pinch
const MOST = 1.25; // it never gets brighter than this, so that the aim stays visible

const SHAPES = { flame: 0, bolt: 1, ring: 2, wisp: 3, leaf: 4, star: 5, flake: 6, speck: 7, orb: 8, tongue: 9 };
// rate: new parts in a second. size: half width in metres. rise, spread: metres per second.
// long: how much longer than wide. grows: from birth to end. spin: radians per second.
// around: it circles the tip this fast. sinks: it begins so many metres away and runs into the tip. shine: brighter than white glows, see glow.js.
export const TIP_LOOKS = {
  fireball: { shape: 'flame', rate: 26, size: 0.017, life: 0.42, rise: 0.17, spread: 0.035, long: 1.9, grows: [1, 0.35], colors: ['#ffd35a', '#ff8a2b', '#ff5a1c'], shine: 1.5, drifts: 0.4 },
  lightning: { shape: 'bolt', rate: 22, size: 0.011, life: 0.11, rise: 0, spread: 0, long: 5, grows: [1, 1], colors: ['#d8f0ff', '#6cc0ff'], shine: 2, turned: true },
  telekinesis: { shape: 'ring', rate: 2.6, size: 0.062, life: 0.95, rise: 0, spread: 0, long: 0.5, grows: [0.25, 1], colors: ['#b768ff', '#8a3df0'], shine: 1.7, spin: 0.9, turned: true },
  storm: { shape: 'wisp', rate: 7, size: 0.045, life: 0.75, rise: 0.04, spread: 0, long: 0.55, grows: [0.5, 1.1], colors: ['#ffffff', '#cfe0ee'], shine: 1.1, spin: 8, drifts: 0.3, turned: true },
  heal: { shape: 'leaf', rate: 8, size: 0.0105, life: 1, rise: 0.09, spread: 0.04, long: 1.8, grows: [0.6, 1], colors: ['#8cf08a', '#4fd267', '#c6f79a'], shine: 1.15, spin: 2.5, drifts: 1, around: 3 },
  slash: { shape: 'star', rate: 17, size: 0.013, life: 0.6, rise: -0.06, spread: 0.07, long: 1, grows: [1, 0.3], colors: ['#fff3b8', '#ffd24a'], shine: 1.8, spin: 1.5, drifts: 0.5, turned: true },
  ice: { shape: 'flake', rate: 11, size: 0.017, life: 0.95, rise: -0.05, spread: 0.05, long: 1, grows: [0.5, 1], colors: ['#ffffff', '#a8f0ff', '#7fdcf6'], shine: 1.3, spin: 0.8, drifts: 0.6, turned: true },
  hole: { shape: 'speck', rate: 24, size: 0.0085, life: 0.7, rise: 0, spread: 0, long: 2.2, grows: [1, 0.4], colors: ['#ff6a5a', '#ffb08a', '#14060c', '#14060c'], shine: 1.6, around: 7, sinks: 0.085 },
  ball: { shape: 'orb', rate: 7, size: 0.021, life: 0.85, rise: 0.05, spread: 0.05, long: 1, grows: [0.25, 1], colors: ['#e04bff', '#9b1fe0', '#ff8af0'], shine: 1.5, drifts: 0.3 },
  // Black tongues with a purple edge, which curl round the tip
  flame: { shape: 'tongue', rate: 24, size: 0.02, life: 0.6, rise: 0.14, spread: 0.02, long: 2.1, grows: [1, 0.25], colors: ['#a43cff', '#6a14c4', '#ff6ad8'], shine: 1.7, around: 4 },
};

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const random = (size) => (Math.random() - 0.5) * 2 * size;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const partMaterial = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader: `
    attribute vec4 center; attribute vec4 tint; attribute vec4 look; // look: angle, long, shape, seed
    varying vec2 vPlace; varying vec4 vTint; varying vec2 vLook;
    void main() {
      vPlace = position.xy; vTint = tint; vLook = look.zw;
      vec2 corner = position.xy * center.w * vec2(1.0, look.y);
      corner = mat2(cos(look.x), sin(look.x), -sin(look.x), cos(look.x)) * corner;
      vec4 view = modelViewMatrix * vec4(center.xyz, 1.0);
      gl_Position = projectionMatrix * (view + vec4(corner, 0.0, 0.0));
    }`,
  // Above 0 is inside the shape
  fragmentShader: `
    varying vec2 vPlace; varying vec4 vTint; varying vec2 vLook;
    float inside(vec2 p) {
      if (vLook.x < 0.5) { float up = p.y * 0.5 + 0.5; return 0.75 * sqrt(min(up * 4.0, 1.0)) * pow(1.0 - up, 0.7) - abs(p.x + 0.25 * sin(up * 5.0 + vLook.y)); }
      if (vLook.x < 1.5) { float zig = abs(fract(p.y * 1.7 + vLook.y) - 0.5) * 2.0 - 0.5; return 0.24 * (1.0 - p.y * p.y) - abs(p.x - zig); }
      if (vLook.x < 2.5) return 0.13 - abs(length(p) - 0.86);
      if (vLook.x < 3.5) { float angle = atan(p.y, p.x) / 6.2832 + 0.5; return 0.17 * sin(angle * 3.1416) * step(0.25, angle) - abs(length(p) - 0.8); }
      if (vLook.x < 4.5) return 0.7 * pow(max(0.0, 1.0 - p.y * p.y), 0.8) - abs(p.x);
      if (vLook.x < 5.5) return 0.12 - abs(p.x * p.y) * 3.0 - 0.1 * dot(p, p);
      if (vLook.x < 6.5) { // six arms with small side arms
        float turn = abs(mod(atan(p.y, p.x), 1.0472) - 0.5236);
        vec2 arm = length(p) * vec2(cos(turn), sin(turn));
        float side = abs(arm.y - abs(arm.x - 0.52) * 1.2) + step(arm.x, 0.5);
        return max(0.1 - arm.y, 0.08 - side) - 4.0 * max(0.0, length(p) - 0.95);
      }
      if (vLook.x < 7.5) return 0.7 * (1.0 - p.y * p.y) - abs(p.x);
      if (vLook.x < 8.5) return min(0.9 - length(p), abs(length(p - vec2(-0.25, 0.3)) - 0.2) + 0.02); // a ball with a small ring of light
      float high = p.y * 0.5 + 0.5; // a tongue of fire that forks at its end
      float sway = 0.3 * sin(high * 4.0 + vLook.y);
      return 0.8 * sqrt(min(high * 3.0, 1.0)) * pow(1.0 - high, 0.6) - abs(p.x + sway) - 0.16 * step(0.55, high) * max(0.0, 0.5 - abs(p.x + sway) * 4.0);
    }
    void main() {
      float depth = inside(vPlace);
      float edge = fwidth(depth) + 0.0001;
      float alpha = smoothstep(-edge, edge, depth) * vTint.a;
      if (alpha < 0.01) discard;
      float inner = vLook.x > 3.5 && vLook.x < 4.5 ? 0.3 * step(0.0, vPlace.x) : 0.0; // a leaf has a dark half
      if (vLook.x > 8.5 && depth > 0.2) inner = 0.93; // a black flame has a black heart
      gl_FragColor = vec4(vTint.rgb * (1.0 - inner), alpha);
      #include <colorspace_fragment>
    }`,
});

// light: the soft light, see createLight in hand-model.js. scale: how big all of it is.
export function createTipGlow(light, scale = 1) {
  const group = new THREE.Group();
  group.add(light);

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const row = () => new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const [center, tint, look] = [row(), row(), row()];
  geometry.setAttribute('center', center);
  geometry.setAttribute('tint', tint);
  geometry.setAttribute('look', look);
  const parts = new THREE.Mesh(geometry, partMaterial());

  const band = new THREE.BufferGeometry();
  const bandPlaces = new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const bandColors = new THREE.BufferAttribute(new Float32Array(TRAIL * 8), 4).setUsage(THREE.DynamicDrawUsage);
  band.setAttribute('position', bandPlaces);
  band.setAttribute('color', bandColors);
  band.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 2 + k)).flat());
  const trail = new THREE.Mesh(band, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  for (const mesh of [parts, trail]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    group.add(mesh);
  }

  const items = Array.from({ length: COUNT }, () => ({ life: 0, place: new THREE.Vector3(), velocity: new THREE.Vector3(), color: new THREE.Color() }));
  const past = []; // { place, age } of the trail, the newest first
  const [last, way, side, toEyes] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const tone = new THREE.Color();
  let next = 0;
  let due = 0;
  let strength = 1;
  let streak = 0;
  let isFirst = true;
  let clock = 0;

  function add(what, at) {
    const item = items[next];
    next = (next + 1) % COUNT;
    const angle = Math.random() * 6.28;
    const life = what.life * (0.7 + Math.random() * 0.6);
    item.what = what;
    item.life = item.most = life;
    item.angle = what.turned ? angle : random(0.25);
    item.seed = Math.random() * 6;
    item.size = what.size * (0.7 + Math.random() * 0.6) * scale;
    item.around = angle;
    item.tilt = random(1);
    item.place.copy(at);
    item.velocity.set(random(what.spread), what.rise * (0.7 + Math.random() * 0.6), random(what.spread)).multiplyScalar(scale);
    if (what.shape === 'bolt') item.place.add(side.set(Math.sin(angle), -Math.cos(angle), 0).multiplyScalar(-item.size * 3)); // away from the tip
    item.color.set(pick(what.colors)).multiplyScalar(what.shine);
  }

  function moveParts(dt, wind, at) {
    items.forEach((item, i) => {
      item.life -= dt;
      if (item.life <= 0) {
        center.setW(i, 0);
        return;
      }
      const { what, place } = item;
      const age = 1 - item.life / item.most;
      place.addScaledVector(item.velocity, dt);
      if (what.drifts) place.addScaledVector(wind, dt * what.drifts * age);
      if (what.sinks) { // in a spiral, quicker and quicker
        item.around += what.around * (1 + 2 * age) * dt;
        const out = what.sinks * scale * (1 - age * age);
        place.set(Math.cos(item.around), Math.sin(item.around), item.tilt * Math.sin(item.around)).multiplyScalar(out).add(at);
        item.angle = item.around + 0.4;
      } else if (what.around) {
        item.around += what.around * dt;
        place.x += Math.cos(item.around) * 0.05 * scale * dt;
        place.z += Math.sin(item.around) * 0.05 * scale * dt;
      }
      item.angle += (what.spin ?? 0) * dt;
      center.setXYZW(i, place.x, place.y, place.z, item.size * lerp(...what.grows, age));
      tint.setXYZW(i, item.color.r, item.color.g, item.color.b, Math.min(1, age * 8) * smoothstep(1 - age, 0, 0.45) * Math.min(1, strength));
      look.setXYZW(i, item.angle, what.long, SHAPES[what.shape], item.seed);
    });
    for (const attribute of [center, tint, look]) attribute.needsUpdate = true;
  }

  function moveTrail(dt, at, eyes) {
    for (const spot of past) spot.age += dt;
    past.unshift({ place: at.clone(), age: 0 });
    while (past.length > TRAIL || past.at(-1).age > TRAIL_TIME) past.pop();
    for (let i = 0; i < TRAIL; i++) {
      const { place, age } = past[Math.min(i, past.length - 1)];
      const before = past[Math.min(Math.max(i - 1, 0), past.length - 1)].place;
      const after = past[Math.min(i + 1, past.length - 1)].place;
      way.subVectors(before, after);
      side.crossVectors(way, toEyes.subVectors(eyes, place));
      if (side.lengthSq() > 1e-12) side.normalize();
      const left = Math.max(0, 1 - age / TRAIL_TIME);
      side.multiplyScalar(0.012 * scale * left);
      bandPlaces.setXYZ(i * 2, place.x + side.x, place.y + side.y, place.z + side.z);
      bandPlaces.setXYZ(i * 2 + 1, place.x - side.x, place.y - side.y, place.z - side.z);
      const shine = i < past.length ? left * streak * 0.75 : 0;
      for (const k of [0, 1]) bandColors.setXYZW(i * 2 + k, tone.r, tone.g, tone.b, shine);
    }
    trail.visible = streak > 0.01;
    bandPlaces.needsUpdate = bandColors.needsUpdate = true;
  }

  return {
    group,
    light,
    get strength() { return strength; },
    get living() { return items.filter(({ life }) => life > 0); },
    get streak() { return streak; },

    // at, eyes, wind: seen from the group. color: of the light. left: 1 just after a cast, 0 when the spell is
    // ready again. charge: 1 when it is about to be cast. night: 0 by day. isPinching: the slash is held.
    update(dt, { at, spell, color, left = 0, charge = 0, night = 0, isPinching = false, wind = NO_WIND, eyes = NO_WIND }) {
      clock += dt;
      if (isFirst) last.copy(at);
      isFirst = false;
      const what = TIP_LOOKS[spell];
      const wanted = Math.min(MOST, (1 - 0.75 * Math.min(1, left * 4)) * (0.8 + 0.25 * night) + 0.45 * charge);
      strength += (wanted - strength) * (1 - Math.exp(-dt * 14));
      const breath = 1 + 0.09 * Math.sin(clock * 2.4) + 0.05 * Math.sin(clock * 11);
      light.position.copy(at);
      light.material.color.set(color);
      light.material.opacity = Math.min(1, 0.35 + 0.65 * strength);
      const size = 2 * LIGHT * scale * breath * (0.45 + 0.55 * strength) * (1 + 0.6 * charge) * (isPinching ? PINCH : 1);
      light.scale.setScalar(lerp(light.scale.x, size, 1 - Math.exp(-dt * 18)));

      if (left < 0.25) due += dt * what.rate * (1 + 1.5 * charge) * clamp(strength, 0.3, 1);
      for (; due >= 1; due--) add(what, at);
      moveParts(dt, wind, at);

      const speed = dt > 0 ? last.distanceTo(at) / dt / scale : 0;
      last.copy(at);
      streak += (smoothstep(speed, ...TRAIL_FROM) - streak) * (1 - Math.exp(-dt * 12));
      tone.set(color);
      moveTrail(dt, at, eyes);
    },
  };
}
const NO_WIND = new THREE.Vector3();
