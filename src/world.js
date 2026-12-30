// The world: puts land, plants, water, sky, trees and buildings together, and lights them.
import * as THREE from 'three';
import { lightDirection } from './day.js';
import { weather } from './paint.js';
import { groundHeight, TOWERS, HOUSES } from './ground.js';
import { createFogVeils } from './fog-veils.js';
import { createFarLand } from './far-land.js';
import { createStoneFoam } from './stone-foam.js';
import { createFarWaterfall } from './far-waterfall.js';
import { createFarForest } from './far-forest.js';
import { createLand } from './land.js';
import { createMountainClouds } from './mountain-clouds.js';
import { createPlants } from './plants.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createCrops } from './crops.js';
import { createDarkAir } from './dark-air.js';
import { createFieldFire } from './field-fire.js';
import { createLilies, createLiliesView } from './lilies.js';
import { createWaterfall } from './waterfall.js';
import { createTower, createHouse } from './buildings.js';
import { createFoliage, loadPictures } from './foliage.js';
import { forestSites, growthSites, plantedTree } from './forest.js';
import { createForestView } from './forest-view.js';
import { gardenSites, orchardTrees } from './house-gardens.js';
import { hollowSites } from './hollow-tree.js';
import { iceCaveSites } from './ice-cave.js';
import { createHouseLife } from './house-life.js';
import { updateMotion } from './motion.js';
import { createSleepers } from './sleepers.js';
import { villageSites } from './villages.js';
import { createVillageView } from './village-view.js';
import { fieldSites } from './field-things.js';
import { canalSites } from './canal.js';
import { castleSites, createCastle } from './castle.js';
import { townSites } from './town.js';
import { ringSites } from './stone-ring.js';

// storm: x and z of the whirlwind; the wind of the weather, from 0 to 1; the strength of the whirlwind
const wind = { time: { value: 0 }, storm: { value: new THREE.Vector4(0, 0, 0, 0) } };

const [METEOR_LIGHT, SNOW_LIGHT] = [new THREE.Color('#ffd9a0'), new THREE.Color('#7df0c8')]; // what the sky throws on the land
const FLASH_LIGHT = 0.25; // so much brighter the land gets in a flash; more would harm sensitive eyes

// Lets the page answer and move between two long pieces of work
const breath = () => new Promise((done) => setTimeout(done));

// look: the colours of this moment, see day.js. landMap: a promise, see land-maps.js; the sky is made in the meantime
export async function createWorld(scene, look, landMap) {
  const windows = { value: 0 }; // how much they shine
  const sky = createSky(scene, look);
  const skylight = new THREE.HemisphereLight();
  scene.add(skylight);
  const sunlight = new THREE.DirectionalLight(); // at night it is the moonlight
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.normalBias = 0.06;
  Object.assign(sunlight.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 160 });
  scene.add(sunlight, sunlight.target);

  const pictures = loadPictures();
  const maps = await landMap;
  const plants = createPlants(scene, maps, wind, pictures);
  await breath();
  const land = createLand(maps, plants.landMaterial);
  await breath();
  const farLand = createFarLand();
  scene.add(land, farLand, createFarForest());
  await breath();
  const mountainClouds = createMountainClouds(scene, look);
  const fogVeils = createFogVeils(scene, look);

  const water = createWater(scene, plants.groundUniforms, look, sky.events);
  const farWaterfall = createFarWaterfall(scene, plants.groundUniforms, look);
  const waterfall = createWaterfall(scene, plants.groundUniforms, look);

  const structures = [
    createTower(TOWERS[0].x, TOWERS[0].z, '#d1493f'),
    createTower(TOWERS[1].x, TOWERS[1].z, '#3f6fd1'),
    createHouse(HOUSES[0].x, HOUSES[0].z, '#d9743a'),
    createHouse(HOUSES[1].x, HOUSES[1].z, '#8a5bc4'),
  ];

  await breath();

  let flashPower = 0;
  let forget = () => {};
  let regrowFruit = () => {};
  let onMown = () => {};
  let onGrass = () => {};
  let isAway = false; // she is not on the land, see realm.js: nothing of it may change
  const fieldFire = createFieldFire(plants.meadow);
  const plantSites = [...forestSites(), ...orchardTrees().map(({ look, x, z, seed }, i) => plantedTree(look, x, z, seed, i))];
  const buildingSites = [...villageSites(), ...canalSites(), ...fieldSites(), ...townSites(), ...gardenSites(), ...iceCaveSites(), ...ringSites(), ...castleSites(), ...hollowSites()];
  const darkGrowth = growthSites(plantSites);
  const sleepers = createSleepers(structures, [...plantSites, ...darkGrowth, ...buildingSites], { onSleep: (structure) => forget(structure) });
  await breath();
  const pieceMaterials = createFoliage(pictures, wind, false, windows);
  const castle = createCastle(buildingSites.filter((site) => site.village === 'castle'), { sleepers, scene });
  const stoneFoam = createStoneFoam(scene, plants.groundUniforms, plantSites);
  const forestMaterials = createFoliage(pictures, wind, true);
  const forestView = createForestView(scene, [...plantSites, ...darkGrowth], forestMaterials);
  const darkAir = createDarkAir(scene, look, plantSites);
  await breath();
  const movingSites = buildingSites.filter((site) => site.motion);
  let forgetAsleep = () => {};
  const houseLife = createHouseLife(buildingSites, structures, { look, wake: (site) => sleepers.wake({ site }), onWake: (house) => forgetAsleep(house) });
  await breath();
  const villageView = createVillageView(scene, buildingSites, pieceMaterials);

  const crops = createCrops(scene, plants.plantUniforms, wind.storm);
  const lilies = createLilies(buildingSites);
  const liliesView = createLiliesView(scene, lilies, plants.groundUniforms);

  function shine() {
    sunlight.color.copy(look.light);
    sunlight.intensity = look.power;
    skylight.color.copy(look.above);
    skylight.groundColor.copy(look.below);
    const { light, lights } = sky.events; // meteors, and the lights over the snow
    skylight.color.lerp(SNOW_LIGHT, 0.45 * lights).lerp(METEOR_LIGHT, 0.35 * light);
    skylight.intensity = look.ambient * (1 + FLASH_LIGHT * flashPower + 0.3 * light + 0.12 * lights);
    windows.value = look.windows;
    weather.wet.value = look.wet;
    weather.pools.value = look.pools * (1 + 0.18 * look.flood);
    weather.white.value = look.white;
    weather.sheen.value.copy(look.low);
  }

  // Shadows only need to be sharp around the player. Whole steps stop them shimmering.
  function followWithShadows(playerPosition) {
    const [x, z] = [Math.round(playerPosition.x / 4) * 4, Math.round(playerPosition.z / 4) * 4];
    sunlight.target.position.set(x, groundHeight(x, z), z);
    sunlight.position.copy(sunlight.target.position).addScaledVector(lightDirection, 80);
  }

  return {
    skyThings: sky.things, // what of the world goes with her when she leaves the land
    structures,
    darkAir, // of the dark forest, see dark-air.js
    skyEvents: sky.events, // what shines in the sky now, see sky-events.js
    farShape: sky.farShape, // the one behind the mountains; its power says how brightly she glows
    plantSites,
    buildingSites,
    sleepers,
    castle, // see castle.js
    pieceMaterials,
    forestMaterials,
    groundUniforms: plants.groundUniforms,
    set onSleep(listener) { forget = listener; },
    houseLife,
    set onHouseWakes(listener) { forgetAsleep = listener; },
    set onRegrow(listener) { regrowFruit = listener; },
    get wind() { return { time: wind.time.value, storm: wind.storm.value }; },

    // Away from the land: it sleeps, and only the sky goes on (updateAloft, drawAloft instead of update, draw).
    setAway(value) {
      isAway = sleepers.isFrozen = value;
    },
    updateAloft(dt, playerPosition, clock) {
      wind.time.value += dt * (1 + 0.5 * look.wind);
      sky.update(dt, playerPosition, clock);
      shine();
      followWithShadows(playerPosition);
    },
    drawAloft(camera) { sky.draw(camera, false); },

    burnPlants(point, radius) {
      if (isAway) return;
      plants.meadow.burn(point, radius);
      fieldFire.ignite(point, radius);
    },
    set onMown(listener) { onMown = listener; }, // gets the plants of fields that a slash has cut
    set onGrass(listener) { onGrass = listener; }, // gets the middle of the grass it has cut, and how much
    cutPlants(plane) {
      if (isAway) return;
      const at = { x: 0, z: 0 };
      let count = 0;
      const mown = plants.meadow.cut(plane, (x, z) => {
        at.x += x;
        at.z += z;
        count++;
      });
      if (count > 0) onGrass({ x: at.x / count, y: groundHeight(at.x / count, at.z / count) + 0.3, z: at.z / count }, count);
      if (mown.length > 0) onMown(mown);
    },
    burnFields(dt, effects) { fieldFire.update(dt, look, effects); },
    fieldFire,
    isGrown: (x, z) => plants.meadow.heightAt(x, z) > 0.7 && !plants.meadow.isBurnt(x, z) && plants.meadow.grownAt(x, z) > 0.5,
    pullPlant: plants.meadow.hurt,
    regrowPlants(point, reach) {
      if (isAway) return;
      plants.meadow.regrow(point, reach);
      fieldFire.putOut(point, reach);
      regrowFruit(point, reach);
    },
    meltSnow(point, radius) { if (!isAway) plants.meadow.melt(point, radius); },
    pressed: plants.pressed,
    meadow: plants.meadow, // for spells
    bushAt: plants.bushAt,

    addRings: water.addRings,
    lilies,
    crops,
    waterfall,

    // Lightning in the clouds. way: where. power: from 0 to 1, see storm.js
    flash(way, power) {
      flashPower = power;
      sky.flash(way, power);
    },

    setStorm(position, strength) {
      wind.storm.value.set(position.x, position.z, wind.storm.value.z, strength);
    },

    // Call this last, when everything knows where it is.
    draw(camera) {
      sky.draw(camera);
      mountainClouds.draw(camera);
      fogVeils.draw(camera);
      forestView.draw(camera);
      darkAir.draw(camera);
      villageView.draw(camera);
      plants.draw(camera);
      liliesView.draw();
      crops.draw(camera);
    },

    update(dt, playerPosition, playerVelocity, clock) { // clock: seconds since sunrise
      wind.time.value += dt * (1 + 0.5 * look.wind); // everything sways and flows quicker
      wind.storm.value.z = look.wind;
      sleepers.update(dt, playerPosition, playerVelocity);
      castle.update(dt, playerPosition);
      updateMotion(movingSites, dt);
      houseLife.update(dt, playerPosition, wind.storm.value);
      darkAir.update(dt, playerPosition);
      plants.meadow.settle(dt, look.snow);
      plants.meadow.grow(dt);
      plants.pressed.update(dt, playerPosition, playerVelocity, structures);
      sky.update(dt, playerPosition, clock);
      mountainClouds.update(dt);
      fogVeils.update(dt);
      water.update(dt, wind.time.value);
      lilies.update(dt, playerPosition, wind.storm.value, look);
      farWaterfall.update();
      stoneFoam.update();
      waterfall.update(dt, { feet: playerPosition, storm: wind.storm.value, structures });
      land.update(playerPosition);
      farLand.update(playerPosition);
      shine();
      followWithShadows(playerPosition);
    },
  };
}
