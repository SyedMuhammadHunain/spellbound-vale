// The Demon Rani as she is seen in the fight: her body and island brought together as the shape of region-kit's
// BOSS, her hand that rises and falls, the burning rocks, the red ray of her diamond, the statues that walk, the
// clouds that tear before her face, and her end.
import * as THREE from 'three';
import { createPiece, loosen } from './debris.js';
import { chance, smooth } from './noise.js';
import { createIsleView } from './isle-view.js';
import { createPuffs } from './rani-cloth.js';
import { createRaniShape } from './rani-shape.js';
import { stone } from './rani-armour.js';
import { addShape } from './shapes.js';
import { ISLE } from './isle.js';

const BENDS = new THREE.Vector3(0, -14, 26); // metres that she bows to the island in the third form
const ROCKS = 10;
const BURST = { still: 1.1, falls: 5.5 }; // seconds of her end: the diamond has burst, a silence, then she is gone
const CLOUDS = { tears: 2.2, open: 5.6, gone: 7.5, eyes: 6.2 }; // seconds of the entrance
const FIRE = new THREE.Color(1, 0.45, 0.12);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { lerp } = THREE.MathUtils;
// Her hand: how much larger than the rest of her, the metres from wrist to the middle of the palm, and the metres
// that the palm comes down before the place that is struck, so that the fingers reach to it and do not hide all.
const HELD = { grow: 1.2, palm: 5.5, back: 10 };
const FLAT = V(0, 0, 1);
const TOP = V(0, 1, 0);
const RAISED = { fingers: V(0, 1, -0.3), up: V(0, -0.3, -1) };
const TIPPED = { fingers: V(0, 0.35, 0.94), up: V(0, 0.94, -0.35) };

addShape('rani-rock', () => new THREE.IcosahedronGeometry(0.5, 0));

// A place that spells can aim at, not drawn (as hitPiece of boss-world.js)
function hitPiece(radius) {
  const piece = createPiece({ shape: 'rani-rock', position: V(), scale: V(1, 1, 1), color: '#ffffff', moves: true, lives: { part: 'creature' } });
  piece.radius = radius;
  piece.worn = true;
  return piece;
}

// The sweeping ray: a bright core in a soft red sheath, from her diamond to the ground
function createBeam() {
  const group = new THREE.Group();
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  for (const [wide, color, opacity] of [[0.45, '#ffd9c0', 0.95], [1.5, '#ff1a22', 0.5], [3.2, '#a0001c', 0.22]]) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    mesh.scale.set(wide, wide, 1);
    group.add(mesh);
  }
  group.visible = false;
  return group;
}

// The burning rocks, each with a tail of fire that trails up behind it
function createRocks() {
  const rock = new THREE.IcosahedronGeometry(1.5, 1);
  const tail = new THREE.ConeGeometry(1.5, 9, 10, 1, true).translate(0, 4.6, 0);
  const rockPaint = new THREE.MeshBasicMaterial({ color: '#4a160c', fog: false });
  const tailPaint = new THREE.MeshBasicMaterial({ color: '#ff6a18', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const ember = new THREE.WireframeGeometry(rock);
  const emberPaint = new THREE.LineBasicMaterial({ color: '#ffb040', fog: false });
  return Array.from({ length: ROCKS }, () => {
    const group = new THREE.Group();
    const flame = new THREE.Mesh(tail, tailPaint);
    group.add(new THREE.Mesh(rock, rockPaint), new THREE.LineSegments(ember, emberPaint), flame);
    group.visible = false;
    return { group, flame };
  });
}

// A wall of clouds before her, in two halves that slide apart, and some that stay below
function createVeil(light, at) {
  const half = (side) => createPuffs(Array.from({ length: 90 }, (_, i) => {
    const luck = (k) => chance(i, k + (side > 0 ? 9 : 0), 510);
    return [side * (luck(1) ** 1.3 * 130 - 9), -25 + 150 * luck(2), 8 * luck(3), 17 + 15 * luck(4)];
  }), light, { dense: 0.97 });
  const halves = [-1, 1].map((side) => {
    const mesh = half(side);
    mesh.position.set(at.x, at.y, at.z + 36);
    mesh.renderOrder = 4;
    return mesh;
  });
  return halves;
}

export function createRaniFight(scene, file, arena) {
  const { isle, middle } = arena;
  const home = V(middle.x, middle.y, middle.z - ISLE.rani);
  const shape = createRaniShape(scene, file);
  // The island belongs to the arena, not to this shape: it stays under her feet while she lies fallen
  const view = (arena.view ??= createIsleView(scene, isle));
  shape.setMood(1);
  const beam = createBeam();
  const rocks = createRocks();
  const veil = createVeil(shape.light, home);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#12000e', transparent: true, depthWrite: false, fog: false }));
  shadow.visible = false;
  // The stone of her forehead as it flies apart
  const slivers = Array.from({ length: 28 }, (_, i) => {
    const mesh = new THREE.Mesh(stone(0.5, 1.4, 0.4), new THREE.MeshBasicMaterial({ color: i % 3 ? '#ff1830' : '#ff9a70', transparent: true, fog: false }));
    mesh.visible = false;
    return mesh;
  });
  const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 64), new THREE.MeshBasicMaterial({ color: '#ff3050', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  wave.visible = false;
  const marks = [0, 1].map(() => {
    const mark = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 40), new THREE.MeshBasicMaterial({ color: '#ffd070', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }));
    mark.visible = false;
    mark.renderOrder = 8;
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), new THREE.MeshBasicMaterial({ color: '#ff2a44', transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }));
    heart.renderOrder = 8;
    mark.add(heart);
    return mark;
  });
  scene.add(...marks, beam, shadow, wave, ...veil, ...rocks.map((r) => r.group), ...slivers);

  const bodies = [
    { name: 'armour', reach: 16, pieces: [hitPiece(10), hitPiece(9), hitPiece(9)] },
    { name: 'face', reach: 12, pieces: [hitPiece(9)] },
    { name: 'hand', reach: 9, pieces: [hitPiece(7), hitPiece(7)] },
    { name: 'gem', reach: 7, pieces: [hitPiece(4.5), hitPiece(5)] }, // on her brow, and on her breast
  ];
  // A spell counts only near the middle of a body (foes.js), so the reach of one with targets apart spans them all.
  for (const body of bodies) Object.assign(body, { middle: (out) => out.copy(body.pieces[0].position), wide: body.reach });

  const pose = { at: home, look: V() };
  const over = new THREE.Vector3();
  const hands = { l: { at: V(), fingers: null }, r: { at: V(), fingers: null } };
  let revealed = null; // the age of the entrance, null when it is over
  let end = null; // the age of her end
  let isShort = false;
  let clock = 0;
  const [eye, point, way] = [V(), V(), V()];
  const walking = new Map(); // statue → where its pieces stood about it

  // ---- Her hands ----
  // One hand with the middle of its palm at a place: the wrist, which is what her arm is moved by, lies behind it.
  function holdAt(side, palm, fingers, up, how) {
    const one = hands[side];
    one.at.copy(palm).addScaledVector(fingers, -HELD.palm * HELD.grow / fingers.length());
    pose[`hand_${side}`] = Object.assign(one, { fingers, up, grow: HELD.grow, ...how });
  }
  function moveHands(b) {
    pose.hand_l = pose.hand_r = null;
    const { blow, hand } = b.data;
    const isRising = b.running.includes('hand') && blow && !blow.isStruck;
    if (hand) { // it lies where it struck, the palm before the place and the fingers reaching to it
      holdAt(hand.side, over.copy(hand.at).setY(middle.y + 1.3).add(way.set(0, 0, -HELD.back)), FLAT, TOP, { curl: 0.2, fast: 7 });
    } else if (isRising) {
      const falls = b.state === 'attacking';
      const s = blow.side === 'l' ? 1 : -1;
      if (falls) holdAt(blow.side, over.copy(blow.at).setY(middle.y + 1.3).add(way.set(0, 0, -HELD.back)), FLAT, TOP, { curl: 0.15, fast: 11 });
      else {
        // First it stands before her as an open hand, palm to the witch and fingers spread, so that it is known at
        // once for what it is; then it tips over, high above the place, and its shadow lies under it.
        const tips = smooth((b.announce - 0.5) / 0.4);
        over.set(s * 8 * (1 - tips), 15 + 5 * tips, -28 + 14 * tips).add(way.copy(blow.at).setY(middle.y));
        holdAt(blow.side, over, RAISED.fingers.clone().lerp(TIPPED.fingers, tips), RAISED.up.clone().lerp(TIPPED.up, tips), { curl: 0.02, fast: 3 });
      }
    }
    // She lifts both hands, palms up, when she calls her army or turns the world over.
    if (!hand && !isRising && b.state !== 'roaming' && (b.running.includes('army') || b.running.includes('upside'))) {
      for (const [side, s] of [['l', 1], ['r', -1]]) {
        const one = hands[side];
        one.at.set(home.x + s * 38, middle.y + 24 + 3 * Math.sin(clock * 1.5), home.z + 30);
        pose[`hand_${side}`] = Object.assign(one, { curl: 0.45, fast: 1.8, up: V(0, -1, 0) });
      }
    }
    // She leans in when her hand has far to go.
    const reaching = hand ?? (isRising ? blow : null);
    return reaching ? Math.max(0, Math.min(34, reaching.at.z - home.z - 46)) : 0;
  }

  // ---- What flies and walks ----
  function moveRocks(b) {
    const meteors = b.shots.filter((shot) => shot.meteor);
    rocks.forEach((rock, i) => {
      const shot = meteors[i];
      rock.group.visible = Boolean(shot);
      if (!shot) return;
      rock.group.position.copy(shot.at);
      way.copy(shot.velocity).negate().normalize();
      rock.group.quaternion.setFromUnitVectors(point.set(0, 1, 0), way);
      rock.flame.scale.set(1, 0.8 + 0.3 * chance(Math.floor(clock * 20), i, 511), 1);
    });
  }

  function moveStatues(b) {
    const structures = arena.structures ?? [];
    const walkers = b.hazards.filter((h) => h.statue);
    for (const walker of walkers) {
      const structure = structures.find((s) => s.thing === walker.statue);
      if (!structure) continue;
      let own = walking.get(walker.statue);
      if (!own) {
        walking.set(walker.statue, own = { structure, facing: walker.statue.facing, parts: structure.pieces.map((p) => ({ piece: p, offset: p.home.position.clone().sub(V(walker.statue.x, middle.y, walker.statue.z)) })) });
      }
      const turn = -(walker.facing - own.facing);
      const step = walker.isStopped ? 0 : Math.abs(Math.sin(clock * 3.2));
      for (const [i, { piece, offset }] of own.parts.entries()) {
        if (piece.state !== 'solid') continue;
        piece.position.copy(offset).applyAxisAngle(point.set(0, 1, 0), turn).add(walker.at).setY(middle.y + offset.y + (i > 1 ? step * 0.35 : 0));
        piece.rotation.setFromAxisAngle(point, turn).multiply(piece.home.rotation);
        piece.changed = true;
      }
      structure.center.set(walker.at.x, middle.y + 2, walker.at.z);
    }
    for (const [statue, own] of walking) {
      if (walkers.some((w) => w.statue === statue)) continue;
      walking.delete(statue);
      for (const { piece } of own.parts) if (piece.state === 'solid') loosen(piece, way.set((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3));
    }
  }

  function moveBeam(b) {
    const { ray } = b.data;
    const isOn = Boolean(ray?.isOn) && b.state === 'attacking';
    beam.visible = isOn;
    if (!isOn) return;
    shape.jointAt('gem', eye);
    // the ray runs to the far rim in the way it sweeps
    const x = middle.x;
    const z = middle.z - 68;
    point.set(x + Math.cos(ray.angle) * 100, middle.y, z + Math.sin(ray.angle) * 100);
    beam.position.copy(eye);
    beam.lookAt(point);
    beam.children.forEach((mesh, i) => {
      const beat = 1 + 0.15 * Math.sin(clock * 40 + i * 2);
      const wide = [0.45, 1.5, 3.2][i] * beat;
      mesh.scale.set(wide, wide, eye.distanceTo(point));
    });
  }

  // ---- The clouds that hid her all game tear open ----
  function moveVeil() {
    const age = revealed;
    const open = age === null ? 1 : isShort ? smooth(age / 2) : smooth((age - CLOUDS.tears) / (CLOUDS.open - CLOUDS.tears));
    veil.forEach((half, i) => {
      const s = i ? 1 : -1;
      half.position.x = home.x + s * open * 175;
      half.position.y = home.y - open * open * 30;
      half.material.uniforms.dense.value = 0.97 * (1 - smooth(open * 1.15 - 0.15));
      half.visible = open < 1;
    });
    // Behind them she is a shape in the dark; her face takes light as they part, and then she opens her eyes.
    shape.light.wake.value = age === null || isShort ? 1 : lerp(0.25, 1, smooth((age - CLOUDS.tears - 0.6) / 3));
    pose.shut = age === null || isShort ? 0 : 1 - smooth((age - CLOUDS.eyes) / 0.35);
    pose.wide = age !== null && !isShort && age > CLOUDS.eyes ? smooth((age - CLOUDS.eyes) / 0.5) : 0;
    pose.bow = age === null || isShort ? 0 : 0.3 * (1 - smooth((age - CLOUDS.eyes + 1.2) / 2));
  }

  // ---- Her end: the diamond bursts, a silence, she falls apart into red light and clouds ----
  function moveEnd() {
    const age = end;
    const burst = age !== null;
    shape.gem.visible = shape.halo.visible = !burst;
    const gone = burst ? smooth((age - BURST.still) / BURST.falls) : 0;
    shape.light.gone.value = gone;
    shape.light.purple.value = burst ? smooth(age / 0.25) * (1 - smooth((age - BURST.still - 2) / 3)) : 0;
    wave.visible = burst && age < 1.6;
    slivers.forEach((mesh, i) => {
      mesh.visible = burst && age < 4;
      if (!mesh.visible) return;
      shape.jointAt('gem', eye);
      const angle = i * 2.39996;
      const up = 1 - 2 * (i + 0.5) / slivers.length;
      const flat = Math.sqrt(1 - up * up);
      // they leap out, hang in the stopped time, and fall
      const far = 22 * (1 - Math.exp(-age * 4)) + Math.max(0, age - BURST.still) * 4;
      mesh.position.set(Math.cos(angle) * flat * far, up * far - Math.max(0, age - BURST.still) ** 2 * 3, Math.sin(angle) * flat * far).add(eye);
      mesh.rotation.set(angle, angle * 2 + age * 0.4, angle * 3);
      mesh.scale.setScalar(0.6 + 1.8 * chance(i, 1, 512));
      mesh.material.opacity = 1 - smooth((age - 2.5) / 1.5);
    });
    if (wave.visible) {
      shape.jointAt('gem', wave.position);
      wave.scale.setScalar(2 + 75 * (1 - Math.exp(-age * 2.5)));
      wave.material.opacity = 0.8 * (1 - age / 1.6);
    }
    if (gone >= 1) shape.isVisible = false;
    return { purple: shape.light.purple.value, clear: burst ? smooth((age - BURST.still - 2.5) / 3) : 0 };
  }

  // In the third form only her diamonds can be hurt, and both of them are: the armour does not stand before the one
  // on her breast, and a ring of light goes round each.
  function placeBodies(isBare = false) {
    const [armour, face, hand, gem] = bodies;
    shape.jointAt(isBare ? 'pelvis' : 'heart', armour.pieces[0].position);
    shape.jointAt('upperarm_l', armour.pieces[1].position);
    shape.jointAt('upperarm_r', armour.pieces[2].position);
    shape.jointAt('Head', face.pieces[0].position).y += 6;
    shape.jointAt('middle_01_l', hand.pieces[0].position);
    shape.jointAt('middle_01_r', hand.pieces[1].position);
    shape.jointAt('gem', gem.pieces[0].position);
    if (isBare) shape.jointAt('heart', gem.pieces[1].position);
    else gem.pieces[1].position.copy(gem.pieces[0].position);
    for (const body of bodies) body.reach = body.wide + Math.max(...body.pieces.map((p) => p.position.distanceTo(body.pieces[0].position)));
  }

  // Slow rings, so that the eye is drawn to where a spell will tell
  function moveMarks(isBare, her) {
    const { pieces } = bodies[3];
    for (const [i, mark] of marks.entries()) {
      mark.visible = isBare;
      if (!isBare) continue;
      mark.position.copy(pieces[i].position);
      if (her?.feet) mark.lookAt(her.feet);
      mark.scale.setScalar((i === 0 ? 3.4 : 4.4) * (1 + 0.16 * Math.sin(clock * 3.4 + i)));
    }
  }

  return {
    marks, shape, view, bodies, veil, beam,
    parts: shape.parts,
    pieces: bodies.flatMap((body) => body.pieces),

    update(dt, b, her) {
      clock += dt;
      if (b.state !== 'waiting' && end === null) revealed = null;
      pose.look.copy(her.feet).y += 1.5;
      const reaches = moveHands(b);
      const bend = b.form === 3 && b.state !== 'changing' ? 1 : 0;
      pose.lean = way.copy(BENDS).multiplyScalar(bend).clone();
      pose.lean.z += reaches;
      for (const one of b.data.seen ?? []) shape.react(one.spell, one.point);
      if (b.data.seen) b.data.seen.length = 0;
      moveVeil();
      const last = moveEnd();
      if (end !== null) pose.shut = smooth(end / 0.8);
      shape.update(dt, pose);
      const isBare = b.form === 3 && b.state !== 'changing' && end === null;
      placeBodies(isBare);
      moveMarks(isBare, her);
      moveRocks(b);
      moveStatues(b);
      moveBeam(b);
      const { blow } = b.data;
      shadow.visible = b.running.includes('hand') && Boolean(blow) && !blow.isStruck;
      if (shadow.visible) {
        shadow.position.copy(blow.at).y += 0.08;
        shadow.scale.setScalar(4 + 16 * b.announce); // wider than the blow: the whole sky is coming down
        shadow.material.opacity = 0.3 + 0.35 * b.announce;
      }
      const isToCome = b.state === 'announcing' || b.state === 'attacking';
      view.update(dt, { form: b.form, names: isToCome ? b.running : [], share: b.announce, ...last });
      shape.light.underColor.value.copy(view.sign.color).lerp(FIRE, 0.65);
    },

    // The entrance, at its age in seconds
    reveal(age, short) { [revealed, isShort] = [age, short]; },
    // Her end, in seconds after the silence
    fallApart(age) { end = age; },

    breakOff: (group, velocity) => shape.breakOff(group, velocity),
    jointAt: (name, out) => shape.jointAt(name === 'middle' ? 'heart' : name, out),
    setForm(n) { shape.light.cracks.value = [0.6, 1.3, 2.2][n - 1]; },
    set isVisible(value) { shape.isVisible = value; },
    get isVisible() { return shape.isVisible; },

    dispose() {
      shape.dispose();
      scene.remove(...marks, beam, shadow, wave, ...veil, ...rocks.map((r) => r.group), ...slivers);
    },
  };
}
