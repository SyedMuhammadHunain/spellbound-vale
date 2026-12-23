// The garden: land, grass, flowers, ponds, sky, sun and clouds.
import * as THREE from 'three';
import { GROUND_LIGHT, SKY_LIGHT } from './paint.js';
import { pondAt, pondRadius, waterHeight, waveHeight, TOWERS, HOUSES, PONDS } from './ground.js';
import { createLand, createLandMap } from './land.js';
import { createPlants } from './plants.js';
import { createSky, SUN_DIRECTION } from './sky.js';
import { createTower, createHouse } from './buildings.js';
import { createFoliage, loadPictures } from './foliage.js';
import { createForest, forestSites } from './forest.js';
import { createForestView } from './forest-view.js';

const RING_COUNT = 12;
const RING_TIME = 2.2;

const wind = { time: { value: 0 }, storm: { value: new THREE.Vector4(0, 0, 0, 0) } };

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
  const sky = createSky(scene);
  scene.add(new THREE.HemisphereLight(SKY_LIGHT, GROUND_LIGHT, 1.9));
  const sunlight = new THREE.DirectionalLight('#fff1d0', 2.4);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.normalBias = 0.06;
  Object.assign(sunlight.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 160 });
  scene.add(sunlight, sunlight.target);

  const landMap = createLandMap();
  const pictures = loadPictures();
  const plants = createPlants(scene, landMap, wind, pictures);
  const land = createLand(landMap, plants.landMaterial);
  scene.add(land);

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
  const forestView = createForestView(scene, forest.sites, createFoliage(pictures, wind, true));

  return {
    structures,
    forest,
    pieceMaterials: createFoliage(pictures, wind, false),
    set onSleep(listener) { forget = listener; },
    get wind() { return { time: wind.time.value, storm: wind.storm.value }; },

    burnPlants: plants.meadow.burn,
    cutPlants: plants.meadow.cut,
    regrowPlants: plants.meadow.regrow,

    addRings: rings.add,

    setStorm(position, strength) {
      wind.storm.value.set(position.x, position.z, 0, strength);
    },

    // Call this last, when everything knows where it is.
    draw(camera) {
      sky.draw(camera);
      forestView.draw(camera);
      plants.draw(camera);
    },

    update(dt, playerPosition) {
      wind.time.value += dt;
      forest.update(dt, playerPosition);
      sky.update(dt, playerPosition);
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
