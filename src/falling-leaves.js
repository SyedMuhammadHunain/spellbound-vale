// Leaves that come loose from the trees near her, swing down, lie for a while and whirl up again.
// Under blossom trees petals drift down instead.
import * as THREE from 'three';
import { isDamaged } from './debris.js';
import { courses, groundHeight, flowAt, waterAt } from './ground.js';
import { reedsAt } from './meadow.js';
import { waveHeight } from './waves.js';
import { createPaint } from './paint.js';
import { gustPower } from './storm.js';
import { looks } from './trees.js';

const MOST = 200;
const SEEN = 34; // metres
const CALM_EVERY = 0.4; // seconds between two leaves
const GUST_EVERY = 13;
const GUST_FOR = 2.5;
const STORM_LEAVES = 22;
const STORM_WIND = 9;
const BLOWN_UP = 0.5; // of the lying leaves, in a second of a storm
const GUST_LEAVES = 9; // times as many as in calm air
const FALL = 1; // metres per second
const WIND = new THREE.Vector3(0.5, 0, 0.2);
const GUST_WIND = 3.5; // times as strong
const FOLLOWS = 2.2; // how fast a leaf takes on the speed of the air, per second
const LIES_FOR = 8; // seconds
const SHRINKS_FOR = 0.7;
const LIES_HIGH = 0.09; // metres; on the grass, not in it
const RUN_SPEED = 7; // from here on she whirls them up
const RUN_REACH = 1.5;
const STORM_REACH = 13;
const CLOUD = 3; // leaves for each bunch that is torn off
const CLOUD_MOST = 45; // for one tree at once
const FEW = { pine: 0.12, palm: 0.05, blossom: 0 }; // how often these lose one, compared with others
const LIGHTER = 1.45; // a single leaf, compared with its bunch
const PETALS_TORN = 40;
const BRUSHED = 5;
const PETALS_EVERY = 0.3;

const CORNER = 3; // metres: leaves nearer than this are drawn into a quiet corner
const STAYS = [9, 20]; // seconds

const random = (size) => (Math.random() - 0.5) * 2 * size;
const between = ([least, most]) => least + Math.random() * (most - least);
const ball = (size) => new THREE.Vector3(random(size), random(size), random(size));

// Where reeds stand in the water of the river and the canal, it turns slowly and leaves gather.
export const quietCorners = [];
for (const course of courses.slice(1)) {
  for (const { x, z, dx, dz, half } of course) for (const side of [-1, 1]) {
    const off = side * (half - 0.95);
    const corner = { x: x - dz * off, z: z + dx * off };
    const isApart = quietCorners.every((o) => Math.hypot(o.x - corner.x, o.z - corner.z) > CORNER * 2);
    if (isApart && reedsAt(corner.x, corner.z) > 0.4 && waterAt(corner.x, corner.z)?.isRiver) quietCorners.push(corner);
  }
}
const cornerNear = ({ x, z }) => quietCorners.find((corner) => Math.hypot(corner.x - x, corner.z - z) < CORNER);

// sites: all trees. The rules only; createLeavesView draws them.
export function createFallingLeaves(sites) {
  const trees = sites.filter(({ look }) => !looks[look].isStone).map((site) => ({ site, whole: null }));
  const leaves = []; // oldest first
  const air = new THREE.Vector3();
  const away = new THREE.Vector3();
  let time = 0;
  let wait = 0;

  // A leaf at a place; without a speed it only falls.
  function add(position, color, { velocity = null, size = 1, isNeedle = false } = {}) {
    if (leaves.length >= MOST) leaves.shift();
    leaves.push({
      position: position.clone(), velocity: velocity?.clone() ?? new THREE.Vector3(), color: color.clone().multiplyScalar(LIGHTER), isNeedle,
      size: size * (0.8 + Math.random() * 0.5), phase: Math.random() * 6.28, turn: Math.random() * 6.28,
      isLying: false, isAfloat: false, lyingFor: 0, share: 1, staysFor: between(STAYS), wasIn: null, // a quiet corner that it has left
    });
  }

  function colorOf({ look, tint }) {
    const bunches = looks[look].parts.filter((part) => part.leaf);
    const color = new THREE.Color(bunches[Math.floor(Math.random() * bunches.length)].color);
    return tint ? color.multiply(tint) : color;
  }

  function comeLoose(site) {
    const angle = Math.random() * 6.28;
    const out = Math.sqrt(0.2 + 0.8 * Math.random()) * site.reach * 0.85;
    const place = new THREE.Vector3(site.x + Math.cos(angle) * out, site.y + site.height * (0.45 + Math.random() * 0.25), site.z + Math.sin(angle) * out);
    add(place, colorOf(site), { isNeedle: site.look === 'pine' });
  }

  function shed(dt, feet, isGust, gale) {
    wait -= dt * ((isGust ? GUST_LEAVES : 1) + STORM_LEAVES * gale);
    if (wait > 0) return;
    wait = CALM_EVERY * (0.6 + Math.random() * 0.8);
    const near = trees.filter(({ site }) => Math.hypot(site.x - feet.x, site.z - feet.z) < SEEN);
    const site = near[Math.floor(Math.random() * near.length)]?.site;
    if (!site || Math.random() > (FEW[site.look] ?? 1) || (site.isAwake && isDamaged(site.structure))) return;
    comeLoose(site);
  }

  // Bunches that have just been torn off a tree leave a cloud of leaves behind.
  function noticeHurt(tree) {
    const { site } = tree;
    if (!site.isAwake) {
      tree.whole = null;
      return;
    }
    const whole = new Set(site.structure.pieces.filter((p) => p.leaf && p.state === 'solid' && !p.charred));
    const torn = [...tree.whole ?? []].filter((p) => !whole.has(p));
    tree.whole = whole;
    const each = Math.min(CLOUD, CLOUD_MOST / torn.length) * (site.look === 'pine' ? 0.4 : 1);
    for (const piece of torn) {
      for (let count = Math.floor(each + Math.random()); count > 0; count--) {
        const place = ball(piece.home.scale.x * 0.5).add(piece.position);
        add(place, piece.home.color, { velocity: ball(2.5).addScaledVector(piece.velocity, 0.35), isNeedle: site.look === 'pine' });
      }
    }
  }

  const whirlUp = (leaf, velocity) => {
    leaf.isLying = leaf.isAfloat = false;
    leaf.lyingFor = 0;
    leaf.velocity.add(velocity);
  };

  function lie(leaf, dt) {
    const { position } = leaf;
    if (leaf.isAfloat) {
      if (!waterAt(position.x, position.z)?.isRiver) position.addScaledVector(WIND, dt * 0.4);
      const flow = flowAt(position.x, position.z);
      const corner = flow && cornerNear(position);
      if (corner && corner !== leaf.wasIn && (leaf.staysFor -= dt) > 0) {
        // Towards its own place in the corner, which turns slowly
        const angle = leaf.phase + time * 0.12;
        const out = 0.25 + (leaf.phase % 1) * 0.6;
        air.set(corner.x + Math.cos(angle) * out - position.x, 0, corner.z + Math.sin(angle) * out - position.z);
        position.addScaledVector(air.clampLength(0, 0.8), dt);
        leaf.turn += dt * 0.12;
      } else if (corner) {
        leaf.wasIn = corner;
        leaf.staysFor = between(STAYS);
      }
      if (flow && (!corner || corner === leaf.wasIn)) position.addScaledVector(air.set(flow.x, 0, flow.z), dt);
      if (flow) leaf.lyingFor -= dt * 0.8; // it goes a long way
      const pond = waterAt(position.x, position.z);
      if (pond) position.y = waveHeight(pond, position.x, position.z) + 0.03;
      else leaf.isAfloat = false;
    }
    leaf.lyingFor += dt;
    leaf.share = Math.min(1, (LIES_FOR + SHRINKS_FOR - leaf.lyingFor) / SHRINKS_FOR);
  }

  function fly(leaf, dt, isGust, storm) {
    const { position, velocity, phase } = leaf;
    const swing = Math.sin(time * 2.6 + phase);
    air.copy(WIND).multiplyScalar((isGust ? GUST_WIND : 1) + STORM_WIND * gustPower(storm.z, time));
    air.x += swing * 0.9 * Math.cos(phase);
    air.z += swing * 0.9 * Math.sin(phase);
    air.y = -FALL * (leaf.isNeedle ? 1.6 : 0.6 + 0.6 * Math.abs(swing));
    const [dx, dz] = [position.x - storm.x, position.z - storm.y];
    const far = Math.hypot(dx, dz);
    if (storm.w > 0 && far < STORM_REACH) {
      const pull = storm.w * (1 - far / STORM_REACH);
      air.x += ((-dz / (far + 0.5)) * 14 - dx * 1.2) * pull;
      air.z += ((dx / (far + 0.5)) * 14 - dz * 1.2) * pull;
      air.y += 8 * pull;
    }
    velocity.lerp(air, 1 - Math.exp(-dt * FOLLOWS));
    position.addScaledVector(velocity, dt);
    leaf.turn += dt * (1 + velocity.length() * 0.6);
    const pond = waterAt(position.x, position.z);
    const floor = pond ? waveHeight(pond, position.x, position.z) + 0.03 : groundHeight(position.x, position.z) + LIES_HIGH;
    if (position.y > floor) return;
    position.y = floor;
    velocity.set(0, 0, 0);
    leaf.isLying = true;
    leaf.isAfloat = Boolean(pond);
  }

  return {
    leaves,
    add,

    // An explosion tears petals off the flowers around it. flowersAt(x, z) says how many stand there, and of which kind.
    tearPetals(point, radius, flowersAt, colors) {
      for (let i = 0; i < PETALS_TORN; i++) {
        const [angle, far] = [Math.random() * 6.28, Math.sqrt(Math.random()) * radius * 1.4];
        const [x, z] = [point.x + Math.cos(angle) * far, point.z + Math.sin(angle) * far];
        const { share, kind } = flowersAt(x, z);
        if (Math.random() > share || Math.abs(groundHeight(x, z) - point.y) > radius) continue;
        const velocity = new THREE.Vector3(Math.cos(angle) * 4, 3 + Math.random() * 4, Math.sin(angle) * 4);
        add(new THREE.Vector3(x, groundHeight(x, z) + 0.5, z), colors[kind], { velocity, size: 0.55 });
      }
    },

    // She runs through a bush: some of its leaves come off. bush is what plants.bushAt says.
    brush(bush, velocity) {
      for (let i = 0; i < BRUSHED; i++) {
        const place = new THREE.Vector3(bush.x + random(0.5), groundHeight(bush.x, bush.z) + bush.height * (0.4 + Math.random() * 0.7), bush.z + random(0.5));
        add(place, bush.color, { velocity: ball(1.5).addScaledVector(velocity, 0.3).setY(1.5 + Math.random() * 1.5), size: 0.7 });
      }
    },

    // An explosion blows leaves away, those that lie and those that fall.
    blow(point, radius) {
      for (const leaf of leaves) {
        const distance = away.copy(leaf.position).sub(point).length();
        if (distance < radius * 2.5) whirlUp(leaf, away.setLength(9 * (1 - distance / (radius * 2.5))).setY(away.y + 3));
      }
    },

    // A black hole draws them in, and they are gone.
    drawIn(point, reach, dt) {
      for (const leaf of leaves) {
        const distance = away.copy(point).sub(leaf.position).length();
        if (distance > reach) continue;
        if (distance < 1.8) leaf.share = 0;
        else if (leaf.isLying) whirlUp(leaf, away.setLength(4));
        else leaf.velocity.lerp(away.setLength(11), Math.min(1, dt * 4));
      }
    },

    // storm holds the storm's x and z, and its strength in w; in z the wind of the weather.
    update(dt, feet, velocity, storm) {
      time += dt;
      const isGust = time % GUST_EVERY > GUST_EVERY - GUST_FOR;
      shed(dt, feet, isGust, storm.z);
      trees.forEach(noticeHurt);
      const isRunning = velocity.length() > RUN_SPEED;
      for (const leaf of leaves) {
        if (leaf.isLying && isRunning && leaf.position.distanceTo(feet) < RUN_REACH) {
          whirlUp(leaf, ball(1.2).addScaledVector(velocity, 0.35).setY(2 + Math.random() * 2));
        }
        if (leaf.isLying && storm.w > 0 && Math.hypot(leaf.position.x - storm.x, leaf.position.z - storm.y) < STORM_REACH * 0.7) whirlUp(leaf, ball(1).setY(3));
        if (leaf.isLying && Math.random() < BLOWN_UP * storm.z ** 2 * dt) whirlUp(leaf, ball(1).setY(2.5));
        if (leaf.isLying) lie(leaf, dt);
        else fly(leaf, dt, isGust, storm);
      }
      for (let i = leaves.length - 1; i >= 0; i--) if (leaves[i].share <= 0) leaves.splice(i, 1);
    },
  };
}

// A pointed leaf, folded a little along its middle, about 0.24 m long. Both sides are lit as if they looked up.
function leafGeometry() {
  const half = [[0, 0.13], [0.045, 0.06], [0.062, -0.01], [0.04, -0.08], [0, -0.11]]; // out, along
  const corner = (side, [out, along]) => [side * out, out * 0.45, along];
  const points = [-1, 1].flatMap((side) => half.slice(1, -1).flatMap((_, i) => {
    const triangle = [half[0], half[i + 1], half[i + 2]].map((place) => corner(side, place));
    return [...triangle, ...triangle.toReversed()];
  }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(([x]) => [Math.sign(x) * 0.3, 0.95, 0]), 3));
  return geometry;
}

export function createLeavesView(scene, { leaves }) {
  const mesh = new THREE.InstancedMesh(leafGeometry(), createPaint({}), MOST);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Quaternion();
  const angles = new THREE.Euler();
  const size = new THREE.Vector3();
  return {
    draw() {
      mesh.count = leaves.length;
      mesh.visible = leaves.length > 0;
      leaves.forEach((leaf, i) => {
        const { position, color, turn, phase, isLying, isNeedle, share } = leaf;
        if (isLying) angles.set(0.15 * Math.sin(phase), turn, 0.15 * Math.cos(phase));
        else angles.set(Math.sin(turn * 1.7 + phase) * 1.1, turn, Math.cos(turn * 1.3) * 1.1);
        size.set(isNeedle ? 0.25 : 1, 1, 1).multiplyScalar(leaf.size * share);
        mesh.setMatrixAt(i, matrix.compose(position, turned.setFromEuler(angles), size));
        mesh.setColorAt(i, color);
      });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}

// petals is a list of strokes, see effects.js.
export function createPetals(sites, petals) {
  const trees = sites.filter((site) => site.look === 'blossom');
  const velocity = new THREE.Vector3();
  const place = new THREE.Vector3();
  let wait = 0;
  return {
    update(dt, { x, z }) {
      wait -= dt;
      if (wait > 0) return;
      wait = PETALS_EVERY;
      const near = trees.filter((tree) => Math.hypot(tree.x - x, tree.z - z) < SEEN + 6);
      const tree = near[Math.floor(Math.random() * near.length)];
      if (!tree || (tree.isAwake && isDamaged(tree.structure))) return;
      const angle = Math.random() * Math.PI * 2;
      const out = Math.sqrt(Math.random()) * 2.4 * tree.size;
      place.set(tree.x + Math.cos(angle) * out, tree.y + (3 + Math.random()) * tree.size, tree.z + Math.sin(angle) * out);
      velocity.set(random(0.2), -0.6 - Math.random() * 0.2, random(0.2));
      petals.add(place, velocity, 0.05 + Math.random() * 0.025, 5);
    },
  };
}
