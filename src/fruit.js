// Fruit: it hangs in the trees, falls when its tree is hit, and rolls away.
// Hanging fruit is only a picture. Fallen fruit is a loose piece like any other, so physics and spells know it.
import * as THREE from 'three';
import { createPiece, loosen, swayOf } from './debris.js';
import { chance, flowAt } from './ground.js';
import { createShapeGeometry } from './shapes.js';
import { markSurface } from './surface.js';
import { looks } from './trees.js';

const FEWEST = 8; // on one tree
const MOST_LYING = 40;
const SEEN = 90; // metres
const SHAKE = 1.6; // times the radius of an explosion; so far fruit is shaken off
const BUMP_SPEED = 8; // metres per second; walking into a trunk is too soft
const BUMP_REACH = 0.9; // metres from the trunk
const BUMP_AGAIN = 1.5; // seconds
const LIES_FOR = 60; // seconds
const SHRINKS_FOR = 0.8;
const GROWS_AFTER = 180;
const GROWS_FOR = 4;
const UP = new THREE.Vector3(0, 1, 0);

const random = (size) => (Math.random() - 0.5) * 2 * size;

// All fruit of one tree. holder is the bunch of leaves that carries it.
function hangOn(site) {
  const { places, sizes, colors } = looks[site.look].fruit;
  const turn = new THREE.Quaternion().setFromAxisAngle(UP, site.angle);
  const count = Math.min(places.length, FEWEST + Math.floor(chance(Math.round(site.x), Math.round(site.z), 31) * 7));
  return places.slice(0, count).map(({ position, holder }, i) => ({
    position: position.clone().multiplyScalar(site.size).applyQuaternion(turn).add(site),
    scale: sizes.clone().multiplyScalar(0.9 + 0.2 * chance(i, count, 32)),
    color: new THREE.Color(colors[i % colors.length]),
    holder,
    hangs: true,
    grown: 1, // from 0 to 1
    growsAt: 0,
  }));
}

// sites: all trees. structures: the list that spells and physics share.
// forget(structure) is called when a fruit is gone.
export function createFruit(sites, structures, { forget = () => {} } = {}) {
  const trees = sites.filter(({ look }) => looks[look].fruit).map((site) => ({ site, fruits: hangOn(site), bumpedAt: -Infinity }));
  const lying = []; // oldest first
  let time = 0;

  function remove(structure) {
    lying.splice(lying.indexOf(structure), 1);
    structures.splice(structures.indexOf(structure), 1);
    forget(structure);
  }

  function drop(fruit, velocity) {
    fruit.hangs = false;
    fruit.growsAt = time + GROWS_AFTER;
    if (lying.length >= MOST_LYING) remove(lying.find(({ pieces }) => pieces[0].state !== 'held') ?? lying[0]);
    const piece = createPiece({ shape: 'fruit', position: fruit.position, scale: fruit.scale.clone().multiplyScalar(Math.max(0.3, fruit.grown)), color: fruit.color, burns: true, dry: true });
    loosen(piece, velocity);
    const structure = { kind: 'fruit', center: piece.position, pieces: [piece], age: 0 };
    lying.push(structure);
    structures.push(structure);
  }

  // Leaves that are whole and in their place can carry fruit.
  const isCarried = ({ holder }, site) => {
    if (!site.isAwake) return true;
    const leaf = site.structure.pieces[holder];
    return leaf.state === 'solid' && !leaf.charred;
  };

  function grow(fruit, site, dt) {
    if (!fruit.hangs && time >= fruit.growsAt && isCarried(fruit, site)) {
      fruit.hangs = true;
      fruit.grown = 0;
    }
    if (fruit.hangs && fruit.grown < 1) fruit.grown = Math.min(1, fruit.grown + dt / GROWS_FOR);
  }

  // It lies for a while, then shrinks away. What burns or is held does not grow older, nor what floats down the river.
  function age(structure, dt) {
    const [piece] = structure.pieces;
    if (piece.charred) remove(structure);
    if (piece.charred || piece.burning > 0 || piece.state === 'held' || flowAt(piece.position.x, piece.position.z)) return;
    structure.age += dt;
    if (structure.age > LIES_FOR) {
      piece.scale.copy(piece.home.scale).multiplyScalar(Math.max(0.02, 1 - (structure.age - LIES_FOR) / SHRINKS_FOR));
      piece.changed = true;
    }
    if (structure.age > LIES_FOR + SHRINKS_FOR) remove(structure);
  }

  // She ran into the trunk: one or two fall.
  function bump(tree) {
    if (time - tree.bumpedAt < BUMP_AGAIN) return;
    tree.bumpedAt = time;
    const ripe = tree.fruits.filter((fruit) => fruit.hangs);
    for (let left = 1 + Math.round(Math.random()); left > 0 && ripe.length > 0; left--) {
      const [fruit] = ripe.splice(Math.floor(Math.random() * ripe.length), 1);
      drop(fruit, new THREE.Vector3(random(1), 0, random(1)));
    }
  }

  return {
    trees,
    lying,

    // An explosion shakes the trees around it.
    shake(point, radius) {
      for (const { site, fruits } of trees) {
        if (Math.hypot(site.x - point.x, site.z - point.z) > radius * SHAKE + site.reach) continue;
        for (const fruit of fruits) {
          if (!fruit.hangs || fruit.position.distanceTo(point) > radius * SHAKE) continue;
          drop(fruit, fruit.position.clone().sub(point).setLength(2 + Math.random() * 3));
        }
      }
    },

    // Heal: new fruit grows on the trees here at once.
    regrow(point, reach) {
      for (const { site, fruits } of trees) {
        if (Math.hypot(site.x - point.x, site.z - point.z) < reach + site.reach) for (const fruit of fruits) fruit.growsAt = Math.min(fruit.growsAt, time);
      }
    },

    update(dt, feet, speed) {
      time += dt;
      for (const structure of [...lying]) age(structure, dt);
      for (const tree of trees) {
        const { site, fruits } = tree;
        for (const fruit of fruits) grow(fruit, site, dt);
        if (!site.isAwake) continue;
        const { pieces } = site.structure;
        for (const fruit of fruits) {
          if (fruit.hangs && !isCarried(fruit, site)) drop(fruit, pieces[fruit.holder].velocity.clone().multiplyScalar(0.6));
        }
        const isLow = feet.y < site.y + 2 && feet.y > site.y - 1;
        if (speed > BUMP_SPEED && isLow && Math.hypot(site.x - feet.x, site.z - feet.z) < BUMP_REACH * site.size + 0.3) bump(tree);
      }
    },
  };
}

// Draws the fruit that hangs near the eyes.
export function createFruitView(scene, material, { trees }) {
  const most = trees.reduce((sum, { fruits }) => sum + fruits.length, 0);
  const mesh = new THREE.InstancedMesh(markSurface(createShapeGeometry('fruit'), new THREE.Vector3(1, 1, 1), 0), material, most);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const matrix = new THREE.Matrix4();
  const still = new THREE.Quaternion();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const asPiece = { state: 'solid', position: null };
  const asTree = { kind: 'tree', center: null };

  return {
    draw(eyes, { time, storm }) {
      mesh.count = 0;
      for (const { site, fruits } of trees) {
        if (Math.hypot(site.x - eyes.x, site.z - eyes.z) > SEEN) continue;
        asTree.center = site;
        for (const { hangs, grown, position, scale, color } of fruits) {
          if (!hangs) continue;
          asPiece.position = position;
          place.copy(position).add(swayOf(asPiece, asTree, time, storm));
          mesh.setMatrixAt(mesh.count, matrix.compose(place, still, size.copy(scale).multiplyScalar(grown)));
          mesh.setColorAt(mesh.count++, color);
        }
      }
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
        attribute.needsUpdate = mesh.count > 0;
      }
    },
  };
}
