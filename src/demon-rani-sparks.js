// What "The last sky" needs on the land: the three sparks with their guards, the carved sign in the garden, and the
// glow of the one behind the mountains, which grows with every boss that falls. It is there from the start and is
// never put away, so region-demon-rani.js builds it in its `always` content:
//   const sky = createSparks(kit, { onRise });  // onRise(): carry her to the island
//   return { update: sky.update, things: sky.things, placeOf: sky.placeOf, dispose: sky.dispose };
import * as THREE from 'three';
import { glowOf } from './far-shape.js';
import { groundHeight } from './ground.js';
import { GARDEN_SIGN, SPARKS } from './demon-rani-words.js';
import { STORY_ORDER } from './region-list.js';

const WAKES = 14; // metres: so near, the guards of a spark rise
const FAR_AGAIN = 24; // metres: after a fall they rise again only when she has gone away and come back
const TAKES = 1.8;
const FIGHT = { radius: 18, endsAt: 34, endsAbove: 30 };
const RED = '#ff2440';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const glowing = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });

// A splinter of the diamond in a soft red light, over a column that is seen from far
function createSpark() {
  const group = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), glowing(RED));
  stone.scale.y = 1.7;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), glowing(RED, 0.22));
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.3, 14, 8, 1, true).translate(0, 7, 0), glowing(RED, 0.3));
  group.add(stone, halo, column);
  return { group, stone };
}

// Three thirds of a carved ring with a diamond cut into each
function createSign(y) {
  const group = new THREE.Group();
  const thirds = [0, 1, 2].map((i) => {
    const third = new THREE.Group();
    const paint = glowing('#5a4656', 0.9);
    const turn = (i / 3) * Math.PI * 2;
    for (const [from, to] of [[0.5, 0.6], [0.86, 1]]) third.add(new THREE.Mesh(new THREE.RingGeometry(from, to, 24, 1, turn + 0.06, Math.PI * 2 / 3 - 0.12).rotateX(-Math.PI / 2), paint));
    const cut = new THREE.Mesh(new THREE.CircleGeometry(0.12, 4).rotateX(-Math.PI / 2), paint);
    cut.position.set(Math.cos(turn + Math.PI / 3) * 0.73, 0, -Math.sin(turn + Math.PI / 3) * 0.73);
    cut.scale.z = 1.5;
    third.add(cut);
    group.add(third);
    return paint;
  });
  const bed = new THREE.Mesh(new THREE.CircleGeometry(1.08, 40).rotateX(-Math.PI / 2), glowing('#241826', 0.88)); // dark stone under it, so that it is read on bright grass
  bed.position.y = -0.02;
  group.add(bed);
  group.scale.setScalar(GARDEN_SIGN.r);
  group.position.set(GARDEN_SIGN.x, y + 0.06, GARDEN_SIGN.z);
  return { group, thirds };
}

export function createSparks(kit, { onRise = () => {}, floor = groundHeight } = {}) {
  const { quests } = kit;
  const sparks = Object.entries(SPARKS).map(([name, spark]) => {
    const view = createSpark();
    view.group.position.set(spark.x, floor(spark.x, spark.z) + 1.3, spark.z);
    kit.add(view.group);
    return { name, ...spark, ...view, isCleared: false, isWaiting: false };
  });
  const sign = createSign(floor(GARDEN_SIGN.x, GARDEN_SIGN.z));
  kit.add(sign.group);

  const step = () => quests.stepOf('demon-rani');
  const isSought = () => step()?.event === 'demon-rani-spark';
  const has = (name) => quests.haveOf('demon-rani-spark').includes(name);
  const isWhole = () => sparks.every((spark) => has(spark.name));
  // The sign carries her up for the first time, again after a loss, and again after the victory.
  const canRise = () => isWhole() && ['running', 'done'].includes(quests.stateOf('demon-rani'));
  const onSign = (feet) => Math.hypot(feet.x - GARDEN_SIGN.x, feet.z - GARDEN_SIGN.z) < GARDEN_SIGN.r;
  let time = 0;

  function guard(spark, feet) {
    const away = Math.hypot(feet.x - spark.x, feet.z - spark.z);
    if (away > FAR_AGAIN) spark.isWaiting = false;
    if (spark.isCleared) {
      if (away < TAKES) quests.happened('demon-rani-spark', spark.name);
      return;
    }
    if (away > WAKES || spark.isWaiting) return;
    const middle = V(spark.x, floor(spark.x, spark.z), spark.z);
    const isBegun = kit.combat.meet({ place: { middle, ...FIGHT, stones: [], tidy() {} }, kinds: spark.guards, onWon: () => { spark.isCleared = true; } });
    if (isBegun) spark.isWaiting = true;
  }

  return {
    sparks,
    update(dt, { feet }) {
      time += dt;
      for (const spark of sparks) {
        spark.group.visible = isSought() && !has(spark.name);
        if (!spark.group.visible) continue;
        spark.stone.rotation.y = time * 1.4;
        spark.stone.position.y = 0.15 * Math.sin(time * 2);
        guard(spark, feet);
      }
      sign.group.visible = quests.stateOf('demon-rani') !== 'hidden';
      sign.thirds.forEach((paint, i) => {
        const isLit = has(sparks[i].name);
        paint.color.set(isLit ? RED : '#5a4656');
        if (isWhole()) paint.color.offsetHSL(0, 0, 0.04 * Math.sin(time * 3));
      });
      const far = kit.world.farShape;
      if (far) far.power = glowOf(STORY_ORDER.slice(0, -1).filter((id) => quests.boss(id).beaten).length);
    },
    things: [{
      words: 'E: step on the sign',
      isNear: (feet) => canRise() && onSign(feet),
      use() {
        quests.happened('demon-rani-sign', 'garden');
        onRise();
      },
    }],
    // Where the golden light stands: at the nearest spark that is still missing, else at the sign
    placeOf(event, feet) {
      if (event !== 'demon-rani-spark') return { x: GARDEN_SIGN.x, z: GARDEN_SIGN.z };
      const near = (spark) => Math.hypot(feet.x - spark.x, feet.z - spark.z);
      const [next] = sparks.filter((spark) => !has(spark.name)).sort((a, b) => near(a) - near(b));
      return next ? { x: next.x, z: next.z } : null;
    },
    dispose() {},
  };
}
