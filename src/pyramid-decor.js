// What is seen in the pyramid and cannot be broken: the painted floor, shafts of golden light with dust in them,
// fire bowls, and sand that runs from cracks. A few drawings for all of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dot } from './desert-sand.js';
import { HUES, paint } from './pyramid-art.js';
import { ROOMS } from './pyramid-plan.js';
import { chance, noise } from './noise.js';

const CELL = 0.5; // metres of the floor between two painted places
const MOTES = 90; // grains of dust in each shaft
const { clamp, smoothstep } = THREE.MathUtils;

// lit(x, y, z, out) gives the light at a place, as a colour
function floorGeometry(lit) {
  const points = [];
  const colors = [];
  const [tone, light] = [new THREE.Color(), new THREE.Color()];
  const [a, b, band, rim, gold] = [HUES.floor[0], HUES.floor[1], HUES.teal, HUES.terracotta, HUES.gold].map((c) => new THREE.Color(c));
  for (const room of ROOMS) {
    const [nx, nz] = [Math.round((room.x1 - room.x0) / CELL), Math.round((room.z1 - room.z0) / CELL)];
    const corner = (i, k) => {
      const x = room.x0 + ((room.x1 - room.x0) * i) / nx;
      const z = room.z0 + ((room.z1 - room.z0) * k) / nz;
      const edge = Math.min(x - room.x0, room.x1 - x, z - room.z0, room.z1 - z) - 0.5; // from the wall
      const tile = (Math.floor(x / 2) + Math.floor(z / 2)) & 1;
      tone.copy(tile ? b : a);
      const seam = Math.min(Math.abs(x / 2 - Math.round(x / 2)), Math.abs(z / 2 - Math.round(z / 2))) * 2;
      tone.multiplyScalar(0.9 + 0.1 * smoothstep(seam, 0, 0.3) + 0.16 * noise(x / 3, z / 3, 71));
      if (edge > 0.6 && edge < 1.2) tone.lerp(band, 0.8);
      if (edge > 1.45 && edge < 1.75) tone.lerp(rim, 0.75);
      if (room.id === 'king') { // a sun of six rays in the middle
        const [r, angle] = [Math.hypot(x, z - 8), Math.atan2(z - 8, x)];
        if (Math.abs(r - 4.2) < 0.3 || Math.abs(r - 2) < 0.25) tone.lerp(gold, 0.75);
        else if (r < 7 && r > 4.5 && Math.abs(Math.sin(angle * 3)) < 0.14) tone.lerp(band, 0.7);
      }
      lit(x, 0.1, z, light);
      tone.multiply(light).multiplyScalar(0.55 + 0.45 * smoothstep(edge, -0.1, 1.3)); // dark in the corners
      return [x, 0.03, z, tone.r, tone.g, tone.b];
    };
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const [p, q, r, s] = [corner(i, k), corner(i + 1, k), corner(i + 1, k + 1), corner(i, k + 1)];
      for (const v of [p, r, q, p, s, r]) {
        points.push(v[0], v[1], v[2]);
        colors.push(v[3], v[4], v[5]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

const NOISE = `
  float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float smoothNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
  }`;

const glowing = (uniforms, fragment) => new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: `varying vec2 at; varying float facing; varying float away; uniform float clock;
    void main() {
      at = uv;
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      facing = abs(dot(normalize(normalMatrix * normal), normalize(-seen.xyz)));
      away = length(seen.xyz);
      gl_Position = projectionMatrix * seen;
    }`,
  fragmentShader: `uniform float clock; uniform float power; varying vec2 at; varying float facing; varying float away;${NOISE}
    // The camera may come into a flame or a shaft: there it fades, or all would be white
    void main() { ${fragment} gl_FragColor.rgb *= smoothstep(0.7, 3.0, away); }`,
});

// A shaft of light from a hole in the ceiling to a pool on the floor. from, to: [x, y, z]
function shaftGeometry(from, to, narrow, wide) {
  const geometry = new THREE.CylinderGeometry(narrow, wide, 1, 24, 1, true);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) + 0.5; // 1 at the top
    position.setXYZ(i,
      position.getX(i) + to[0] + (from[0] - to[0]) * t,
      to[1] + (from[1] - to[1]) * t,
      position.getZ(i) + to[2] + (from[2] - to[2]) * t);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function bowlGeometry() {
  const line = [[0, 0], [0.34, 0], [0.3, 0.08], [0.1, 0.16], [0.09, 0.75], [0.24, 0.85], [0.52, 1.1], [0.56, 1.2], [0.42, 1.14], [0, 1.02]];
  const bronze = new THREE.Color('#a86a32');
  const [dark, hot, out] = [new THREE.Color('#4a2a1c'), new THREE.Color('#ffc45a'), new THREE.Color()];
  return paint(new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 16), (p, n) =>
    (p.y > 0.98 && Math.hypot(p.x, p.z) < 0.45 ? hot : out.copy(dark).lerp(bronze, smoothstep(n.x + n.y * 0.7, -0.4, 0.9)).multiplyScalar(0.7 + 0.5 * smoothstep(p.y, 0.6, 1.2))));
}

// shafts: [{ from, to, narrow, wide }], bowls: [[x, z]], trickles: [{ at: [x, y, z], turn }], all from the middle of the pyramid
export function createDecor({ lit, shafts, bowls, trickles }) {
  const group = new THREE.Group();
  const uniforms = { clock: { value: 0 }, power: { value: 1 } };
  const add = (geometry, material, order = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  add(floorGeometry(lit), new THREE.MeshBasicMaterial({ vertexColors: true }));

  // Light: soft at the edges, brighter above, with slow streaks
  add(mergeGeometries(shafts.map((s) => shaftGeometry(s.from, s.to, s.narrow, s.wide))), glowing(uniforms, `
    float streak = smoothNoise(vec2(at.x * 38.0 + clock * 0.12, at.y * 1.3 - clock * 0.05));
    float light = pow(facing, 2.2) * (0.2 + 0.8 * streak) * (0.3 + 0.7 * at.y) * smoothstep(0.0, 0.12, at.y);
    gl_FragColor = vec4(vec3(1.0, 0.74, 0.34) * light * 0.55 * power, 1.0);`), 3);
  add(mergeGeometries(shafts.map((s) => new THREE.CircleGeometry(s.wide * 1.7, 32).rotateX(-Math.PI / 2).translate(s.to[0], 0.06, s.to[2]))), glowing(uniforms, `
    float far = length(at - 0.5) * 2.0;
    float light = smoothstep(1.0, 0.45, far) * 0.3 + smoothstep(0.62, 0.55, far) * 0.22;
    gl_FragColor = vec4(vec3(1.0, 0.72, 0.32) * light * power, 1.0);`), 2);

  // Grains of dust that drift in the light
  const motes = new Float32Array(shafts.length * MOTES * 3);
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(motes, 3));
  const points = new THREE.Points(dust, new THREE.PointsMaterial({ color: new THREE.Color(1.9, 1.35, 0.6), size: 0.05, map: dot(), alphaTest: 0.05, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false;
  group.add(points);

  // Fire bowls
  add(mergeGeometries(bowls.map(([x, z]) => bowlGeometry().translate(x, 0, z))), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const flames = bowls.flatMap(([x, z]) => [0, Math.PI / 3, -Math.PI / 3].map((turn) => new THREE.PlaneGeometry(0.85, 1.15).rotateY(turn).translate(x, 1.62, z)));
  add(mergeGeometries(flames), glowing(uniforms, `
    float t = clock * 2.4;
    float lick = smoothNoise(vec2(at.x * 4.0, at.y * 3.0 - t)) * 0.65 + smoothNoise(vec2(at.x * 9.0, at.y * 7.0 - t * 1.7)) * 0.35;
    float wide = 0.44 * (1.0 - at.y) * smoothstep(0.0, 0.22, at.y) + 0.04;
    float inside = wide - abs(at.x - 0.5 + (lick - 0.5) * 0.24 * at.y) + (lick - 0.55) * 0.2;
    float body = smoothstep(0.0, 0.08, inside) * facing;
    float core = smoothstep(0.08, 0.2, inside) * smoothstep(0.6, 0.15, at.y);
    gl_FragColor = vec4((vec3(1.0, 0.36, 0.05) * body + vec3(1.0, 0.8, 0.35) * core) * 0.8, 1.0);`), 4);

  // Sand that runs out of a crack, and the heap below it
  const runs = trickles.map(({ at: [x, y, z], turn }) => new THREE.PlaneGeometry(0.22, y, 1, 1).translate(0, y / 2, 0).rotateY(turn).translate(x, 0, z));
  add(mergeGeometries(runs), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float clock; varying vec2 at;${NOISE}
      void main() {
        float grain = smoothNoise(vec2(at.x * 14.0, at.y * 30.0 + clock * 11.0));
        float wide = 0.16 + 0.3 * smoothNoise(vec2(at.y * 7.0 + clock * 5.0, 1.0)) * (1.0 - at.y * 0.6);
        float there = smoothstep(wide, wide * 0.4, abs(at.x - 0.5)) * smoothstep(0.25, 0.55, grain);
        gl_FragColor = vec4(mix(vec3(0.55, 0.3, 0.12), vec3(1.0, 0.7, 0.34), grain), there);
      }`,
  }), 5);
  const sand = new THREE.Color('#d29a5c');
  const out = new THREE.Color();
  add(mergeGeometries(trickles.map(({ at: [x, , z] }) => paint(new THREE.ConeGeometry(0.75, 0.42, 14, 1, true).translate(0, 0.21, 0), (p, n) => out.copy(sand).multiplyScalar(0.5 + 0.55 * smoothstep(n.x + n.z, -0.8, 1))).translate(x, 0, z))),
    new THREE.MeshBasicMaterial({ vertexColors: true }));

  let time = 0;
  return {
    group,
    // power: how bright the shafts are, from 0 to 1
    update(dt, power = 1) {
      time += dt;
      uniforms.clock.value = time;
      uniforms.power.value = power;
      for (let n = 0; n < shafts.length; n++) {
        const { from, to, wide } = shafts[n];
        for (let i = 0; i < MOTES; i++) {
          const t = (chance(i, n, 51) + time * (0.008 + 0.014 * chance(i, n, 52))) % 1;
          const angle = chance(i, n, 53) * 6.28 + time * 0.1 * (i % 2 ? 1 : -1);
          const r = Math.sqrt(chance(i, n, 54)) * wide * clamp(1 - t * 0.4, 0, 1);
          const high = 1 - t; // it sinks
          const k = (n * MOTES + i) * 3;
          motes[k] = to[0] + (from[0] - to[0]) * high + Math.cos(angle) * r;
          motes[k + 1] = to[1] + (from[1] - to[1]) * high + 0.1 * Math.sin(time + i);
          motes[k + 2] = to[2] + (from[2] - to[2]) * high + Math.sin(angle) * r;
        }
      }
      dust.attributes.position.needsUpdate = true;
    },
    dispose() {
      group.traverse((thing) => {
        thing.geometry?.dispose();
        thing.material?.dispose();
      });
    },
  };
}
