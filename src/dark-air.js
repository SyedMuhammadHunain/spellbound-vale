// What is in the air of the dark forest: mist between the trunks, single rays, eyes, ravens, and the storm
// cloud over the castle. It also follows how dark it is round her. Far from the forest only the cloud is drawn.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { createDarkness, inDark, liftedShare, wayDistance } from './dark-forest.js';
import { her } from './dark-glow.js';
import { createEyes, createRavens } from './dark-life.js';
import { CASTLE, DARK, WAY } from './dark-places.js';
import { groundHeight } from './ground.js';
import { paintVeil } from './mountain-clouds.js';
import { chance, noise, smooth } from './noise.js';

const SEEN = DARK.r + 120; // metres from the middle of the forest; further off nothing of the air is drawn
const MISTS = 26;
const MIST_SEEN = [7, 18, 55, 80]; // metres: gone nearer than the first, full from the second to the third, gone again at the last
const MIST_MOST = 0.3;
const RAYS = 34;
const EYES = 44;
const RAVENS = 30;
const CLOUD_HIGH = 62; // metres over the castle
const PUFFS = 18;
const [PUFF_WIDE, PUFF_HIGH] = [192, 128]; // dots of the picture of one of them

// A place in the forest for a number: the same on every start
function spotIn(i, seed, reach = DARK.r - 18) {
  const far = Math.sqrt(chance(i, seed, 650)) * reach;
  const angle = chance(i, seed, 651) * 6.28;
  return { x: DARK.x + Math.cos(angle) * far, z: DARK.z + Math.sin(angle) * far };
}

const picture = (data, wide, high) => {
  const map = new THREE.DataTexture(data, wide, high);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
};

function createMists(group) {
  const maps = [0, 1, 2].map((kind) => picture(paintVeil(30 + kind), 256, 64));
  const plane = new THREE.PlaneGeometry(1, 1);
  return Array.from({ length: MISTS }, (_, i) => {
    const veil = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: maps[i % 3], transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const { x, z } = spotIn(i, 1, DARK.r - 25);
    veil.scale.set(16 + 10 * chance(i, 2, 650), 3.4 + 2 * chance(i, 3, 650), 1);
    veil.home = { x, z, phase: chance(i, 4, 650) * 6.28 };
    veil.position.set(x, groundHeight(x, z) + veil.scale.y * 0.28, z);
    veil.renderOrder = 2;
    group.add(veil);
    return veil;
  });
}

// Narrow shafts of sun or moon that fall through the crowns, each at a place of its own
function createRays(group) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const feet = new Float32Array(RAYS * 4);
  for (let i = 0; i < RAYS; i++) {
    const near = i < 12; // some beside the way, where she sees them
    const at = WAY[1 + (i % (WAY.length - 1))];
    const { x, z } = near ? { x: at.x + (chance(i, 5, 650) - 0.5) * 22, z: at.z + (chance(i, 6, 650) - 0.5) * 22 } : spotIn(i, 7);
    feet.set([x, groundHeight(x, z) - 0.3, z, 0.45 + 1.1 * chance(i, 8, 650)], i * 4);
  }
  geometry.setAttribute('foot', new THREE.InstancedBufferAttribute(feet, 4));
  geometry.instanceCount = RAYS;
  const uniforms = { sun: { value: lightDirection }, tint: { value: new THREE.Color() }, clock: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec4 foot;
      uniform vec3 sun;
      uniform float clock;
      varying vec2 at;
      varying float shown;
      void main() {
        at = position.xy;
        vec3 side = normalize(cross(sun, foot.xyz + sun * 8.0 - cameraPosition));
        float near = length(foot.xz - cameraPosition.xz);
        shown = smoothstep(3.0, 9.0, near) * smoothstep(75.0, 50.0, near) * (0.75 + 0.25 * sin(clock * 0.3 + foot.x));
        vec3 corner = foot.xyz + sun * position.y * 24.0 + side * position.x * foot.w * (1.0 + 0.6 * position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(corner, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 at;
      varying float shown;
      void main() {
        float soft = 1.0 - abs(at.x);
        float along = smoothstep(0.0, 0.12, at.y) * smoothstep(1.0, 0.3, at.y);
        gl_FragColor = vec4(tint * soft * soft * along * shown, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  group.add(mesh);
  return { mesh, uniforms };
}

function createEyeView(group, list) {
  const places = new THREE.BufferAttribute(new Float32Array(list.length * 2 * 4), 4); // where, and how far open
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.length * 2 * 3), 3));
  geometry.setAttribute('at', places);
  const uniforms = { screen: { value: 1080 }, power: { value: 0 } };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec4 at;
      uniform float screen;
      varying float open;
      void main() {
        vec4 seen = viewMatrix * vec4(at.xyz, 1.0);
        open = at.w;
        gl_PointSize = clamp(screen * 0.17 / -seen.z, 5.0, 26.0);
        gl_Position = at.w < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
      }`,
    fragmentShader: `
      uniform float power;
      varying float open;
      void main() {
        vec2 at = (gl_PointCoord - 0.5) * 2.0;
        at.y /= max(open, 0.08); // the lids
        float far = length(at * vec2(1.0, 1.7));
        float halo = pow(max(0.0, 1.0 - length(at)), 2.0);
        gl_FragColor = vec4((vec3(2.3, 1.7, 0.5) * smoothstep(0.75, 0.35, far) + vec3(0.45, 0.2, 0.7) * halo) * power, 1.0);
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 4;
  group.add(points);
  const side = new THREE.Vector3();
  return {
    uniforms,
    draw(camera) {
      side.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize().multiplyScalar(0.13);
      list.forEach(({ position: { x, y, z }, open }, i) => {
        places.setXYZW(i * 2, x - side.x, y, z - side.z, open);
        places.setXYZW(i * 2 + 1, x + side.x, y, z + side.z, open);
      });
      places.needsUpdate = true;
      uniforms.screen.value = globalThis.innerHeight ?? 1080;
    },
  };
}

function createRavenView(group, list) {
  const paint = new THREE.MeshBasicMaterial({ color: '#171228', side: THREE.DoubleSide });
  const flat = (corners) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  const body = new THREE.OctahedronGeometry(0.5).scale(0.3, 0.3, 0.62);
  const head = new THREE.OctahedronGeometry(0.11).translate(0, 0.14, 0.3);
  const tail = flat([[-0.04, 0, -0.25], [0.04, 0, -0.25], [0.13, 0.02, -0.55], [-0.04, 0, -0.25], [0.13, 0.02, -0.55], [-0.13, 0.02, -0.55]]);
  const wing = (way) => flat([[0, 0, 0.16], [way * 0.75, 0, -0.06], [way * 0.3, 0, -0.2], [0, 0, 0.16], [way * 0.3, 0, -0.2], [0, 0, -0.14]]);
  const meshes = [body, head, tail, wing(1), wing(-1)].map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, paint, list.length);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const whole = new THREE.Matrix4();
  const flap = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const size = new THREE.Vector3();
  return {
    draw() {
      list.forEach((one, i) => {
        const flies = one.state === 'flies' && one.time > 0;
        const share = one.state === 'gone' ? 0 : one.state === 'flies' ? Math.min(1, (3.5 - one.time) * 2) : 1;
        whole.compose(one.position, turn.setFromAxisAngle(up, one.yaw), size.setScalar(share * (0.85 + 0.3 * one.luck)));
        const beat = flies ? Math.sin(one.time * 17 + one.luck * 6) * 0.9 : -1.25; // folded while it sits
        meshes.forEach((mesh, k) => {
          mesh.setMatrixAt(i, k < 3 ? whole : flap.makeRotationZ((k === 3 ? 1 : -1) * beat).premultiply(whole));
          mesh.instanceMatrix.needsUpdate = true;
        });
      });
    },
  };
}

// One ball of storm cloud: round heaps with soft, torn edges all round, light on their upper sides.
function paintStormPuff(kind) {
  const heaps = Array.from({ length: 11 }, (_, i) => ({
    x: (chance(i, kind, 660) - 0.5) * 0.9,
    y: (chance(i, kind, 661) - 0.5) * 0.6,
    radius: 0.4 + 0.22 * chance(i, kind, 662),
  }));
  const data = new Uint8Array(PUFF_WIDE * PUFF_HIGH * 4);
  for (let j = 0, n = 0; j < PUFF_HIGH; j++) {
    for (let i = 0; i < PUFF_WIDE; i++, n += 4) {
      const [x, y] = [(i / (PUFF_WIDE - 1)) * 2 - 1, (j / (PUFF_HIGH - 1)) * 2 - 1]; // y grows upwards
      const torn = (noise(i / 26, j / 22, 663 + kind) - 0.5) * 0.3 + (noise(i / 11, j / 10, 666 + kind) - 0.5) * 0.1;
      let [light, alpha] = [0.3, 0];
      for (const heap of heaps) {
        const [dx, dy] = [(x - heap.x) / heap.radius, (y - heap.y) / heap.radius];
        const inside = 1 - Math.hypot(dx, dy) + torn;
        if (inside <= 0) continue;
        const cover = smooth(inside / 0.3);
        light += (0.3 + 0.7 * smooth(0.5 + 0.6 * dy - 0.25 * dx) - light) * cover;
        alpha = Math.max(alpha, cover);
      }
      const rim = smooth((1 - Math.hypot(x, y)) * 3); // nothing is cut off at the sides of the picture
      data[n] = data[n + 1] = data[n + 2] = 255 * light;
      data[n + 3] = 255 * alpha * rim;
    }
  }
  return data;
}

// Dark heaps of cloud that turn slowly over the castle. It is seen from all over the forest.
function createStormCloud(scene) {
  const maps = [0, 1, 2].map((kind) => {
    const map = picture(paintStormPuff(kind), PUFF_WIDE, PUFF_HIGH);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  });
  const cloud = new THREE.Group();
  cloud.position.set(CASTLE.x, groundHeight(CASTLE.x, CASTLE.z) + CLOUD_HIGH, CASTLE.z);
  // A dark, flat underside, and on it lighter heaps that rise like towers
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const layer = i < 7 ? 0 : i < 14 ? 1 : 2; // the underside, the middle, the top
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: maps[i % 3], transparent: true, depthWrite: false, fog: false }));
    const angle = i * 2.4;
    const far = [8 + 26 * chance(i, 2, 652), 6 + 18 * chance(i, 2, 652), 10 * chance(i, 1, 652)][layer];
    sprite.position.set(Math.cos(angle) * far, [-4, 0, 7][layer] + 4 * chance(i, 3, 652), Math.sin(angle) * far);
    const wide = [60, 52, 42][layer] + 14 * chance(i, 4, 652);
    sprite.scale.set(wide * 1.1, wide * 0.7, 1);
    sprite.renderOrder = 1;
    cloud.add(sprite);
    return { sprite, layer };
  });
  scene.add(cloud);
  const [deep, rim] = [new THREE.Color('#342658'), new THREE.Color('#b08ce6')];
  let time = 0;
  return {
    cloud,
    update(dt, look) {
      time += dt;
      const there = 1 - liftedShare();
      cloud.visible = there > 0.01;
      cloud.rotation.y += dt * 0.04;
      const bright = 0.35 + 0.65 * Math.min(1, look.cloud.g * 1.4);
      puffs.forEach(({ sprite, layer }, i) => {
        const glow = layer === 1 ? 0.5 + 0.5 * Math.sin(time * 0.5 + i * 1.7) : 0; // slow, never a flash
        sprite.material.color.copy(deep).lerp(rim, [0, 0.3, 0.65][layer] + 0.3 * glow).multiplyScalar(bright * (i % 3 ? 1 : 0.8));
        sprite.material.opacity = [0.9, 0.82, 0.7][layer] * there;
      });
    },
  };
}

// Where eyes can be: at the side of a trunk that looks to the way
function eyeSpots(trees) {
  const near = trees.filter((t) => inDark(t.x, t.z) && t.z < -262 && wayDistance(t.x, t.z) > 6 && wayDistance(t.x, t.z) < 26);
  return near.filter((_, i) => i % Math.max(1, Math.floor(near.length / EYES)) === 0).slice(0, EYES).map((t, i) => {
    const at = WAY.reduce((best, p) => (Math.hypot(p.x - t.x, p.z - t.z) < Math.hypot(best.x - t.x, best.z - t.z) ? p : best));
    const far = Math.hypot(at.x - t.x, at.z - t.z);
    const [x, z] = [t.x + ((at.x - t.x) / far) * 2.4, t.z + ((at.z - t.z) / far) * 2.4];
    return { x, z, y: groundHeight(x, z) + 0.6 + 2.2 * chance(i, 9, 650) };
  });
}

// Ravens sit in small groups on the ground, a few steps off the way
function ravenSpots() {
  return Array.from({ length: RAVENS }, (_, i) => {
    const k = 1 + (Math.floor(i / 3) % (WAY.length - 1));
    const [a, b] = [WAY[k - 1], WAY[k]];
    const share = Math.floor(i / 3) < WAY.length - 1 ? 0.35 : 0.8;
    const long = Math.hypot(b.x - a.x, b.z - a.z);
    const side = (Math.floor(i / 3) % 2 ? 1 : -1) * (3 + 1.4 * (i % 3));
    const x = a.x + (b.x - a.x) * share - ((b.z - a.z) / long) * side + (chance(i, 10, 650) - 0.5) * 2;
    const z = a.z + (b.z - a.z) * share + ((b.x - a.x) / long) * side + (chance(i, 11, 650) - 0.5) * 2;
    return { x, y: groundHeight(x, z) + 0.17, z };
  });
}

// look: the colours of this moment, see day.js; trees: all trees
export function createDarkAir(scene, look, trees) {
  const air = new THREE.Group(); // near things, hidden far from the forest
  scene.add(air);
  const darkness = createDarkness();
  const eyes = createEyes(eyeSpots(trees));
  const ravens = createRavens(ravenSpots());
  const mists = createMists(air);
  const rays = createRays(air);
  const eyeView = createEyeView(air, eyes.list);
  const ravenView = createRavenView(air, ravens.list);
  const storm = createStormCloud(scene);
  const forward = new THREE.Vector3();
  const pale = new THREE.Color();
  let step = 0;
  let time = 0;
  let isFirst = true; // the first picture, behind the menu, prepares everything

  return {
    shade: darkness.shade,
    darkness,
    eyes,
    ravens,
    cloud: storm.cloud,

    update(dt, feet) {
      step = dt;
      time += dt;
      her.copy(feet);
      darkness.update(dt, feet, groundHeight(feet.x, feet.z));
      storm.update(dt, look);
      if (air.visible) ravens.update(dt, feet);
    },

    draw(camera) {
      const { position } = camera;
      air.visible = isFirst || Math.hypot(position.x - DARK.x, position.z - DARK.z) < SEEN;
      isFirst = false;
      if (!air.visible) return;
      const lifted = liftedShare();
      pale.copy(look.low).lerp(look.cloud, 0.6).multiplyScalar(1.25);
      for (const veil of mists) {
        const { x, z, phase } = veil.home;
        veil.position.x = x + Math.sin(time * 0.05 + phase) * 4;
        const far = Math.hypot(position.x - veil.position.x, position.z - z);
        const low = smooth((0.3 - (position.y - veil.position.y) / far) / 0.2); // from above they would be stripes
        veil.material.opacity = MIST_MOST * (1 - 0.7 * lifted) * low * smooth((far - MIST_SEEN[0]) / (MIST_SEEN[1] - MIST_SEEN[0])) * smooth((MIST_SEEN[3] - far) / (MIST_SEEN[3] - MIST_SEEN[2]));
        veil.visible = veil.material.opacity > 0.01;
        veil.material.color.copy(pale);
        veil.rotation.y = Math.atan2(position.x - veil.position.x, position.z - z);
      }
      rays.uniforms.clock.value = time;
      rays.uniforms.tint.value.copy(look.light).multiplyScalar(0.05 * look.power * (1 - 0.8 * look.cover));
      camera.getWorldDirection(forward);
      eyes.update(step, position, forward);
      eyeView.uniforms.power.value = Math.max(darkness.share, look.stars * 0.8) * (1 - lifted);
      eyeView.draw(camera);
      ravenView.draw();
    },
  };
}
