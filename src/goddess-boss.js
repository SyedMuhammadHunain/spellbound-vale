// Aurelle in the world: the rules of goddess.js with her body (goddess-shape.js) and her magic (goddess-magic.js), as a
// boss of boss.js: boss-world.js makes BOSS.shape(scene, files) once and calls update(dt, b) every picture.
import * as THREE from 'three';
import { AURELLE, change, ending, entrance, FROZEN_MIRROR, mirrorsOf } from './goddess.js';
import { createGoddessMagic } from './goddess-magic.js';
import { createGoddessShape, loadGoddess } from './goddess-shape.js';
import { FLOOR, GREAT_MIRROR, MIDDLE } from './sky-temple.js';

const PETAL_GROUPS = ['wingL', 'wingR']; // they fall as petals at the end
const ARMOUR = ['shoulderL', 'shoulderR', 'bracers', 'collar', 'breast', 'belt', 'crown'];
const EASE = 7; // how fast her arms and wings follow what she wants
const DIMMED = 0.15; // of the shine of her armour, while black fire eats it
const LAMPS = 0.85; // how much of the temple's own lamps goes out in her night

const { smoothstep } = THREE.MathUtils;
const way = new THREE.Vector3();

// How she holds herself in each state. up, spread, point, raise: see goddess-shape.js
function poseOf(b) {
  const { attack, state, age, share } = b;
  const wanted = { up: 0, spread: 0, point: 0, raise: 0, lift: 0, clip: 'idle', time: age, loops: true };
  if (state === 'roaming' && b.velocity.lengthSq() > 1.5 && b.form === 1) wanted.clip = 'walk';
  if (state === 'announcing' || state === 'attacking') {
    const much = state === 'announcing' ? smoothstep(share, 0, 0.6) : 1;
    if (attack === 'lance') wanted.point = much;
    if (attack === 'wind' || attack === 'halos') wanted.spread = much;
    if (attack === 'ring') wanted.spread = much * 0.55;
    if (attack === 'statues') wanted.up = much;
    if (attack === 'mornings') wanted.raise = state === 'announcing' ? much : 1 - share;
    if (attack === 'mornings' && state === 'attacking') wanted.point = share;
    wanted.lift = much * (attack === 'wind' ? 0.45 : 0.22);
  }
  if (state === 'stunned') Object.assign(wanted, { clip: 'hitHead', loops: false });
  if (state === 'calm') Object.assign(wanted, { clip: 'talk' });
  return wanted;
}

// A copy of her that is seen beside her: the same body and robes, without a shadow of its own
function createImage(scene, shape) {
  const body = new THREE.SkinnedMesh(shape.mesh.geometry, shape.mesh.material);
  body.bindMode = THREE.DetachedBindMode;
  body.bind(shape.mesh.skeleton, new THREE.Matrix4());
  const cloth = new THREE.Mesh(shape.cloth.mesh.geometry, shape.cloth.mesh.material);
  const own = [body, cloth];
  for (const mesh of own) {
    mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false;
    scene.add(mesh);
  }
  const [from, to] = [new THREE.Matrix4(), new THREE.Matrix4()];
  return {
    // Seen at `at`, turned by `turn` against her who stands at `truly`
    show(truly, at, turn) {
      to.makeRotationY(turn).setPosition(at.x, at.y, at.z).multiply(from.makeTranslation(-truly.x, -truly.y, -truly.z));
      for (const mesh of own) {
        mesh.visible = true;
        mesh.matrix.copy(to);
        mesh.matrixWorldNeedsUpdate = true;
      }
    },
    hide() { for (const mesh of own) mesh.visible = false; },
    dispose() { scene.remove(...own); },
  };
}

// scene: a three.js scene. file: see loadGoddess. structures: those of the temple, for its mirrors and lamps.
export function createAurelleShape(scene, file, { structures = [], camera = null, isCalm = () => false, effects = null } = {}) {
  const shape = createGoddessShape(scene, file);
  const magic = createGoddessMagic(scene);
  const images = [createImage(scene, shape), createImage(scene, shape)];
  // Only she who is true has a shadow on the floor.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a1440', transparent: true, opacity: 0.55, depthWrite: false }));
  shadow.visible = false;
  scene.add(shadow);
  const held = { up: 0, spread: 0, point: 0, raise: 0, lift: 0, wings: 0 };
  const at = new THREE.Vector3();
  const [hand, sky, staff] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let night = 0;
  let time = 0;
  let dimmed = 0;
  let lastLamps = 0;
  let dim = 0;
  let enteringAge = null;
  let haze = null; // the smoke of bursts of fire would hide her: none while she fights
  const smokes = (isFighting) => {
    if (!effects) return;
    if (isFighting) {
      haze ??= effects.haze;
      effects.haze = 0;
    } else if (haze !== null) [effects.haze, haze] = [haze, null];
  };
  const eye = new THREE.Vector3();

  // Her armour breaks off when the rules say so, and a mirror when it cracks.
  const lostNow = new Set();
  function takeOff(b) {
    for (const group of b.broken) {
      if (lostNow.has(group)) continue;
      lostNow.add(group);
      shape.breakOff(group, way.set(0, 2, 0), 3);
    }
  }
  const mirrorSites = () => structures.filter((s) => s.site.part === 'templeMirror');
  // The glass of the temple tells the rules which mirrors stand, and theirs breaks the glass.
  function watchMirrors(b) {
    for (const m of mirrorsOf(b)) {
      const own = mirrorSites().find((s) => Math.hypot(s.site.x - m.at.x, s.site.z - m.at.z) < 1);
      if (!own) continue;
      const glass = own.pieces.filter((p) => p.shape === 'box' && p.layer >= 2 && p.layer <= 5);
      const stands = glass.filter((p) => p.state === 'solid').length;
      if (m.broken && !m.wasBroken && stands === glass.length) {
        for (const piece of glass) {
          way.set((Math.random() - 0.5) * 7, Math.random() * 5, (Math.random() - 0.5) * 7);
          piece.state = 'loose';
          piece.velocity.copy(way);
          piece.changed = true;
        }
        m.wasBroken = true;
      } else m.broken = stands < glass.length * 0.7;
      if (!m.broken) m.wasBroken = false;
      if (glass.some((p) => p.frozen > 0)) m.frozen = FROZEN_MIRROR;
    }
  }
  // In her night only she and her six mirrors shine: the lamps of the temple go out.
  function lamps(how) {
    if (Math.abs(how - lastLamps) < 0.02 && !(how === 0 && lastLamps > 0)) return;
    lastLamps = how;
    for (const structure of structures) {
      if (structure.site.part === 'templeMirror') continue;
      for (const piece of structure.pieces) {
        if (!piece.shape.startsWith('glow-')) continue;
        piece.color.copy(piece.home.color).multiplyScalar(1 - LAMPS * how);
        piece.changed = true;
      }
    }
  }

  return {
    shape, magic,
    get pieces() { return shape.pieces; },
    get night() { return night; }, // for takeSun of goddess.js
    get dim() { return dim; }, // for dimLook
    set enteringAge(age) { enteringAge = age; }, // while she steps out of the great mirror, see entrance.at
    get parts() { return shape.parts; },
    update(dt, b) {
      time += dt;
      smokes(!['waiting', 'dead', 'calm'].includes(b.state));
      const calm = isCalm();
      const entering = b.state === 'waiting' && enteringAge !== null ? { age: enteringAge } : null;
      const leaving = b.ending;
      const wanted = poseOf(b);
      let [wings, white, taken, wave, beamsMuch, nightNow] = [b.form === 2 ? 1 : 0, 0, null, null, 0, b.form === 2 ? 1 : 0];
      at.copy(b.at).setY(b.at.y + (b.data.up ?? 0));
      let { facing } = b;
      if (entering) {
        const now = entrance.at(entering.age);
        at.set(MIDDLE.x, FLOOR + 0.35, THREE.MathUtils.lerp(MIDDLE.z - GREAT_MIRROR.out + 0.6, b.at.z, now.step));
        Object.assign(wanted, { clip: now.clip, time: entering.age, up: now.up });
        white = now.white;
        facing = Math.PI;
      }
      if (b.state === 'changing') {
        const now = change.at(b.age);
        Object.assign(wanted, { clip: 'idle', up: now.up, lift: now.lift });
        [wings, nightNow] = [now.wings, now.night];
        // The sun comes down out of the sky into her hand, and goes out.
        const comes = smoothstep(b.age, 0.9, change.takesAt);
        shape.jointAt('hand_l', hand).y += 0.35;
        if (b.age > 0.5 && b.age < change.takesAt + 0.5) {
          sky.set(-0.45, 0.42, -0.75).normalize().multiplyScalar(32).add(hand);
          const gone = smoothstep(b.age, change.takesAt, change.takesAt + 0.5);
          taken = { at: sky.lerp(hand, comes * comes), size: THREE.MathUtils.lerp(11, 1.3, comes) * (1 - gone) };
        }
        const out = b.age - change.takesAt - 0.2;
        if (out > 0 && out < 1.8) wave = { at: hand.set(b.at.x, FLOOR + 1.2, b.at.z), r: 1 + out * 20, much: 1 - out / 1.8 };
      }
      if (b.state === 'dead') {
        const now = ending.at(leaving?.age ?? b.age);
        Object.assign(wanted, { clip: now.sits ? 'sit' : 'idle', spread: now.sits ? 0 : 0.45, lift: now.sits ? 0 : 0.35 });
        [wings, white, beamsMuch, nightNow] = [now.wingsFall ? 0 : 1, now.white, now.beams, now.night];
        if (now.sits) at.y = FLOOR - 1;
        for (const [fall, groups] of [[now.wingsFall, PETAL_GROUPS], [now.armourFalls, ARMOUR]]) {
          if (!fall) continue;
          for (const group of groups) {
            for (const part of shape.partsOf(group)) {
              if (!part.isWorn) continue;
              magic.burst(part.piece.position, 14, 3.5, 2.5);
              for (const piece of shape.breakOff(group, way.set(0, 1, 0))) Object.assign(piece, { state: 'gone' });
            }
          }
        }
      }
      for (const name of ['up', 'spread', 'point', 'raise', 'lift']) held[name] += (wanted[name] - held[name]) * (1 - Math.exp(-dt * EASE));
      held.wings += (wings - held.wings) * (1 - Math.exp(-dt * 4));
      night = nightNow;
      const blazes = (b.state === 'announcing' || b.state === 'attacking') && (b.attack === 'lance' || b.attack === 'mornings');
      const wantsDim = beamsMuch > 0 ? 0.55 * beamsMuch : blazes ? 0.45 : 0;
      dim += (wantsDim * (1 - night * 0.6) - dim) * (1 - Math.exp(-dt * (calm ? 2 : 5)));
      dimmed += ((b.data.dim > 0 ? 1 : 0) - dimmed) * (1 - Math.exp(-dt * 5));
      takeOff(b);
      watchMirrors(b);
      shape.update(dt, {
        at, facing, floor: FLOOR, clip: wanted.clip, time: wanted.clip === 'idle' ? time : wanted.time, loops: wanted.loops,
        ...held, shining: 1 - (1 - DIMMED) * dimmed, night, white, iced: b.state === 'frozen' ? 1 : 0,
        lean: b.state === 'stunned' ? 0.12 : 0,
      });
      // Three mornings: two more of her, where the rules have them
      const mornings = b.attack === 'mornings' && (b.state === 'announcing' || b.state === 'attacking') ? b.data.mornings : null;
      shadow.visible = Boolean(mornings);
      let n = 0;
      if (mornings) {
        shadow.position.set(at.x, FLOOR + 0.04, at.z);
        const own = Math.atan2(mornings.aim.x - at.x, mornings.aim.z - at.z);
        mornings.images.forEach((image, i) => {
          if (i === mornings.truth) return;
          if (!image.isGone) images[n].show(at, image.at, Math.atan2(mornings.aim.x - image.at.x, mornings.aim.z - image.at.z) - own);
          else images[n].hide();
          n += 1;
        });
      } else for (const image of images) image.hide();
      lamps(night);
      shape.staffTip(staff);
      magic.update(dt, b, camera?.position ?? eye.set(MIDDLE.x, FLOOR + 3, MIDDLE.z + 14), { night, taken, wave: calm ? null : wave, isCalm: calm, beamsTo: beamsMuch > 0 ? shape.jointAt('spine_03', hand) : null, beamsMuch });
    },
    breakOff: (group, velocity) => shape.breakOff(group, velocity),
    jointAt: (name, out) => shape.jointAt(name === 'middle' ? 'spine_02' : name, out),
    set isVisible(value) { shape.isVisible = value; },
    dispose() {
      smokes(false);
      lamps(0);
      for (const image of images) image.dispose();
      magic.dispose();
      shape.dispose();
      scene.remove(shadow);
      shadow.geometry.dispose();
      shadow.material.dispose();
    },
  };
}
export const BOSS = { ...AURELLE, load: loadGoddess, shape: createAurelleShape };
