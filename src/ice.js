// Baraf: a splinter of ice that freezes what it hits. How frozen pieces behave is in debris.js.
import * as THREE from 'three';
import { crack, freeze } from './debris.js';
import { fallingWaterAt } from './falling-water.js';
import { groundHeight, isUnderwater, waterAt } from './ground.js';
import { createPaint, weather } from './paint.js';
import { addRound } from './waves.js';

const SPEED = 50; // metres per second
const REACH = 5; // metres
const LASTS = 25; // seconds
const PLACES = weather.frost.value.length; // frozen at once
const WHITENS_IN = 0.5; // seconds, plants
const SPIKES = 18; // around each place
const CRYSTALS = 26; // on what is frozen there
const MOST = PLACES * (SPIKES + CRYSTALS);
const FIELD_TO = 0.17; // what is left of the height of frozen plants of a field that burst
const KEPT = ['clock', 'draw', 'isFull', 'since']; // how far the moving parts of a site are, see motion.js and wells.js

const random = (size) => (Math.random() - 0.5) * 2 * size;
const between = (least, most) => least + Math.random() * (most - least);
const UP = new THREE.Vector3(0, 1, 0);

const hitsFoe = ({ pieces }, point) => pieces.some((p) => p.state === 'solid' && p.position.distanceTo(point) < REACH * 0.7);

// meets(point) says whether something stands there.
export function createIce({ world, effects, meets, onMagic, onHit = () => {} }) {
  const { structures, sleepers, meadow, fieldFire } = world;
  const splinters = [];
  const stopped = new Map(); // site → how far it was
  let places = []; // { point, age, left, pieces, isOnLand, thorns }

  // Spikes that grow out of the ground
  function growSpikes({ x, z }) {
    return Array.from({ length: SPIKES }, (_, i) => {
      const angle = (i / SPIKES) * 6.28 * 3 + random(0.4);
      const out = between(0.9, REACH * 0.92);
      const place = new THREE.Vector3(x + Math.cos(angle) * out, 0, z + Math.sin(angle) * out);
      place.y = groundHeight(place.x, place.z) - 0.1;
      if (waterAt(place.x, place.z)) return null;
      const lean = new THREE.Vector3(Math.cos(angle), between(1.3, 3), Math.sin(angle)).normalize();
      const high = between(0.5, 1.7) * (1.25 - out / REACH / 2);
      return { place, lean, high, wide: high * between(0.16, 0.24), wait: out * 0.05 };
    }).filter(Boolean);
  }

  // Small crystals that sit on frozen pieces
  function growCrystals(pieces, middles, { x, y, z }) {
    const near = pieces.filter((p) => p.position.y > groundHeight(p.position.x, p.position.z) + 0.2);
    return Array.from({ length: near.length > 0 ? CRYSTALS : 0 }, () => {
      const piece = near[Math.floor(Math.random() * near.length)];
      const middle = middles.get(piece);
      const lean = piece.position.clone().sub(middle).setY(0).setLength(1); // away from the middle, so that they are seen
      const place = piece.position.clone().addScaledVector(lean, Math.min(piece.scale.x, piece.scale.y, piece.scale.z) * 0.3);
      lean.add(new THREE.Vector3(random(0.5), between(0, 0.9), random(0.5))).normalize();
      const high = between(0.4, 1);
      return { place, lean, high, wide: high * 0.26, wait: place.distanceTo({ x, y, z }) * 0.05, piece, from: piece.position.clone() };
    });
  }

  function melt(place) {
    for (const piece of place.pieces) piece.frozen = 0; // debris.js gives it its colour back
    place.left = 0;
  }

  function freezeAt(point, isThing) {
    onMagic(point, REACH);
    onHit(point);
    const isInFall = fallingWaterAt(point, 1.5) !== null;
    const water = waterAt(point.x, point.z);
    const isOnLand = !isInFall && !(water && point.y < water.height + 1);
    if (!isOnLand) {
      world.addRings(point, 6);
      effects.splash(point, 4);
      if (water) addRound(point, 0.25);
      if (!isThing) return;
    }
    sleepers.wakeNear(point, REACH);
    const pieces = new Map(); // piece → the middle of its thing
    for (const structure of [...structures]) {
      if (structure.center.distanceTo(point) > 45) continue;
      if (structure.foe?.isAlive) {
        if (hitsFoe(structure, point)) for (const piece of structure.foe.freeze(point)) pieces.set(piece, structure.center);
        continue;
      }
      const isWhole = structure.kind === 'tree' || structure.kind === 'stone';
      const near = structure.pieces.filter((p) => p.position.distanceTo(point) < REACH + p.radius * 0.5);
      if (near.length === 0) continue;
      for (const piece of isWhole ? structure.pieces : near) {
        freeze(piece, LASTS);
        if (piece.frozen > 0) pieces.set(piece, structure.center);
      }
      const { site } = structure;
      if (site?.motion && !stopped.has(site)) stopped.set(site, { structure, kept: KEPT.map((name) => site[name]) });
    }
    if (!isOnLand && pieces.size === 0) return;
    // A piece belongs to the last place that froze it.
    for (const place of places) for (const piece of pieces.keys()) place.pieces.delete(piece);
    const open = places.filter(({ left }) => left > 0);
    if (open.length === PLACES) melt(open[0]);
    places.push({ point: point.clone(), age: 0, left: LASTS, pieces: new Set(pieces.keys()), isOnLand, thorns: [...isOnLand ? growSpikes(point) : [], ...growCrystals([...pieces.keys()], pieces, point)] });
    effects.frost(point, REACH);
  }

  function fly(dt) {
    for (const splinter of [...splinters]) {
      const { position, velocity } = splinter;
      splinter.life -= dt;
      let isDone = splinter.life <= 0;
      for (let i = 0; i < 4 && !isDone; i++) { // small steps, so it cannot jump through a wall
        position.addScaledVector(velocity, dt / 4);
        const isThing = meets(position);
        if (isThing || position.y < groundHeight(position.x, position.z) + 0.15 || isUnderwater(position.x, position.y, position.z) || fallingWaterAt(position)) {
          freezeAt(position, isThing);
          isDone = true;
        }
      }
      if (isDone) {
        splinters.splice(splinters.indexOf(splinter), 1);
        splinter.look.end();
      } else splinter.look.fly(position);
    }
  }

  // White plants, see paint.js
  function paint() {
    const list = places.slice(-PLACES);
    weather.frost.value.forEach((circle, i) => {
      const place = list[i];
      if (!place?.isOnLand) circle.set(0, 0, 0, 0);
      else circle.set(place.point.x, place.point.z, REACH, Math.min(1, place.age / WHITENS_IN, place.left > 0 ? 1 : 1 + place.left / WHITENS_IN));
    });
    weather.icy.value = list.some(({ isOnLand }) => isOnLand) ? 1 : 0;
  }

  return {
    splinters, // the black hole can swallow them

    cast(from, target) {
      const velocity = target.clone().sub(from).setLength(SPEED);
      splinters.push({ position: from.clone(), velocity, life: 2.2, look: effects.icicle(from, velocity) });
    },

    // Plants and spikes that are frozen here break off at a blast.
    hit(point, radius) {
      for (const { point: middle, left, isOnLand, thorns } of places) {
        if (left <= 0 || !isOnLand || Math.hypot(point.x - middle.x, point.z - middle.z) > REACH + radius) continue;
        if (point.y < groundHeight(point.x, point.z) + 2.5) meadow.breakOff(point, radius, middle, REACH, FIELD_TO);
        for (const thorn of thorns) {
          if (thorn.isBroken || thorn.piece || thorn.place.distanceTo(point) > radius + 1) continue;
          thorn.isBroken = true;
          effects.shatter(thorn.place, 0.4);
        }
      }
    },

    // A cut thing whose ice was touched bursts too.
    cut(touched) {
      const icy = new Set(touched.filter((piece) => piece.frozen > 0));
      if (icy.size === 0) return;
      for (const structure of structures) {
        const piece = structure.pieces.find((p) => icy.has(p));
        if (piece) crack(structure, piece.position);
      }
    },

    isFrozenAt: ({ x, z }) => places.some(({ point, left, isOnLand }) => isOnLand && left > 0 && Math.hypot(point.x - x, point.z - z) < REACH),

    // Heal melts it.
    heal(point, radius) {
      for (const place of places) if (place.left > 0 && Math.hypot(place.point.x - point.x, place.point.z - point.z) < radius) melt(place);
    },

    update(dt) {
      fly(dt);
      if (places.length === 0 && stopped.size === 0) return;
      for (const place of places) {
        place.age += dt;
        place.left -= dt;
        if (place.left > 0 && place.isOnLand && fieldFire.count > 0) fieldFire.putOut(place.point, REACH);
      }
      places = places.filter(({ left }) => left > -WHITENS_IN);
      paint();
      // motion.js sets the clocks of damaged things to 0. After the thaw they go on from here.
      for (const [site, { structure, kept }] of stopped) {
        const isWhole = site.structure === structure && structure.pieces.every((p) => p.state === 'solid');
        if (isWhole) KEPT.forEach((name, i) => { if (kept[i] !== undefined) site[name] = kept[i]; });
        if (!isWhole || !structure.pieces.some((p) => p.thawed)) stopped.delete(site);
      }
      effects.showIce(places);
    },
  };
}

// A crystal is gone when its piece moves, bursts or melts.
export const isSeen = ({ isBroken, piece, from }) => !isBroken && (!piece || (piece.state === 'solid' && piece.thawed !== null && piece.position.distanceToSquared(from) < 0.01));

// Draws all spikes and crystals in one call.
export function createIceView(scene) {
  const geometry = new THREE.ConeGeometry(1, 1, 5, 1).translate(0, 0.5, 0).toNonIndexed();
  geometry.computeVertexNormals(); // flat sides
  const material = createPaint({ color: '#b9f1ff', emissive: '#1c6f96', emissiveIntensity: 0.55 });
  const mesh = new THREE.InstancedMesh(geometry, material, MOST);
  mesh.frustumCulled = false;
  mesh.count = 1; // the first picture prepares it, behind the menu
  mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
  scene.add(mesh);
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Quaternion();
  const size = new THREE.Vector3();
  let isFirst = true;

  return {
    draw(places) {
      mesh.count = 0;
      for (const { age, left, thorns } of places) {
        for (const thorn of thorns) {
          if (!isSeen(thorn) || mesh.count === MOST) continue;
          const { place, lean, high, wide, wait } = thorn;
          const t = Math.min(1, Math.max(0, (age - wait) / 0.25));
          const grown = t * (1 + 0.9 * (1 - t)) * Math.min(1, left > 0 ? 1 : 1 + left / WHITENS_IN); // shoots up a little too far
          if (grown <= 0) continue;
          mesh.setMatrixAt(mesh.count++, matrix.compose(place, turned.setFromUnitVectors(UP, lean), size.set(wide * grown, high * grown, wide * grown)));
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    update() {
      mesh.visible = isFirst || mesh.count > 0;
      isFirst = false;
    },
  };
}
