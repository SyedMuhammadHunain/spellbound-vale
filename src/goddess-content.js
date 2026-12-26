// What stands and happens at the temple in the clouds, built by the region kit when she comes near: the temple itself,
// the wind and the kites that carry her up, Maelis and Cael, the three sun bowls, the two hidden pages, Aurelle's trial,
// and afterwards Aurelle on her steps, as a friend.
import * as THREE from 'three';
import { groundHeight } from './ground.js';
import { dimLook, takeSun } from './goddess.js';
import { BOSS, createAurelleShape } from './goddess-boss.js';
import { createGoddessShape, loadGoddess } from './goddess-shape.js';
import { createSkyCreatures } from './sky-temple-creatures.js';
import { createMending, FLOOR, GARDEN, GREAT_MIRROR, floorAt, gardenPlaces, MIDDLE, placeAt, RADIUS, templeFloor, templeSites } from './sky-temple.js';
import { createTempleView } from './sky-temple-view.js';
import { createWind, KITES, SHORE, WIND_COLUMN } from './wind-column.js';
import { REGIONS } from './region-list.js';

export const ASKS_AT = placeAt(0, 0); // on the great sun: there one asks for the trial, away from the sleeping creatures
// On her steps: her feet on the fourth, and behind them the seat of marble that she rests on
const SEAT = new THREE.Vector3(MIDDLE.x, FLOOR - 1.4, MIDDLE.z + RADIUS + 3.1);
const BOWL = { reach: 2.6, rises: 1.5 }; // rises: seconds for the fallen mirror to stand up
const FIRE = ['fireball', 'lightning', 'flame'];
const SEATED_WITHOUT = ['shoulderL', 'shoulderR', 'bracers', 'collar', 'breast', 'belt', 'crown', 'wingL', 'wingR', 'staff'];
export const SAYS = {
  lit: 'A sun bowl wakes.', mirror: 'The old mirror stands again.', bell: 'Ding! Something falls out of the bell.',
  statue: 'The keeper has its head again.', blown: 'The wind sets you back.',
};

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const solid = (color) => new THREE.MeshLambertMaterial({ color });
const light = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, fog: false });
function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  return made;
}

// Three kites on their strings, and the swirl of the wind between them
function createKites(add) {
  const kites = KITES.map(({ x, z }, i) => {
    const kite = new THREE.Group();
    kite.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(1, 1.4, 0.08), solid(['#e0564a', '#f0b43c', '#4aa0c8'][i])));
    for (let n = 1; n <= 4; n++) kite.add(mesh(new THREE.OctahedronGeometry(0.16, 0).scale(1.6, 1, 0.3), solid('#fbf0dc'), Math.sin(n) * 0.15, -1.4 - n * 0.55, 0));
    const ground = groundHeight(x, z);
    kite.position.set(x, ground + 11 + i * 1.5, z);
    const string = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, ground, z), kite.position.clone()]), new THREE.LineBasicMaterial({ color: '#f6ead0' }));
    add(kite);
    add(string);
    add(mesh(new THREE.CylinderGeometry(0.09, 0.12, 1, 6), solid('#7a5236'), x, ground + 0.4, z));
    return { kite, string, home: kite.position.clone() };
  });
  const COUNT = 36;
  const swirl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), light('#dff6ff', 0.5), COUNT);
  swirl.frustumCulled = false;
  add(swirl);
  const ground = groundHeight(WIND_COLUMN.x, WIND_COLUMN.z);
  const matrix = new THREE.Matrix4();
  let time = 0;
  const sway = (dt, isLifting) => {
    time += dt;
    kites.forEach(({ kite, string, home }, i) => {
      kite.position.set(home.x + Math.sin(time * 0.8 + i * 2) * 0.7, home.y + Math.sin(time * 1.3 + i) * 0.5, home.z);
      kite.rotation.z = Math.sin(time * 1.1 + i) * 0.2;
      string.geometry.attributes.position.setXYZ(1, kite.position.x, kite.position.y - 1.3, kite.position.z);
      string.geometry.attributes.position.needsUpdate = true;
    });
    swirl.visible = isLifting;
    if (!isLifting) return;
    for (let i = 0; i < COUNT; i++) {
      const up = (time * 0.22 + i / COUNT) % 1;
      const angle = time * 2 + i * 2.4;
      const r = WIND_COLUMN.r * (0.4 + 0.6 * ((i % 5) / 5));
      swirl.setMatrixAt(i, matrix.makeTranslation(WIND_COLUMN.x + Math.sin(angle) * r, ground + up * 24, WIND_COLUMN.z + Math.cos(angle) * r));
    }
    swirl.instanceMatrix.needsUpdate = true;
  };
  sway.places = kites.map(({ kite }) => kite.position);
  return sway;
}

// A golden bowl on a stem, with a small sun that shows when it is lit
function createBowl(add, place) {
  const gold = solid('#e0b450');
  add(mesh(new THREE.CylinderGeometry(0.16, 0.4, 1.1, 8), gold, place.x, FLOOR + 0.55, place.z));
  add(mesh(new THREE.CylinderGeometry(0.75, 0.3, 0.4, 12), gold, place.x, FLOOR + 1.25, place.z));
  const flame = mesh(new THREE.IcosahedronGeometry(0.38, 1), light(new THREE.Color(2.4, 1.6, 0.6)), place.x, FLOOR + 1.85, place.z);
  flame.visible = false;
  add(flame);
  return flame;
}

export function build(kit) {
  const { quests, player, fight } = kit;
  const region = REGIONS.find(({ id }) => id === 'goddess');
  kit.sites(templeSites());
  // Of all that is awake, what is the temple's
  const temple = [];
  const mending = createMending(temple);
  const stage = { add: kit.add, remove() {} };
  const view = createTempleView(stage, temple);
  const wind = createWind();
  const kites = createKites(kit.add);
  kit.town?.watch('kites', () => kites.places);
  const creatures = createSkyCreatures(kit); // they wake when she comes near, see sky-temple-creatures.js

  // The people, up and down
  for (const [id, { at }] of Object.entries(region.people)) {
    const y = id === 'cael' ? FLOOR : groundHeight(at.x, at.z);
    if (id !== 'aurelle') kit.person({ id, x: at.x, y, z: at.z, facing: id === 'cael' ? 0 : Math.PI });
  }

  // The three sun bowls: fire, a fallen mirror set upright, a fight
  const names = ['fire', 'mirror', 'fight'];
  const spots = gardenPlaces.map(({ angle }) => placeAt(angle, GARDEN.out - 1.5));
  const flames = spots.map((spot) => createBowl(kit.add, spot));
  const isLit = (n) => quests.haveOf('goddess-bowl').includes(names[n]);
  function lightBowl(n, words = SAYS.lit) {
    if (isLit(n)) return;
    quests.happened('goddess-bowl', names[n]);
    kit.say(words, 3);
    kit.effects.light?.(spots[n], '#ffe08a', 80, 1.2);
  }
  const fallen = new THREE.Group();
  fallen.add(mesh(new THREE.TorusGeometry(1.1, 0.14, 6, 18), solid('#e0b450')), mesh(new THREE.CircleGeometry(1.05, 18), new THREE.MeshLambertMaterial({ color: '#bfe2ff', emissive: '#27425c', side: THREE.DoubleSide })));
  const fallenAt = spots[1].clone().add(new THREE.Vector3(0, 0, 2.4));
  fallen.position.copy(fallenAt);
  kit.add(fallen);
  let rising = isLit(1) ? 1 : 0;
  let isRising = false;

  // The bell under the east garden, and the broken keeper in the west one
  const bell = mesh(new THREE.CylinderGeometry(0.35, 0.75, 1.1, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#e0b450', side: THREE.DoubleSide }), -61, 97, -335);
  kit.add(bell);
  kit.town?.watch('temple-bell', () => ({ angle: bell.rotation.z, at: bell.position }));
  kit.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 8, 5), solid('#7a5a3a'), -61, 101.5, -335));
  const marble = solid('#e6dcc8');
  kit.add(mesh(new THREE.CylinderGeometry(0.3, 0.55, 1.6, 8), marble, -129, FLOOR + 0.8, -339));
  const head = mesh(new THREE.IcosahedronGeometry(0.32, 1), marble, -128, FLOOR + 0.25, -338.2);
  kit.add(head);
  let swings = 0;

  // Light that runs from the bowls to the great mirror when the trial begins
  const mirrorAt = placeAt(Math.PI, GREAT_MIRROR.out, FLOOR + GREAT_MIRROR.radius);
  const runs = spots.map((spot) => {
    const from = spot.clone().setY(FLOOR + 1.85);
    const beam = mesh(new THREE.CylinderGeometry(0.09, 0.09, from.distanceTo(mirrorAt), 6), light('#ffe39a', 0.7));
    beam.position.lerpVectors(from, mirrorAt, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mirrorAt.clone().sub(from).normalize());
    beam.visible = false;
    kit.add(beam);
    return beam;
  });
  let ran = Infinity;

  kit.bosses?.add({ ...BOSS, shape: (scene, files) => createAurelleShape(scene, files, { structures: temple, camera: kit.camera, isCalm: kit.isCalm, effects: kit.effects }) });
  function ask() {
    if (!kit.bosses?.start(BOSS.id, { again: quests.boss(BOSS.id).beaten })) return;
    ran = 0;
  }

  // After the trial she sits on her steps in a plain long robe.
  let friend = null;
  let isDisposed = false;
  let isAsked = false;
  function seat() {
    isAsked = true;
    loadGoddess().then((file) => {
      if (isDisposed) return;
      friend = createGoddessShape(stage, file);
      // the marble seat on the steps
      for (const [wide, high, deep, up, color] of [[2.6, 0.95, 0.9, 0.5, '#efe3c8'], [2.8, 0.16, 1.05, 1.02, '#e0b450']]) {
        kit.add(mesh(new THREE.BoxGeometry(wide, high, deep), solid(color), SEAT.x, SEAT.y + up, SEAT.z - 0.95));
      }
      for (const group of SEATED_WITHOUT) for (const piece of friend.breakOff(group, new THREE.Vector3())) piece.state = 'gone';
      kit.person({ id: 'aurelle', x: SEAT.x, y: SEAT.y, z: SEAT.z, facing: Math.PI });
    }, (error) => console.warn('Aurelle could not be loaded:', error));
  }

  // In her night the sun leaves the sky; while a beam of hers is on the floor the rest is dimmer.
  let look = null;
  const before = kit.day.shade;
  const shade = (now) => {
    before?.(now);
    const shape = kit.bosses?.shape;
    if (shape?.night !== undefined) {
      takeSun(now, shape.night);
      dimLook(now, shape.dim);
    }
    look = now;
  };
  kit.day.shade = shade;

  let time = 0;
  return {
    update(dt, { feet, isPlaying, camera }) {
      time += dt;
      temple.length = 0;
      temple.push(...kit.structures.filter((s) => s.site?.village === 'temple'));
      mending.update(dt);
      creatures.update(dt);
      if (look) view.update(dt, look, camera.position);

      const state = quests.stateOf('goddess');
      const done = quests.doneOf('goddess');
      wind.isOpen = state !== 'closed';
      wind.isLifting = wind.isOpen && (done >= 1 || state === 'done');
      kites(dt, wind.isLifting);
      if (isPlaying) {
        const carried = wind.update(dt, { feet, fighting: fight.isOn, flying: player.flightMode !== 'walk', life: fight.life });
        if (carried?.at) player.feet.copy(carried.at);
        if (carried?.push) player.feet.add(carried.push);
        if (carried?.hurts) {
          fight.hurt(carried.hurts);
          kit.say(SAYS.blown, 2);
        }
      }
      if (state === 'running' && feet.y > FLOOR - 4 && templeFloor(feet.x, feet.z) !== null) quests.happened('goddess-up');

      // The bowls
      if (isRising) {
        rising = Math.min(1, rising + dt / BOWL.rises);
        if (rising === 1) {
          isRising = false;
          lightBowl(1, SAYS.mirror);
        }
      }
      fallen.position.y = FLOOR + 0.15 + rising * 1.25;
      fallen.rotation.set(-Math.PI / 2 * (1 - rising), 0, 0);
      flames.forEach((flame, n) => {
        flame.visible = isLit(n);
        flame.scale.setScalar(1 + Math.sin(time * 6 + n * 2) * 0.08);
      });
      swings = Math.max(0, swings - dt);
      bell.rotation.z = Math.sin(time * 9) * 0.3 * Math.min(1, swings);
      if (quests.haveOf('goddess-statue-mended').length > 0) head.position.set(-129, FLOOR + 1.9, -339);

      ran += dt;
      for (const beam of runs) beam.visible = ran < 4;
      const isBeaten = quests.boss(BOSS.id).beaten;
      if (isBeaten && !isAsked && !fight.isOn) seat();
      if (friend) {
        friend.isVisible = !fight.isOn;
        friend.update(dt, { at: SEAT, facing: Math.PI, floor: SEAT.y, clip: 'sit', time, loops: true, up: 0, spread: 0, point: 0, raise: 0, wings: 0, shining: 0.35, night: look?.stars ?? 0, white: 0, iced: 0, lift: 0, lean: 0 });
      }
    },
    hear(point, radius, isBlast, spell) {
      const near = (at, up = 0) => flat(point, at) < BOWL.reach + radius * 0.3 && Math.abs(point.y - at.y - up) < 4;
      // A fireball or a bolt arrives as a blast without a name
      if ((isBlast || FIRE.includes(spell)) && near(spots[0], 1.2)) lightBowl(0);
      if (spell === 'telekinesis' && !isLit(1) && near(fallenAt)) isRising = true;
      if (flat(point, bell.position) < 3 && Math.abs(point.y - bell.position.y) < 3) {
        swings = 2;
        if (quests.haveOf('goddess-bell-rung').length === 0) kit.say(SAYS.bell, 3);
        quests.happened('goddess-bell-rung');
      }
      if ((spell === 'heal' || spell === 'telekinesis') && flat(point, head.position) < 4 && Math.abs(point.y - FLOOR) < 4 && quests.haveOf('goddess-statue-mended').length === 0) {
        quests.happened('goddess-statue-mended');
        kit.say(SAYS.statue, 3);
      }
    },
    placeOf(event) {
      if (event === 'goddess-up') return { x: SHORE.x, z: SHORE.z }; // the wind that lifts her
      if (event === BOSS.id) return ASKS_AT; // the great golden sun, where one asks with E
      if (event !== 'goddess-bowl') return null;
      const n = names.findIndex((_, i) => !isLit(i));
      if (n === 1) return fallenAt; // on the mirror itself, which is to be lifted
      return n < 0 ? null : spots[n];
    },
    things: [
      {
        isNear: (feet) => !fight.isOn && !isLit(2) && flat(feet, spots[2]) < 3 && Math.abs(feet.y - FLOOR) < 2,
        use() {
          // The keepers of the bowl wake.
          kit.combat.meet({ place: { middle: gardenPlaces[2].at.clone(), radius: GARDEN.radius, stones: [], endsAt: 16, floorAt, sky: true }, kinds: ['stone-guardian', 'mirror-moths'], onWon: () => lightBowl(2) });
        },
        words: 'E: wake the keepers of the bowl',
      },
      {
        isNear: (feet) => Boolean(kit.bosses) && !fight.isOn && flat(feet, ASKS_AT) < 4 && Math.abs(feet.y - FLOOR) < 2 && (quests.boss(BOSS.id).beaten || (quests.stateOf('goddess') === 'running' && quests.stepOf('goddess')?.beat === BOSS.id)),
        use: ask,
        words: 'E: ask Aurelle for her trial',
      },
    ],
    dispose() {
      isDisposed = true;
      creatures.dispose();
      if (kit.day.shade === shade) kit.day.shade = before;
      friend?.dispose();
    },
  };
}
