// The world: puts land, plants, water, sky, trees and buildings together, and lights them.
import * as THREE from 'three';
import { GROUND_LIGHT, SKY_LIGHT } from './paint.js';
import { TOWERS, HOUSES } from './ground.js';
import { createLand, createLandMap } from './land.js';
import { createPlants } from './plants.js';
import { createSky, SUN_DIRECTION } from './sky.js';
import { createWater } from './water.js';
import { createTower, createHouse } from './buildings.js';
import { createFoliage, loadPictures } from './foliage.js';
import { forestSites } from './forest.js';
import { createForestView } from './forest-view.js';
import { updateMotion } from './motion.js';
import { createSleepers } from './sleepers.js';
import { villageSites } from './villages.js';
import { createVillageView } from './village-view.js';

const wind = { time: { value: 0 }, storm: { value: new THREE.Vector4(0, 0, 0, 0) } };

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

  const water = createWater(scene, plants.groundUniforms);

  const structures = [
    createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f'),
    createTower(TOWERS[1].x, TOWERS[1].z, '#3f6fd1'),
    createHouse(HOUSES[0].x, HOUSES[0].z, '#d9743a'),
    createHouse(HOUSES[1].x, HOUSES[1].z, '#8a5bc4'),
  ];

  let forget = () => {};
  const plantSites = forestSites();
  const buildingSites = villageSites();
  const sleepers = createSleepers(structures, [...plantSites, ...buildingSites], { onSleep: (structure) => forget(structure) });
  const pieceMaterials = createFoliage(pictures, wind, false);
  const forestView = createForestView(scene, plantSites, createFoliage(pictures, wind, true));
  const movingSites = buildingSites.filter((site) => site.motion);
  const villageView = createVillageView(scene, buildingSites, pieceMaterials);

  return {
    structures,
    sleepers,
    pieceMaterials,
    set onSleep(listener) { forget = listener; },
    get wind() { return { time: wind.time.value, storm: wind.storm.value }; },

    burnPlants: plants.meadow.burn,
    cutPlants: plants.meadow.cut,
    regrowPlants: plants.meadow.regrow,

    addRings: water.addRings,

    setStorm(position, strength) {
      wind.storm.value.set(position.x, position.z, 0, strength);
    },

    // Call this last, when everything knows where it is.
    draw(camera) {
      sky.draw(camera);
      forestView.draw(camera);
      villageView.draw(camera);
      plants.draw(camera);
    },

    update(dt, playerPosition, playerVelocity) {
      wind.time.value += dt;
      sleepers.update(dt, playerPosition, playerVelocity);
      updateMotion(movingSites, dt);
      sky.update(dt, playerPosition);
      water.update(dt, wind.time.value);
      land.update(playerPosition);
      // Shadows only need to be sharp around the player. Whole steps stop them shimmering.
      sunlight.target.position.set(Math.round(playerPosition.x / 4) * 4, 0, Math.round(playerPosition.z / 4) * 4);
      sunlight.position.copy(sunlight.target.position).addScaledVector(SUN_DIRECTION, 80);
    },
  };
}
