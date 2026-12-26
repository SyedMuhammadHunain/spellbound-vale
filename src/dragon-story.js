// The story "The sky is afraid" in the world (see region-dragons.js for its words and places): Ysolde, the three torn
// scales, little Nim, the old ridge that is a dragon, the golden eggs, and the friends who fly beside her afterwards.
import * as THREE from 'three';
import { friend } from './dragon-friend.js';
import { createPose, MOSSY } from './dragon-view.js';
import { groundHeight } from './ground.js';
import { PLACES } from './region-dragons.js';

const QUEST = 'dragons';
const TOP = { x: 130, z: 330 };
const PICKS = 3.2; // metres
const NIM_HEARS = 8; // so near a Heal reaches him
const HEALS_TO_WAKE = 3;

const smooth = (now, to, pace, dt) => now + (to - now) * (1 - Math.exp(-dt * pace));
const turnTo = (now, to, pace, dt) => now + Math.atan2(Math.sin(to - now), Math.cos(to - now)) * (1 - Math.exp(-dt * pace));

function dragon(size, build, color) {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, size, build, color, pose: createPose() };
}

// lying or standing, wings folded
function rest(d, place, yaw, stand = 1) {
  Object.assign(d, { x: place.x, y: groundHeight(place.x, place.z), z: place.z, yaw, pitch: 0, roll: 0 });
  Object.assign(d.pose, { stand, fold: 1, flap: 0, neckPitch: 0, neckYaw: 0, headPitch: 0, headYaw: 0, blink: 0, jaw: 0 });
}

// comes softly to a place in the air, looking where it goes (or as it is told when it hangs there)
function flyTo(d, to, dt, time, ahead) {
  const [dx, dy, dz] = [to.x - d.x, to.y - d.y, to.z - d.z];
  const far = Math.hypot(dx, dz);
  d.x = smooth(d.x, to.x, 2, dt);
  d.y = smooth(d.y, to.y, 2, dt);
  d.z = smooth(d.z, to.z, 2, dt);
  d.yaw = turnTo(d.yaw, far > 5 ? Math.atan2(dx, dz) : ahead, 3, dt);
  d.pitch = THREE.MathUtils.clamp(Math.atan2(dy, Math.max(4, far)), -0.35, 0.35);
  Object.assign(d.pose, { stand: 0, fold: 0, flap: 0.6 * Math.sin(time * 4 + d.size), phase: time * 1.6, neckPitch: 0, neckYaw: 0, headPitch: 0, headYaw: 0, blink: 0 });
}

function createScales(kit) {
  const geometry = new THREE.OctahedronGeometry(0.55).scale(0.8, 1.15, 0.2);
  const mesh = kit.add(new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color: '#63a8ff', toneMapped: false }), 3));
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

function createEggs(kit) {
  const { x, z } = PLACES.nest;
  const y = groundHeight(x, z);
  const eggs = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({ color: '#ffd45e', emissive: '#7a4c00' });
  const egg = new THREE.SphereGeometry(0.55, 12, 9).scale(1, 1.35, 1);
  for (const [dx, dz, lean] of [[-0.6, 0.2, 0.2], [0.5, 0.45, -0.15], [0.1, -0.55, 0.1]]) {
    const one = new THREE.Mesh(egg, gold);
    one.position.set(x + dx, y + 0.7, z + dz);
    one.rotation.z = lean;
    eggs.add(one);
  }
  const straw = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.35, 5, 14).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8a6a42', flatShading: true }));
  straw.position.set(x, y + 0.2, z);
  eggs.add(straw);
  return kit.add(eggs);
}

export function createDragonStory(kit) {
  const { quests } = kit;
  const have = (event) => quests?.haveOf?.(event) ?? [];
  const stepNow = () => (quests?.stateOf?.(QUEST) === 'running' ? quests.doneOf(QUEST) : -1);
  const isBeaten = () => Boolean(quests?.boss?.(QUEST)?.beaten);
  const isFriend = () => friend.isWon || isBeaten();

  const { ysolde } = PLACES;
  kit.person?.({ id: 'dragons-ysolde', x: ysolde.x, y: groundHeight(ysolde.x, ysolde.z), z: ysolde.z, facing: 0 });
  const scales = createScales(kit);
  createEggs(kit);

  const watcher = dragon(4, 0, 2); // the golden one that circles over a scale
  const nim = dragon(2.4, 1, 1);
  const moss = dragon(12, 0, MOSSY);
  const mother = dragon(6, 1, 2);
  const friends = [dragon(3.6, 0, 0), dragon(3.2, 1, 3)];
  rest(moss, PLACES.moss, 1.9, 0);
  rest(mother, { x: PLACES.nest.x - 3, z: PLACES.nest.z - 2 }, 0.9);
  const shown = [];
  let heals = 0;
  let time = 0;
  let hasMet = false; // the watcher is where it belongs

  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const UP = new THREE.Vector3(0, 1, 0);

  const missing = () => Object.entries(PLACES.scales).filter(([name]) => !have('dragons-scale').includes(name));

  function updateScales(dt, feet) {
    const list = stepNow() === 1 ? missing() : [];
    scales.count = 0;
    let nearest = null;
    for (const [name, { x, z }] of list) {
      const y = groundHeight(x, z) + 1;
      if (Math.hypot(x - feet.x, z - feet.z) < PICKS && Math.abs(y - feet.y) < 5) {
        quests.happened('dragons-scale', name);
        kit.say?.('A torn scale, as cold as a storm.', 4);
        continue;
      }
      scales.setMatrixAt(scales.count++, matrix.compose(at.set(x, y + Math.sin(time * 2) * 0.2, z), spin.setFromAxisAngle(UP, time * 1.5), one));
      if (!nearest || Math.hypot(x - feet.x, z - feet.z) < Math.hypot(nearest.x - feet.x, nearest.z - feet.z)) nearest = { x, y, z };
    }
    scales.instanceMatrix.needsUpdate = true;
    if (!nearest) {
      hasMet = false;
      return;
    }
    const to = { x: nearest.x + Math.cos(time * 0.6) * 10, y: nearest.y + 14, z: nearest.z + Math.sin(time * 0.6) * 10 };
    if (!hasMet) Object.assign(watcher, to);
    hasMet = true;
    flyTo(watcher, to, dt, time, -time * 0.6);
    watcher.x = to.x;
    watcher.z = to.z;
    watcher.yaw = -time * 0.6;
    shown.push(watcher);
  }

  function updateNim(dt, feet, isFought) {
    const isCalmed = have('dragons-nim').length > 0;
    if (isFriend() && isBeaten()) { // asleep in the garden
      rest(nim, PLACES.garden, 0.6, 0.2);
      Object.assign(nim.pose, { blink: 1, neckPitch: -0.5, neckYaw: 0.7 });
    } else if (!isCalmed) { // he hides and trembles
      rest(nim, PLACES.nim, -2.4, 0.5);
      Object.assign(nim.pose, { blink: 0.55, neckPitch: -0.7, headPitch: 0.3, neckYaw: Math.sin(time * 17) * 0.05 });
    } else if (isFought) {
      return;
    } else { // he flies ahead of her and shows the way up
      const [dx, dz] = [TOP.x - feet.x, TOP.z - feet.z];
      const far = Math.hypot(dx, dz);
      const to = far < 34
        ? { x: TOP.x + 17, y: groundHeight(TOP.x, TOP.z) + 7, z: TOP.z - 17 }
        : { x: feet.x + (dx / far) * 9, y: Math.max(feet.y + 3.5, groundHeight(feet.x + (dx / far) * 9, feet.z + (dz / far) * 9) + 2.5), z: feet.z + (dz / far) * 9 };
      flyTo(nim, to, dt, time * 1.6, Math.atan2(feet.x - nim.x, feet.z - nim.z));
    }
    shown.push(nim);
  }

  function updateOld(dt, feet) {
    const isAwake = have('dragons-moss-woke').length > 0;
    moss.pose.blink = smooth(moss.pose.blink, isAwake ? 0.45 : 1, 1.5, dt);
    moss.pose.neckPitch = -0.45 + (isAwake ? 0.2 : 0);
    moss.pose.headPitch = 0.25;
    moss.pose.breath = 0.5 + 0.5 * Math.sin(time * 0.7);
    // she is let near, and the mother watches her
    const isNear = Math.hypot(PLACES.nest.x - feet.x, PLACES.nest.z - feet.z) < 30;
    const way = Math.atan2(feet.x - mother.x, feet.z - mother.z) - mother.yaw;
    mother.pose.neckYaw = smooth(mother.pose.neckYaw, isNear ? THREE.MathUtils.clamp(Math.atan2(Math.sin(way), Math.cos(way)), -1.4, 1.4) : 0, 2, dt);
    mother.pose.neckPitch = smooth(mother.pose.neckPitch, isNear ? -0.25 : -0.5, 2, dt);
    mother.pose.blink = isNear ? 0.2 : 1;
    shown.push(moss, mother);
  }

  function updateFriends(dt, feet, isFought) {
    const { player } = kit;
    if (!isFriend() || isFought || player.flightMode !== 'broom') {
      for (const d of friends) d.isOut = false;
      return;
    }
    const { yaw } = player;
    friends.forEach((d, i) => {
      const side = i ? -7.5 : 7.5;
      const to = { x: feet.x + Math.cos(yaw) * side + Math.sin(yaw) * (3 + i * 3), y: feet.y + 0.5 + Math.sin(time * 1.3 + i * 2), z: feet.z - Math.sin(yaw) * side + Math.cos(yaw) * (3 + i * 3) };
      if (!d.isOut) Object.assign(d, { x: to.x + Math.sin(yaw) * 25, y: to.y + 8, z: to.z + Math.cos(yaw) * 25 }); // they come from behind
      d.isOut = true;
      flyTo(d, to, dt, time + i, yaw + Math.PI);
      shown.push(d);
    });
  }

  return {
    // to be drawn with the other good dragons
    dragons: shown,
    update(dt, feet, isFought) {
      time += dt;
      shown.length = 0;
      updateScales(dt, feet);
      updateNim(dt, feet, isFought);
      updateOld(dt, feet);
      updateFriends(dt, feet, isFought);
    },
    // A Heal of hers reaches here.
    heal(point) {
      if (!have('dragons-nim').length && Math.hypot(point.x - PLACES.nim.x, point.z - PLACES.nim.z) < NIM_HEARS) {
        quests?.happened('dragons-nim', 'nim');
        kit.say?.('Little Nim stops trembling. He will show you the way.', 4);
      }
      if (!have('dragons-moss-woke').length && Math.hypot(point.x - moss.x, point.z - moss.z) < moss.size * 0.6) {
        heals++;
        if (heals >= HEALS_TO_WAKE) quests?.happened('dragons-moss-woke', 'eye');
        kit.say?.(heals >= HEALS_TO_WAKE ? 'The rock opens one old eye.' : 'Did that rock just breathe?', 3);
      }
    },
    // Where the golden light stands for this quest, or null
    placeOf(event) {
      if (event === 'dragons-scale') return missing()[0]?.[1] ?? null;
      if (event === 'dragons-nim') return PLACES.nim;
      if (event === QUEST) return TOP;
      return null;
    },
  };
}
