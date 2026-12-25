// The great moments of the fight with Odran: how he comes, and the end. He is beaten; he kneels, laughs, lifts his head
// and roars, and every hill answers. No flash: every light grows and fades softly.
import * as THREE from 'three';
import { groundHeight } from './ground.js';
import { ARENAS, DOORS } from './beast-places.js';

export const ROAR_LASTS = 11; // seconds, after the golden line
// when what begins, in seconds
export const AT = { kneel: 0, laugh: 2.2, lift: 4.1, roar: 5.1, answer: 6.1, still: 8.6 };
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { min, max, sin, cos, PI } = Math;
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);

// The pose and the face at `age` seconds of the end
export function roarPose(age) {
  if (age < AT.laugh) return { clip: 'kneel', time: min(1.6, age), loops: false, show: { lids: 0.85, ears: 0.6, headUp: -0.3, upright: 0.3 } };
  if (age < AT.lift) {
    const shake = sin((age - AT.laugh) * 17);
    return { clip: 'kneel', time: 1.6, loops: false, show: { lids: 0.95, jaw: 0.35 + 0.2 * shake, headUp: 0.25 + 0.14 * shake, chest: 0.2 + 0.25 * shake, upright: 0.8 } };
  }
  const up = smooth(age, AT.lift, AT.roar);
  const open = smooth(age, AT.roar - 0.15, AT.roar + 0.25) * (1 - smooth(age, AT.still, AT.still + 0.8));
  return {
    clip: 'kneel', time: 1.6, loops: false, lean: -0.1 * up,
    show: { upright: 0.8 + 0.2 * up, headUp: 0.25 + 0.9 * up - 0.25 * smooth(age, AT.still + 0.4, ROAR_LASTS), chest: up, jaw: open, lids: 0.2 + 0.7 * open, ears: 0.55 * open, mane: up },
  };
}

// The lights of the end: rings that go out from his mouth, drum beats that run over the ground, and on every hill a
// column of light in the colour of those who call.
const CALLS = ['#8fb4ff', '#d99bff', '#ffd27a'];
const HILLS = 12;
export function createRoarSigns(scene) {
  let group = null;
  let rings = [];
  let beats = [];
  let beams = [];
  let glow = null;
  const material = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

  function make(at) {
    group = new THREE.Group();
    const torus = new THREE.TorusGeometry(1, 0.012, 6, 64);
    rings = Array.from({ length: 5 }, () => new THREE.Mesh(torus, material('#ffdc8a')));
    const flat = new THREE.RingGeometry(0.93, 1, 64).rotateX(-PI / 2);
    beats = Array.from({ length: 4 }, () => new THREE.Mesh(flat, material('#ffbf5a')));
    const column = new THREE.CylinderGeometry(0.5, 1, 1, 12, 1, true).translate(0, 0.5, 0);
    beams = Array.from({ length: HILLS }, (_, i) => {
      const a = (i / HILLS) * PI * 2 + 0.3;
      const far = 34 + (i % 3) * 14;
      const mesh = new THREE.Mesh(column, material(CALLS[i % 3]));
      const [x, z] = [at.x + sin(a) * far, at.z + cos(a) * far];
      mesh.position.set(x, groundHeight(x, z), z);
      return mesh;
    });
    glow = new THREE.PointLight('#ffca6a', 0, 16, 1.6);
    group.add(...rings, ...beats, ...beams, glow);
    scene.add(group);
  }

  const mouth = v();
  return {
    // what the body does while the end lasts
    act: (b) => roarPose(b.ending.age ?? b.ending.share * ROAR_LASTS),
    update(dt, b, body) {
      if (!b.ending) {
        if (group) group.visible = false;
        return;
      }
      if (!group) make(b.at);
      group.visible = true;
      const age = b.ending.age ?? b.ending.share * ROAR_LASTS;
      body.jointAt('Head', mouth);
      mouth.y += 0.2;
      rings.forEach((ring, i) => {
        const t = (age - AT.roar - i * 0.42) / 1.8;
        ring.visible = t > 0 && t < 1;
        ring.position.copy(mouth).y += t * 5;
        ring.rotation.x = PI / 2;
        ring.scale.setScalar(0.4 + t * 3.6);
        ring.material.opacity = 0.3 * sin(PI * max(0, min(1, t)));
      });
      beats.forEach((beat, i) => {
        const t = (age - AT.answer - i * 0.7) / 1.6;
        beat.visible = t > 0 && t < 1;
        beat.position.set(b.at.x, b.floorAt(b.at.x, b.at.z) + 0.12, b.at.z);
        beat.scale.setScalar(1 + t * 16);
        beat.material.opacity = 0.4 * (1 - max(0, t));
      });
      beams.forEach((beam, i) => {
        // one after another, round the whole sky
        const t = smooth(age, AT.answer + ((i * 5) % HILLS) * 0.16, AT.answer + 0.9 + ((i * 5) % HILLS) * 0.16);
        const gone = smooth(age, ROAR_LASTS - 1.2, ROAR_LASTS);
        beam.visible = t > 0;
        beam.scale.set(1.3 * t, 6 + 42 * t, 1.3 * t);
        beam.material.opacity = 0.3 * t * (1 - gone);
      });
      // behind him: it draws a golden edge round him and leaves his face clear
      glow.position.set(mouth.x + sin(b.facing) * 1.4, mouth.y + 0.4, mouth.z + cos(b.facing) * 1.4);
      glow.intensity = 2.5 * smooth(age, AT.lift, AT.roar) * (1 - smooth(age, AT.still, ROAR_LASTS));
    },
    dispose() {
      if (!group) return;
      scene.remove(group);
      for (const mesh of [...rings, ...beats, ...beams]) mesh.material.dispose();
      rings[0].geometry.dispose();
      beats[0].geometry.dispose();
      beams[0].geometry.dispose();
    },
  };
}

// ending.at of the BOSS: what is said and thrown up while the pose plays. ctx: see boss-world.js
export function lastRoar(age, { b, effects, say }) {
  const once = (key, when) => {
    if (age < when || b.data[key]) return false;
    b.data[key] = true;
    return true;
  };
  const above = (high) => v(b.at.x, b.floorAt(b.at.x, b.at.z) + high, b.at.z);
  if (once('laughs', AT.laugh)) say?.('Ha! Ha ha! Such a small one... and you stood.', 2.6);
  if (once('roars', AT.roar)) {
    effects?.puff?.(above(0), 24, 3.5, 1.6);
    effects?.burst?.(above(3), '#ffd27a', 30, 8, 0.2, 1.6, -1);
  }
  if (once('answers', AT.answer)) {
    say?.('From every hill the wolves howl, the foxes call, and the great drums answer.', 4);
    for (let i = 0; i < HILLS; i++) {
      const a = (i / HILLS) * PI * 2 + 0.3;
      const far = 34 + (i % 3) * 14;
      const [x, z] = [b.at.x + sin(a) * far, b.at.z + cos(a) * far];
      effects?.burst?.(v(x, groundHeight(x, z) + 4, z), CALLS[i % 3], 18, 5, 0.8, 2.2, -2);
    }
  }
}

// entrance.at of the BOSS: the palace doors, he walks down, takes water, offers it to her and puts on his sun coat.
export function entrance(age, { b }) {
  const { middle } = ARENAS.court;
  const walked = smooth(age, 0.3, 4.6);
  b.at.set(DOORS.x + (middle.x - DOORS.x) * walked, 0, DOORS.z - 1 + (middle.z - DOORS.z + 1) * walked);
  b.at.y = b.floorAt(b.at.x, b.at.z);
  b.facing = Math.atan2(b.at.x - middle.x, b.at.z - (middle.z - 30)); // down into the court
  if (age < 4.6) b.data.act = { clip: 'walk', time: age * 0.8 };
  else if (age < 6.2) b.data.act = { clip: 'raise', time: min(0.53, (age - 4.6) * 0.6), loops: false, show: { headUp: 0.35, lids: 0.7 } };
  else b.data.act = { clip: 'idle', show: { jaw: age < 7 ? 0.25 + 0.2 * sin(age * 14) : 0 } };
}
