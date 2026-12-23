// The garden: land, grass, flowers, ponds, sky, sun and clouds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight, pondAt, pondRadius, waterHeight, waveHeight, TOWERS, HOUSES, PONDS } from './ground.js';
import { createLand, createLandMap } from './land.js';
import { createTower, createHouse } from './buildings.js';
import { createForest, forestSites } from './forest.js';
import { createForestView } from './forest-view.js';

const GRASS_COUNT = 60000;
const FLOWER_COUNT = 80;
const GREEN_RADIUS = 58;
const SUN_DIRECTION = new THREE.Vector3(-0.35, 0.55, -0.75).normalize();
const FLOWER_COLORS = ['#ff5d8f', '#ffd23f', '#ffffff', '#b57bff', '#ff7b39'];
const RING_COUNT = 12;
const RING_TIME = 2.2;
const BURNT = new THREE.Color('#2a2218');

const wind = { time: { value: 0 }, storm: { value: new THREE.Vector4(0, 0, 0, 0) } };

// Makes a material bend with the wind, and swirl around the storm.
function addWind(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = wind.time;
    shader.uniforms.storm = wind.storm;
    shader.vertexShader = `uniform float time;\nuniform vec4 storm;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      `vec4 bent = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
      float bend = position.y * position.y;
      bent.x += sin(time * 1.7 + bent.x * 0.4 + bent.z * 0.3) * 0.13 * bend;
      vec2 toStorm = bent.xz - storm.xy;
      float pull = storm.w * exp(-dot(toStorm, toStorm) / 60.0);
      bent.xz += normalize(vec2(-toStorm.y, toStorm.x) + 0.001) * pull * bend * 0.7;
      vec4 mvPosition = viewMatrix * bent;
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return material;
}

// The surface of a pond, up to its uneven shore
function waterGeometry(pond) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    const radius = pondRadius(pond, angle);
    shape.lineTo(Math.cos(angle) * radius, -Math.sin(angle) * radius);
  }
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

function grassGeometry() {
  const points = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * 2.4;
    const x = Math.cos(angle) * 0.13;
    const z = Math.sin(angle) * 0.13;
    const side = [Math.cos(angle * 1.7) * 0.035, Math.sin(angle * 1.7) * 0.035];
    points.push(x - side[0], 0, z - side[1], x + side[0], 0, z + side[1], x * 1.9, 0.7 + (i % 3) * 0.15, z * 1.9);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  // Normals point up, so blades are lit like the ground below them.
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

function flowerGeometry() {
  const paint = (geometry, hex) => {
    const color = new THREE.Color(hex);
    const count = geometry.attributes.position.count;
    const colors = Array.from({ length: count }, () => color.toArray()).flat();
    return geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  };
  const parts = [paint(new THREE.CylinderGeometry(0.02, 0.025, 0.9, 5).translate(0, 0.45, 0), '#3f8f35')];
  for (let i = 0; i < 6; i++) {
    const petal = new THREE.SphereGeometry(0.13, 7, 5).scale(1.2, 0.4, 0.85).translate(0.17, 0.92, 0);
    parts.push(paint(petal.rotateY((i / 6) * Math.PI * 2), '#ffffff'));
  }
  parts.push(paint(new THREE.SphereGeometry(0.1, 8, 6).translate(0, 0.95, 0), '#ffcf33'));
  return mergeGeometries(parts);
}

// Many copies of one plant that can be burnt and regrown.
function createField(geometry, material, spots) {
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  function place(i, size, color) {
    const spot = spots[i];
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.y = spot.angle;
    dummy.scale.setScalar(spot.size * size);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color);
  }
  spots.forEach((spot, i) => place(i, 1, spot.color));
  mesh.change = (isHit, size, burnt) => {
    spots.forEach((spot, i) => {
      if (!isHit(spot)) return;
      spot.burnt = burnt ?? spot.burnt;
      place(i, size, spot.burnt ? BURNT : spot.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
  return mesh;
}

const isWithin = (point, radius) => (spot) => Math.hypot(spot.x - point.x, spot.z - point.z) < radius;

function plantSpot(x, z, size, color) {
  return { x, z, y: groundHeight(x, z), angle: Math.random() * 6.28, size, color };
}

function isFree(x, z) {
  const pond = pondAt(x, z);
  if (pond && groundHeight(x, z) < waterHeight(pond) + 0.1) return false;
  if (TOWERS.some((t) => Math.hypot(x - t.x, z - t.z) < 2.6)) return false;
  return !HOUSES.some((h) => Math.abs(x - h.x) < 3.7 && Math.abs(z - h.z) < 2.9);
}

function grassSpots() {
  const spots = [];
  while (spots.length < GRASS_COUNT) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.sqrt(Math.random()) * GREEN_RADIUS;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    if (!isFree(x, z)) continue;
    const color = new THREE.Color('#6cc044').offsetHSL(Math.random() * 0.04 - 0.02, 0, Math.random() * 0.1 - 0.05);
    spots.push(plantSpot(x, z, 0.45 + Math.random() * 0.4, color));
  }
  return spots;
}

function flowerSpots() {
  const spots = [];
  while (spots.length < FLOWER_COUNT) {
    const cx = (Math.random() - 0.5) * 60;
    const cz = (Math.random() - 0.5) * 60;
    const color = new THREE.Color(FLOWER_COLORS[spots.length % FLOWER_COLORS.length]);
    for (let i = 0; i < 8 && spots.length < FLOWER_COUNT; i++) {
      const x = cx + (Math.random() - 0.5) * 4;
      const z = cz + (Math.random() - 0.5) * 4;
      if (isFree(x, z)) spots.push(plantSpot(x, z, 0.8 + Math.random() * 0.5, color));
    }
  }
  return spots;
}

function createSky(scene) {
  scene.background = new THREE.Color('#8fd3f5');
  scene.fog = new THREE.FogExp2('#b5e2f2', 0.0016);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(75, 24, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0a0').multiplyScalar(2), fog: false }),
  );
  sun.position.copy(SUN_DIRECTION).multiplyScalar(1500);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(110, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#ffe27a', fog: false, transparent: true, opacity: 0.3, depthWrite: false }),
  );
  sun.add(halo);
  scene.add(sun);

  const cloudMaterial = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#aab8c4', fog: false });
  const clouds = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 5; j++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + Math.random() * 3, 2), cloudMaterial);
      puff.position.set((j - 2) * 4.5, Math.random() * 2, Math.random() * 4);
      puff.scale.y = 0.65;
      cloud.add(puff);
    }
    const angle = (i / 9) * Math.PI * 2;
    cloud.position.set(Math.cos(angle) * 700, 260 + Math.random() * 90, Math.sin(angle) * 700);
    cloud.scale.setScalar(6);
    cloud.rotation.y = -angle + Math.PI / 2;
    clouds.add(cloud);
  }
  scene.add(clouds);
  return clouds;
}

// Rings that spread over a pond after a splash. Only a picture; they push nothing.
function createRings(scene) {
  const geometry = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: RING_COUNT }, () => {
    const material = new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    mesh.age = Infinity;
    scene.add(mesh);
    return mesh;
  });
  let next = 0;
  return {
    add(point, strength) {
      for (let i = 0; i < 3; i++) {
        const ring = rings[next++ % RING_COUNT];
        ring.position.copy(point);
        ring.age = -i * 0.3;
        ring.strength = Math.min(1, strength / 8);
      }
    },
    update(dt) {
      for (const ring of rings) {
        ring.age += dt;
        ring.visible = ring.age > 0 && ring.age < RING_TIME;
        if (!ring.visible) continue;
        const pond = pondAt(ring.position.x, ring.position.z);
        ring.position.y = waveHeight(pond, wind.time.value) + 0.03;
        ring.scale.setScalar(0.3 + ring.age * (1 + ring.strength));
        ring.material.opacity = 0.6 * (1 - ring.age / RING_TIME) * (0.4 + ring.strength);
      }
    },
  };
}

export function createWorld(scene) {
  const clouds = createSky(scene);
  scene.add(new THREE.HemisphereLight('#dff4ff', '#6d9a4a', 1.7));
  const sunlight = new THREE.DirectionalLight('#fff1d0', 2.4);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.normalBias = 0.06;
  Object.assign(sunlight.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 160 });
  scene.add(sunlight, sunlight.target);

  const land = createLand(createLandMap(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(land);
  const grass = createField(grassGeometry(), addWind(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), grassSpots());
  const flowers = createField(flowerGeometry(), addWind(new THREE.MeshLambertMaterial({ vertexColors: true })), flowerSpots());
  scene.add(grass, flowers);

  const rings = createRings(scene);
  const waterMaterial = new THREE.MeshPhongMaterial({ color: '#3fb4e0', transparent: true, opacity: 0.82, shininess: 120 });
  const ponds = PONDS.map((pond) => {
    const water = new THREE.Mesh(waterGeometry(pond), waterMaterial);
    water.position.set(pond.x, waterHeight(pond), pond.z);
    water.receiveShadow = true;
    scene.add(water);
    return water;
  });

  const structures = [
    createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f'),
    createTower(TOWERS[1].x, TOWERS[1].z, '#3f6fd1'),
    createHouse(HOUSES[0].x, HOUSES[0].z, '#d9743a'),
    createHouse(HOUSES[1].x, HOUSES[1].z, '#8a5bc4'),
  ];

  let forget = () => {};
  const forest = createForest(structures, forestSites(), { onSleep: (structure) => forget(structure) });
  const forestView = createForestView(scene, forest.sites, () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));

  return {
    structures,
    forest,
    set onSleep(listener) { forget = listener; },
    get wind() { return { time: wind.time.value, storm: wind.storm.value }; },

    burnPlants(point, radius) {
      for (const field of [grass, flowers]) field.change(isWithin(point, radius), 0.4, true);
    },

    cutPlants(plane) {
      const middle = new THREE.Vector3();
      const isHit = (spot) => plane.isCrossed(middle.set(spot.x, spot.y + 0.35, spot.z), 0.45);
      for (const field of [grass, flowers]) field.change(isHit, 0.35);
    },

    regrowPlants(point, radius) {
      for (const field of [grass, flowers]) field.change(isWithin(point, radius), 1, false);
    },

    addRings: rings.add,

    setStorm(position, strength) {
      wind.storm.value.set(position.x, position.z, 0, strength);
    },

    // Call this last, when everything knows where it is.
    draw: (camera) => forestView.draw(camera),

    update(dt, playerPosition) {
      wind.time.value += dt;
      forest.update(dt, playerPosition);
      clouds.rotation.y += dt * 0.004;
      ponds.forEach((water, i) => {
        water.position.y = waveHeight(PONDS[i], wind.time.value);
      });
      rings.update(dt);
      land.update(playerPosition);
      // Shadows only need to be sharp around the player. Whole steps stop them shimmering.
      sunlight.target.position.set(Math.round(playerPosition.x / 4) * 4, 0, Math.round(playerPosition.z / 4) * 4);
      sunlight.position.copy(sunlight.target.position).addScaledVector(SUN_DIRECTION, 80);
    },
  };
}
