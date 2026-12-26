// The frame of the last fight: the great hand that carries her up from the sign in the garden, the clouds, her arrival
// on the island, and the way home after the fight. The sign and the sparks are demon-rani-sparks.js, the fight itself
// is the boss's (demon-rani-boss.js), the island's floor is isle.js and its look comes with the boss's shape.
import * as THREE from 'three';
import { createAfter } from './demon-rani-after.js';
import { BOSS } from './demon-rani-boss.js';
import { isleStructures } from './isle-view.js';
import { createSparks } from './demon-rani-sparks.js';
import { GARDEN_SIGN as SIGN } from './demon-rani-words.js';
import { groundHeight } from './ground.js';

const ID = 'demon-rani';
export const TIMES = { rise: 4.5, clouds: 1.3, home: 8 }; // seconds; home: after the fight, so that her end is seen
const UP = 32; // metres that the hand lifts her
const FREE = 3.5; // metres; so far from the middle of every stone and statue she arrives
export const SAYS = {
  busy: 'Not while there is fighting.',
  home: 'Step on the sign in the garden to go to her again.',
};

// The clouds that close before her eyes, on the way up and down. Never white, never quick.
function createVeil(document) {
  if (!document) return { set() {}, remove() {}, share: 0 };
  const veil = document.createElement('div');
  veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;opacity:0;background:radial-gradient(60% 45% at 25% 40%,#8c7699,transparent),radial-gradient(55% 50% at 75% 65%,#6a547c,transparent),radial-gradient(70% 55% at 60% 20%,#7d6890,transparent),#463458';
  document.body.append(veil);
  return {
    set(share) {
      this.share = share;
      veil.style.opacity = share.toFixed(3);
    },
    share: 0,
    remove: () => veil.remove(),
  };
}

// A hand as large as a house: a bowl of fingers on an arm that comes out of the ground
function createHand() {
  const skin = new THREE.MeshStandardMaterial({ color: '#7a1420', emissive: '#1c0206', roughness: 0.55 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9a43c', emissive: '#3a2500', roughness: 0.35, metalness: 0.6 });
  const group = new THREE.Group();
  const part = (geometry, material, x, y, z, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    group.add(mesh);
    return mesh;
  };
  part(new THREE.SphereGeometry(3, 24, 12).scale(1, 0.28, 1.1), skin, 0, -0.84, 0); // the palm; its top is at 0
  part(new THREE.CylinderGeometry(1.5, 1.9, 40, 16), skin, 0, -21, 0.6);
  part(new THREE.TorusGeometry(1.75, 0.3, 8, 24), gold, 0, -3.6, 0.6, Math.PI / 2);
  // Four fingers before her, the thumb at the side, each in three pieces that curl up
  const finger = (angle, long) => {
    let [r, y, lean] = [2.6, -0.8, 1.25];
    for (let i = 0; i < 3; i++) {
      const piece = long * (1 - i * 0.18);
      const [dr, dy] = [Math.sin(lean) * piece, Math.cos(lean) * piece];
      const mesh = part(new THREE.CapsuleGeometry(0.5 - i * 0.09, piece, 4, 10), skin, 0, y + dy / 2, 0);
      mesh.position.x = Math.sin(angle) * (r + dr / 2);
      mesh.position.z = -Math.cos(angle) * (r + dr / 2);
      mesh.rotation.set(-lean, -angle, 0, 'YXZ');
      // a golden ring at each joint, so that the fingers are read one by one
      const ring = part(new THREE.TorusGeometry(0.52 - i * 0.09, 0.09, 6, 18), gold, Math.sin(angle) * r, y, -Math.cos(angle) * r);
      ring.rotation.set(Math.PI / 2 - lean, -angle, 0, 'YXZ');
      [r, y, lean] = [r + dr, y + dy, lean - 0.55];
    }
    part(new THREE.ConeGeometry(0.22, 0.9, 8), gold, Math.sin(angle) * r, y + 0.4, -Math.cos(angle) * r);
  };
  for (const [i, angle] of [-0.66, -0.22, 0.22, 0.66].entries()) finger(angle, i === 0 || i === 3 ? 1.5 : 1.8);
  finger(-1.7, 1.3);
  // lines of gold in the palm
  for (const [turn, x] of [[0.35, -0.7], [-0.25, 0.5], [1.4, 0.1]]) {
    const line = part(new THREE.TorusGeometry(1.7, 0.05, 4, 24, Math.PI * 0.55), gold, x, 0.02, 0.2, Math.PI / 2);
    line.rotation.z = turn;
  }
  group.visible = false;
  return group;
}

// Where the fight wants her to stand, or beside it when a great stone lies there
function freePlace({ x, y, z }, { stones, statues }) {
  const things = [...stones, ...statues];
  const aside = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((i) => x + i * 2);
  return { x: aside.find((at) => things.every((one) => Math.hypot(one.x - at, one.z - z) > FREE)) ?? x, y, z };
}

export function build(kit, { document = globalThis.document, floor = groundHeight } = {}) {
  const signY = floor(SIGN.x, SIGN.z);
  const hand = kit.add(createHand());
  const veil = createVeil(document);
  if (kit.bosses) kit.bosses.add(BOSS);
  BOSS.arena.setPull = (on, high) => kit.realm.setPull(on, high);
  BOSS.arena.standAt = freePlace(BOSS.arena.standAt, BOSS.arena.isle);
  // The sparks, the sign and its key E; the sign calls the hand.
  const sky = createSparks(kit, { onRise: call, floor });

  function call() {
    if (state !== 'home') return;
    if (kit.combat.fight.isOn || !(kit.combat.foes?.isEmpty ?? true)) return kit.say(SAYS.busy, 3);
    [state, age] = ['rising', 0];
    kit.player.stopFlight?.();
    kit.player.noFly = true;
  }

  const after = createAfter(kit);

  let state = 'home'; // home → rising → fight → leaving → home
  let age = 0;
  let idle = 0;
  let hasFought = false;
  let mustStart = false;

  // In the clouds: the land goes, the island comes. ride: the boss is started here; else whoever asked starts it.
  function arrive(ride) {
    const { arena } = BOSS;
    const home = { x: SIGN.x, y: signY, z: SIGN.z + SIGN.r + 3 };
    kit.player.feet.set(home.x, groundHeight(home.x, home.z), home.z); // there she comes back to
    hand.visible = false;
    kit.player.noFly = false;
    if (!kit.realm.enter(arena.isle, { standAt: arena.standAt })) return false;
    // Met again after the victory, she is whole and begins with her first form, not with the last that was reached.
    if (kit.quests.boss?.(ID).beaten) kit.quests.keepBoss?.(ID, { form: 1, lost: 0 });
    arena.structures = isleStructures(arena.isle);
    kit.world.structures.push(...arena.structures);
    kit.player.lookTo?.(0); // north, to where she will be seen
    [state, idle, hasFought, mustStart] = ['fight', 0, false, ride];
    return true;
  }

  function goHome() {
    BOSS.arena.structures = undefined;
    BOSS.arena.dropView();
    kit.realm.leave();
    kit.player.lookTo?.(0);
    state = 'home';
    if (!kit.quests.boss?.(ID).beaten) kit.say(SAYS.home, 5);
  }

  // The book's "fight again" brings her with this, and starts the boss itself (boss-game.js)
  BOSS.bring = async () => {
    if (state !== 'home') return;
    veil.set(1);
    arrive(false);
  };

  function rise(dt) {
    age += dt;
    const share = THREE.MathUtils.smoothstep(age, 0.8, TIMES.rise);
    const palm = signY - 3 + 4 * THREE.MathUtils.smoothstep(age, 0, 0.8) + share * UP;
    hand.visible = true;
    hand.position.set(SIGN.x, palm, SIGN.z);
    kit.player.feet.set(SIGN.x, Math.max(signY, palm), SIGN.z);
    kit.player.eyes.set(SIGN.x, kit.player.feet.y + 1.6, SIGN.z);
    veil.set(THREE.MathUtils.clamp((age - (TIMES.rise - TIMES.clouds)) / TIMES.clouds, 0, 1));
    if (age < TIMES.rise) return;
    if (arrive(true)) return;
    state = 'home'; // a fight has come between: she is set down
    kit.player.noFly = false;
    hand.visible = false;
  }

  function fight(dt) {
    if (mustStart) mustStart = Boolean(kit.bosses) && !kit.bosses.start(ID, {}); // false while it loads
    const isOn = Boolean(kit.bosses?.isBusy) || kit.combat.fight.isOn;
    if (isOn) [hasFought, idle] = [true, 0];
    else if (hasFought && kit.player.isUp) idle += dt;
    if (idle > TIMES.home) [state, age] = ['leaving', 0];
  }

  return {
    update(dt, now) {
      const real = now.realDt ?? dt;
      if (state === 'home') sky.update(dt, now);
      after.update(dt, now);
      if (state === 'rising') rise(real);
      else if (state === 'leaving') {
        age += real;
        veil.set(Math.min(1, age / TIMES.clouds));
        if (age >= TIMES.clouds) goHome();
      } else {
        veil.set(Math.max(0, veil.share - real / TIMES.clouds));
        if (state === 'fight') fight(real);
      }
    },
    placeOf: (event, feet) => (event.startsWith('demon-rani') ? sky.placeOf(event, feet) : null),
    things: sky.things.map((thing) => ({ words: thing.words, isNear: (feet) => state === 'home' && thing.isNear(feet), use: () => thing.use() })),
    dispose() {
      sky.dispose();
      veil.remove();
    },
  };
}
