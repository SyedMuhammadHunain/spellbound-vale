// What hangs in the air round the temple: its rock, the painted clouds that hide the rock's foot, soft rays between the
// columns, motes of light, the sheen on the mirrors and the warm glint that is seen from the land. Six draw calls; the
// marble itself is pieces, see sky-temple-shapes.js. The weather that wets and mirrors is that of all the world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chance, noise } from './noise.js';
import { createPaint } from './paint.js';
import { paintCloud } from './sky.js';
import { FLOOR, GARDEN, gardenPlaces, GREAT_MIRROR, MIDDLE, MIRROR, mirrorPlaces, RADIUS } from './sky-temple.js';

const ROCK = { deep: 17, colors: ['#cfc6e4', '#b3a9d2', '#958cbc', '#e4dbe8'] };
// Rings of clouds: how many, how far out, how far under the floor, how wide each is
const CLOUDS = [[17, 20, 9.5, 17], [13, 27, 13, 24], [8, 13, 18, 30]];
const RAYS = 7;
const MOTES = 160;
const { sin, cos, PI } = Math;

// A rock that hangs in the air: rings of points that draw in towards a point below, rough all over.
function rockGeometry([cx, cz], radius, deep, seed) {
  const [around, down] = [Math.round(radius * 1.8), 9];
  const points = [];
  for (let j = 0; j <= down; j++) {
    const share = j / down;
    for (let i = 0; i < around; i++) {
      const a = ((i + (j % 2) / 2) / around) * PI * 2;
      const rough = j === 0 ? 1 : 0.78 + 0.5 * chance(i, j, seed);
      const r = radius * (j === 0 ? 0.985 : (1 - share ** 1.35 * 0.93) * rough);
      const y = -0.45 - share * deep - (j && j < down ? (chance(i, j, seed + 1) - 0.5) * (deep / down) * 1.6 : 0);
      points.push(new THREE.Vector3(cx + sin(a) * r, y, cz + cos(a) * r));
    }
  }
  const out = [];
  const colors = [];
  const color = new THREE.Color();
  const tri = (a, b, c, n) => {
    const row = (p) => Math.min(1, -p.y / deep);
    color.set(ROCK.colors[n % 7 === 0 ? 3 : Math.min(2, Math.floor((row(a) + row(b) + row(c)) * 0.9 + chance(n, seed, 5) * 0.7))]);
    for (const p of [a, b, c]) {
      out.push(p.x, p.y, p.z);
      colors.push(color.r, color.g, color.b);
    }
  };
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < around; i++) {
      const [a, b] = [points[j * around + i], points[j * around + ((i + 1) % around)]];
      const [c, d] = [points[(j + 1) * around + i], points[(j + 1) * around + ((i + 1) % around)]];
      tri(a, c, b, i + j * around);
      tri(b, c, d, i + j * around + 3);
    }
  }
  const tip = new THREE.Vector3(cx, -deep - radius * 0.3, cz);
  for (let i = 0; i < around; i++) tri(points[down * around + i], tip, points[down * around + ((i + 1) % around)], i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Seen from below: a golden rim round a floor, and roots and leafy vines that hang from it. In one geometry with the rock.
function hangings([cx, cz], radius, seed) {
  const list = [];
  const add = (geometry, color, x, y, z) => {
    const own = geometry.index ? geometry.toNonIndexed() : geometry;
    own.deleteAttribute('uv');
    own.translate(x, y, z);
    const tone = new THREE.Color(color);
    own.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: own.attributes.position.count }, () => tone.toArray()).flat(), 3));
    list.push(own);
  };
  add(new THREE.CylinderGeometry(radius + 0.25, radius + 0.1, 0.75, Math.round(radius * 2.4), 1, true), '#f2bc48', cx, -0.75, cz);
  add(new THREE.TorusGeometry(radius + 0.2, 0.22, 5, Math.round(radius * 2.4)).rotateX(PI / 2), '#ffe08a', cx, -1.15, cz);
  const count = Math.round(radius * 1.5);
  for (let i = 0; i < count; i++) {
    const a = ((i + chance(i, seed, 2) * 0.7) / count) * PI * 2;
    const long = 2.5 + chance(i, seed, 3) * radius * 0.45;
    const [x, z] = [cx + sin(a) * (radius - 0.1), cz + cos(a) * (radius - 0.1)];
    const isRoot = i % 4 === 0;
    add(new THREE.CylinderGeometry(isRoot ? 0.24 : 0.07, 0.02, long, 4), isRoot ? '#8a6a52' : '#4f8f4a', x, -1 - long / 2, z);
    if (isRoot) continue;
    for (let y = 0.5; y < long; y += 0.75) {
      const turn = y * 4 + i;
      add(new THREE.OctahedronGeometry(0.42 - 0.22 * (y / long), 0).scale(1, 0.55, 1), ['#6cc05a', '#8fd46a', '#4fa35a', '#f4a8c8'][(i + Math.round(y)) % 4], x + sin(turn) * 0.24, -1 - y, z + cos(turn) * 0.24);
    }
  }
  return mergeGeometries(list);
}

// Falls of water that leave the terrace and turn to mist: drawn with the rays, marked by 1 in `fall`.
function falls() {
  const marked = (geometry, fall) => geometry.setAttribute('fall', new THREE.Float32BufferAttribute(new Array(geometry.attributes.position.count).fill(fall), 1));
  const list = [[0.95, 2.6], [-0.95, 2.2], [2.45, 1.8], [-2.3, 2]].map(([a, wide]) => marked(
    new THREE.PlaneGeometry(wide, 26).rotateY(a).translate(MIDDLE.x + sin(a) * (RADIUS + 0.45), FLOOR - 13.4, MIDDLE.z + cos(a) * (RADIUS + 0.45)), 1));
  return { list, marked };
}

// A soft round spot of light, for the glint and the motes
function spotTexture() {
  const size = 32;
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const far = Math.hypot(i + 0.5 - size / 2, j + 0.5 - size / 2) / (size / 2);
      data[(j * size + i) * 4 + 3] = 255 * Math.max(0, 1 - far) ** 1.6;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const additive = (options) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...options });

function createClouds() {
  const meshes = [0, 1].map((kind) => {
    const map = new THREE.DataTexture(paintCloud(kind + 1, 256, 128), 256, 128);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = map.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  });
  const puffs = [[], []];
  CLOUDS.forEach(([count, out, under, wide], ring) => {
    for (let i = 0; i < count; i++) {
      const angle = ((i + chance(i, ring, 3) * 0.5) / count) * PI * 2;
      puffs[(i + ring) % 2].push({
        angle, out: out + (chance(i, ring, 7) - 0.5) * 8, y: FLOOR - under - (chance(i, ring, 4) - 0.5) * 6,
        wide: wide * (0.7 + 0.6 * chance(i, ring, 6)), drift: 0.008 + 0.006 * ring,
      });
    }
  });
  for (const g of gardenPlaces) { // and a small one under each garden
    puffs[0].push({ angle: g.angle, out: GARDEN.out, y: FLOOR - 13, wide: 17, drift: 0 });
  }
  const plane = new THREE.PlaneGeometry(1, 0.5);
  return puffs.map((list, kind) => {
    const mesh = new THREE.InstancedMesh(plane, meshes[kind], list.length);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return { mesh, list };
  });
}

// Shafts of light that stand between the columns, brightest in the middle and gone at both ends
function createRays() {
  const shafts = Array.from({ length: RAYS }, (_, i) => {
    const a = ((i * 2 + 1) / (RAYS * 2)) * PI * 2 + 0.35;
    const [x, z] = [MIDDLE.x + sin(a) * (RADIUS - 4), MIDDLE.z + cos(a) * (RADIUS - 4)];
    return new THREE.PlaneGeometry(1.4 + 1.6 * chance(i, 1, 8), 17).rotateZ(0.32).rotateY(a + PI / 2).translate(x, FLOOR + 7.4, z);
  });
  const water = falls();
  const material = new THREE.ShaderMaterial(additive({
    blending: THREE.NormalBlending,
    uniforms: { strength: { value: 0 }, color: { value: new THREE.Color() }, time: { value: 0 } },
    vertexShader: 'attribute float fall; varying float isFall; varying vec2 at; void main() { at = uv; isFall = fall; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float strength; uniform vec3 color; uniform float time; varying vec2 at; varying float isFall;
      void main() {
        if (isFall > 0.5) {
          float run = 0.5 + 0.5 * sin(at.y * 46.0 + time * 9.0 + sin(at.x * 23.0) * 3.0);
          float shape = smoothstep(0.0, 0.3, at.x) * smoothstep(1.0, 0.7, at.x) * smoothstep(0.0, 0.55, at.y);
          gl_FragColor = vec4(mix(vec3(0.45, 0.72, 0.95), vec3(1.0), run * 0.7), shape * (0.55 + 0.35 * run));
          return;
        }
        float across = pow(sin(at.x * 3.14159), 2.0) * (0.75 + 0.25 * sin(at.x * 17.0 + time * 0.3));
        gl_FragColor = vec4(color, across * smoothstep(0.0, 0.45, at.y) * smoothstep(1.0, 0.6, at.y) * strength);
      }`,
  }));
  const mesh = new THREE.Mesh(mergeGeometries([...shafts.map((s) => water.marked(s, 0)), ...water.list]), material);
  mesh.renderOrder = 3;
  return mesh;
}

// A slanting gleam that wanders over the glass of each mirror, and of the great one
function createSheen() {
  const places = [
    ...mirrorPlaces.map((m) => ({ at: m.glass, turn: m.angle + PI, size: [MIRROR.wide * 0.86, MIRROR.high * 0.86] })),
    { at: new THREE.Vector3(MIDDLE.x, FLOOR + GREAT_MIRROR.radius + 1.3, MIDDLE.z - GREAT_MIRROR.out), turn: 0, size: [GREAT_MIRROR.radius * 1.9, GREAT_MIRROR.radius * 1.9] },
  ];
  const material = new THREE.ShaderMaterial(additive({
    uniforms: { time: { value: 0 }, strength: { value: 1 } },
    vertexShader: 'varying vec2 at; varying float n; void main() { at = uv; n = float(gl_InstanceID); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time; uniform float strength; varying vec2 at; varying float n;
      void main() {
        float oval = smoothstep(1.0, 0.82, length(at * 2.0 - 1.0));
        float run = fract(time * 0.09 + n * 0.37) * 3.0 - 1.0;
        float gleam = smoothstep(0.16, 0.0, abs(at.x + at.y * 0.55 - run)) + 0.5 * smoothstep(0.07, 0.0, abs(at.x + at.y * 0.55 - run - 0.3));
        vec3 color = mix(vec3(0.3, 0.5, 0.85), vec3(1.0, 0.95, 0.8), gleam);
        gl_FragColor = vec4(color, oval * (0.14 + 0.1 * at.y + 0.5 * gleam) * strength);
      }`,
  }));
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, places.length);
  const [matrix, turn] = [new THREE.Matrix4(), new THREE.Quaternion()];
  const up = new THREE.Vector3(0, 1, 0);
  places.forEach(({ at, turn: angle, size }, i) => {
    turn.setFromAxisAngle(up, angle);
    const ahead = new THREE.Vector3(0, 0, 0.08).applyQuaternion(turn);
    mesh.setMatrixAt(i, matrix.compose(at.clone().add(ahead), turn, new THREE.Vector3(size[0], size[1], 1)));
  });
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return { mesh, places, matrix };
}

// scene: a three.js scene. structures: those of the temple, to know which mirrors are still there.
export function createTempleView(scene, structures = []) {
  const rock = new THREE.Mesh(
    mergeGeometries([rockGeometry([0, 0], RADIUS, ROCK.deep, 40), hangings([0, 0], RADIUS, 11),
      ...gardenPlaces.flatMap((g, i) => {
        const at = [sin(g.angle) * GARDEN.out, cos(g.angle) * GARDEN.out];
        return [rockGeometry(at, GARDEN.radius, 7, 50 + i), hangings(at, GARDEN.radius, 60 + i)];
      })]),
    createPaint({ vertexColors: true, emissive: '#2a2440' }),
  );
  rock.position.set(MIDDLE.x, FLOOR, MIDDLE.z);
  rock.receiveShadow = true;
  const clouds = createClouds();
  const rays = createRays();
  const sheen = createSheen();
  const spot = spotTexture();

  const motePlaces = new Float32Array(MOTES * 3);
  const motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial(additive({ map: spot, size: 0.22, color: '#ffdf9a', opacity: 0.85 })));
  motes.geometry.setAttribute('position', new THREE.BufferAttribute(motePlaces, 3).setUsage(THREE.DynamicDrawUsage));
  motes.frustumCulled = false;

  // The warm light over the temple, seen from all the land
  const glint = new THREE.Sprite(new THREE.SpriteMaterial(additive({ map: spot, color: '#ffd48a', fog: false })));
  glint.position.set(MIDDLE.x, FLOOR + 27, MIDDLE.z);

  const things = [rock, rays, sheen.mesh, motes, glint, ...clouds.map((c) => c.mesh)];
  scene.add(...things);

  const [matrix, turn, place, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  const up = new THREE.Vector3(0, 1, 0);
  const tone = new THREE.Color();
  const nowhere = new THREE.Matrix4().makeScale(0, 0, 0);
  let time = 0;
  let untilMirrors = 0;

  function mirrorsGone() {
    const glass = structures.filter((s) => s.site.part === 'templeMirror' || s.site.part === 'templeGreatMirror');
    sheen.places.forEach((p, i) => {
      const own = glass.find((s) => Math.hypot(s.site.x - p.at.x, s.site.z - p.at.z) < 1);
      if (!own) return;
      const shards = own.pieces.filter((q) => q.layer >= 2 && q.layer <= 5 && q.shape !== 'thorn');
      const isWhole = shards.filter((q) => q.state === 'solid').length > shards.length * 0.7;
      if (!isWhole) sheen.mesh.setMatrixAt(i, nowhere);
      else {
        turn.setFromAxisAngle(up, i < MIRROR.count ? mirrorPlaces[i].angle + PI : 0);
        place.set(0, 0, 0.08).applyQuaternion(turn).add(p.at);
        sheen.mesh.setMatrixAt(i, matrix.compose(place, turn, size.set(p.size[0], p.size[1], 1)));
      }
    });
    sheen.mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    things,
    // look: the colours of this moment, see day.js. eye: where the camera is.
    update(dt, look, eye) {
      time += dt;
      const night = look.stars;
      const clear = 1 - Math.max(look.rain, look.cover ?? 0);
      for (const { mesh, list } of clouds) {
        // Heavy blue-grey in rain, moonlit at night
        mesh.material.color.copy(look.cloud).lerp(tone.set('#5d6c94'), look.rain * 0.65);
        list.forEach((puff, i) => {
          const angle = puff.angle + time * puff.drift;
          place.set(MIDDLE.x + sin(angle) * puff.out, puff.y + sin(time * 0.25 + i) * 0.4, MIDDLE.z + cos(angle) * puff.out);
          turn.setFromAxisAngle(up, Math.atan2(eye.x - place.x, eye.z - place.z));
          mesh.setMatrixAt(i, matrix.compose(place, turn, size.set(puff.wide, puff.wide * 1.15, 1)));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      rays.material.uniforms.time.value = sheen.mesh.material.uniforms.time.value = time;
      rays.material.uniforms.strength.value = (night > 0.5 ? 0.16 : 0.26) * clear;
      rays.material.uniforms.color.value.set(night > 0.5 ? '#8fb0ff' : '#ffe2a8');
      sheen.mesh.material.uniforms.strength.value = 0.75 + 0.25 * night;
      for (let i = 0; i < MOTES; i++) {
        const a = chance(i, 1, 9) * PI * 2 + time * 0.02 * (chance(i, 2, 9) - 0.5);
        const r = Math.sqrt(chance(i, 3, 9)) * (RADIUS + 3);
        const rise = (chance(i, 4, 9) * 8 + time * (0.12 + 0.2 * chance(i, 5, 9))) % 8;
        motePlaces.set([MIDDLE.x + sin(a) * r + noise(i, time * 0.2, 4), FLOOR + 0.2 + rise, MIDDLE.z + cos(a) * r], i * 3);
      }
      motes.geometry.attributes.position.needsUpdate = true;
      motes.material.opacity = 0.5 + 0.35 * night;
      // Far away it is a small sun; close by it would only dazzle.
      const far = Math.hypot(eye.x - MIDDLE.x, eye.z - MIDDLE.z);
      const seen = THREE.MathUtils.smoothstep(far, 50, 160);
      glint.scale.setScalar(6 + far * 0.025);
      glint.material.opacity = seen * (0.55 + 0.45 * night);
      glint.visible = rock.visible && seen > 0;
      if ((untilMirrors -= dt) <= 0) {
        untilMirrors = 0.25;
        mirrorsGone();
      }
    },
    set isVisible(value) { for (const thing of things) thing.visible = value; },
    dispose() {
      scene.remove(...things);
      for (const thing of things) {
        thing.geometry.dispose();
        thing.material.map?.dispose();
        thing.material.dispose();
      }
    },
  };
}
