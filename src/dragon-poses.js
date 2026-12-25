// How Vorrak moves: heavy wingbeats and gliding, leaning into turns, the neck drawing back before fire, the tail
// following late, and the great fall when his wing breaks. Every movement is eased, so that his weight is felt.
import * as THREE from 'three';
import { CHANGE, ENTRANCE } from './dragons-boss.js';
import { NECK_BONES, TAIL_BONES } from './dragon-body.js';

const BEAT = 2.5; // radians a second of the great wings
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

// The turns that bring the bones of a limb from how they were made to another pose. places: joints of both.
export function turnsBetween(from, to) {
  const before = new THREE.Quaternion(); // of the bones above, together
  return from.slice(0, -1).map((joint, i) => {
    const a = from[i + 1].clone().sub(joint).normalize();
    const b = to[i + 1].clone().sub(to[i]).normalize();
    const whole = new THREE.Quaternion().setFromUnitVectors(a, b);
    const own = before.clone().invert().multiply(whole);
    before.copy(whole);
    return own;
  });
}

function wingTurns(open, folded) {
  const [arm, fore] = turnsBetween([open.shoulder, open.elbow, open.wrist], [folded.shoulder, folded.elbow, folded.wrist]);
  const above = arm.clone().multiply(fore).invert();
  const fingers = open.tips.map((tip, k) => {
    const whole = new THREE.Quaternion().setFromUnitVectors(tip.clone().sub(open.wrist).normalize(), folded.tips[k].clone().sub(folded.wrist).normalize());
    return above.clone().multiply(whole);
  });
  return { arm, fore, fingers };
}

export function createVorrakMoves({ root, bones, skeleton, scale, chest }) {
  const wings = { R: wingTurns(skeleton.wings.open.R, skeleton.wings.folded.R), L: wingTurns(skeleton.wings.open.L, skeleton.wings.folded.L) };
  const legs = skeleton.legs.fly.map((joints, i) => turnsBetween(joints, skeleton.legs.stand[i]));
  const now = { flap: 0, outer: 0, fold: 0, stand: 0, neck: 0, neckYaw: 0, head: 0, headYaw: 0, jaw: 0, tail: 0, tailYaw: 0, pitch: 0, roll: 0, sink: 0, spin: 0, paw: 0 };
  const rate = {};
  const want = {};
  const glow = {};
  const flap = new THREE.Quaternion();
  const still = new THREE.Quaternion();
  let clock = 0;
  let beat = 0;
  let lastFacing = null;
  let turning = 0;
  let lastLife = null;
  let hurt = 0;
  let black = 0;

  // ---- What the body wants to do ----
  function flying(dt, strength = 1) {
    beat += BEAT * dt * (0.8 + strength * 0.3);
    const cycle = (clock % 7) / 7;
    const beats = strength >= 1.2 ? 1 : clamp(Math.min(cycle, 0.62 - cycle) * 8, 0, 1) * strength;
    want.flap = beats * 0.62 * Math.sin(beat) + (1 - beats) * 0.16;
    want.outer = beats * 0.5 * Math.sin(beat - 1.2) - (1 - beats) * 0.1;
    want.stand = 0;
    want.neck = 0.18 + beats * 0.07 * Math.sin(beat + 1.5);
    want.head = -0.3;
    want.tail = -0.1 * beats * Math.sin(beat - 2);
    rate.flap = rate.outer = 30;
  }

  function standing() {
    want.stand = 1;
    want.fold = 0.24; // half open and raised: he fills the top
    want.outer = 0.16;
    want.flap = 0.5 + 0.03 * Math.sin(clock * 1.3);
    want.neck = 0.15 + 0.03 * Math.sin(clock * 1.3);
    want.head = -0.25;
    want.tail = 0.02;
    want.tailYaw = 0.35 * Math.sin(clock * 0.9);
  }

  function attacking(dt, b) {
    const { attack, share } = b;
    const isWarning = b.state === 'announcing';
    if (attack === 'breath') {
      if (isWarning) {
        Object.assign(want, { neck: 0.95, head: -0.85, jaw: 0.15 });
        glow.throat = b.announce;
      } else {
        const sweep = b.data.breath.side * 1.1 * (share - 0.5);
        Object.assign(want, { neck: -0.1, head: clamp(b.data.breath.pitch, -0.8, 0.5) + 0.05, jaw: 0.75, neckYaw: sweep * 0.6, headYaw: sweep * 0.4 });
        glow.throat = 1;
        rate.neck = rate.head = 14;
      }
    } else if (attack === 'shards') {
      Object.assign(want, { neck: 0.6, head: -0.75, flap: 0.5, outer: 0.25 });
      glow.spikes = isWarning ? b.announce : 1 - share;
    } else if (attack === 'dive') {
      if (isWarning) {
        flying(dt, 1.3);
        Object.assign(want, { neck: 0.55, head: -0.6 });
      } else {
        const way = b.data.dive.to.clone().sub(b.data.dive.from).normalize();
        Object.assign(want, { fold: 0.72, flap: 0.5, outer: 0.2, neck: -0.1, head: 0, jaw: 0.6, pitch: -Math.asin(clamp(way.y, -1, 1)), tail: 0 });
        rate.fold = rate.pitch = 8;
      }
    } else if (attack === 'sweep') {
      if (isWarning) Object.assign(want, { tail: 0.85, tailYaw: 1.1, neck: -0.05, neckYaw: -0.5, sink: 0.5 });
      else {
        want.spin = smoothstep(share, 0, 1) * Math.PI * 2;
        Object.assign(want, { tail: 0.15, tailYaw: -1.2 + share * 1.4, neck: 0.1, sink: 0.6 });
        rate.spin = 60;
        rate.tailYaw = 10;
      }
    } else if (attack === 'rings') {
      Object.assign(want, { neck: 0.95, head: -0.35, jaw: isWarning ? 0.2 : 0.8, fold: 0.2, flap: 0.75, outer: 0.3, tail: 0.25 });
      glow.horns = isWarning ? b.announce : 1;
    } else if (attack === 'lunge') {
      if (isWarning) {
        Object.assign(want, { neck: -0.6, head: 0.45, sink: 0.7, jaw: 0.2, fold: 0.75 });
        want.paw = Math.sin(b.age * 13) * 0.5; // claws scrape the rock
        rate.paw = 30;
      } else {
        Object.assign(want, { neck: -0.45, head: 0.35, sink: 0.4, jaw: share < 0.6 ? 0.85 : 0, fold: 0.6 });
        rate.jaw = 24;
      }
    }
  }

  function falling(b) {
    const age = b.age;
    const side = b.data.fall?.side === 'L' ? 1 : -1;
    if (age < CHANGE.breaks) Object.assign(want, { neck: 0.8, head: -0.2, jaw: 0.9, roll: side * 0.3 });
    else if (age < CHANGE.crashes) {
      const k = (age - CHANGE.breaks) / (CHANGE.crashes - CHANGE.breaks);
      // twice round as he falls, and upright again just as he strikes
      Object.assign(want, { roll: side * smoothstep(k, 0, 1) * Math.PI * 4, pitch: Math.sin(k * Math.PI) * 0.6, neck: 0.5 + 0.4 * Math.sin(age * 7), neckYaw: 0.6 * Math.sin(age * 5),
        jaw: 0.8, fold: 0.35, flap: 0.8 * Math.sin(age * 11), outer: 0.6 * Math.sin(age * 11 - 1), tail: 0.5 * Math.sin(age * 6), tailYaw: 0.9 * Math.sin(age * 4.5), stand: k > 0.85 ? 1 : 0 });
      rate.roll = 60;
      rate.flap = rate.outer = 30;
      rate.stand = 20;
    } else {
      standing();
      const up = smoothstep(age, CHANGE.rises - 0.4, CHANGE.rises + 0.7);
      Object.assign(want, { roll: side * Math.PI * 4, sink: lerp(1.3, 0, up), neck: lerp(-0.75, 0.85, up), head: lerp(0.35, -0.3, up), fold: lerp(0.3, 0.45, up), flap: lerp(-0.25, 0.4, up),
        jaw: age > CHANGE.rises + 0.5 && age < CHANGE.long - 0.3 ? 0.9 : 0.15, neckYaw: lerp(0.5, 0, up), tail: 0 });
      rate.sink = age < CHANGE.crashes + 0.3 ? 25 : 3;
      rate.neck = rate.head = age < CHANGE.rises - 0.4 ? 12 : 3.5;
    }
  }

  function entering(dt, b) {
    const age = b.data.entrance;
    if (age < ENTRANCE.lands - 0.6) flying(dt, 0.6);
    else if (age < ENTRANCE.lands) flying(dt, 1.4);
    else if (age < ENTRANCE.roars) Object.assign(want, { sink: age < ENTRANCE.lands + 0.5 ? 0.9 : 0, fold: 0.25, flap: 0.3 }), standing(), Object.assign(want, { fold: 0.3 });
    else if (age < ENTRANCE.leaves) {
      standing();
      Object.assign(want, { neck: 0.95, head: -0.15, jaw: 0.95, fold: 0, flap: 0.55 + 0.04 * Math.sin(clock * 30), outer: 0.2, tail: 0.3 });
    } else flying(dt, 1.4);
  }

  function choose(dt, b) {
    for (const name of Object.keys(now)) {
      want[name] = 0;
      rate[name] = name === 'stand' || name === 'fold' ? 3.5 : 5;
    }
    glow.throat = glow.spikes = glow.horns = 0;
    glow.eyes = 1;
    const grounded = b.form === 2;
    if (b.state === 'changing') return falling(b);
    if (b.state === 'waiting') return b.data.entrance === undefined ? flying(dt) : entering(dt, b);
    if (grounded) standing();
    else flying(dt);
    if (b.state === 'announcing' || b.state === 'attacking') attacking(dt, b);
    else if (b.state === 'open') Object.assign(want, { neck: -0.45, head: 0.3, jaw: 0.35, flap: grounded ? 0 : -0.15, outer: -0.2 });
    else if (b.state === 'calm') Object.assign(want, { neck: 0.3, neckYaw: 0.7, head: -0.2, headYaw: 0.3 });
    else if (b.state === 'stunned') Object.assign(want, { neck: -0.15, head: 0.2, neckYaw: 0.25 * Math.sin(clock * 14), jaw: 0.4, roll: 0.12 * Math.sin(clock * 9) });
    else if (b.state === 'dead') Object.assign(want, { neck: 1, head: -0.7, jaw: 0.8, flap: 0.6, fold: 0 });
    if (b.data.shut > 0 || b.state === 'calm') glow.eyes = 0.04;
  }

  // ---- Putting it on the bones ----
  function pose(b) {
    const gone = { R: b.broken.has('wingR'), L: b.broken.has('wingL') };
    for (const s of ['R', 'L']) {
      const side = s === 'R' ? 1 : -1;
      const turns = wings[s];
      const open = 1 - now.fold;
      bones[`arm${s}`].quaternion.setFromAxisAngle(Z, side * (now.flap * (1 - 0.6 * now.fold) - (gone[s] ? 0.35 : 0))).multiply(still.identity().slerp(turns.arm, now.fold));
      bones[`fore${s}`].quaternion.setFromAxisAngle(Z, side * now.outer * open).multiply(still.identity().slerp(turns.fore, now.fold));
      turns.fingers.forEach((turn, k) => {
        flap.setFromAxisAngle(Z, side * (now.outer * 0.3 + Math.sin(beat - 1.9 - k * 0.35) * 0.09 * (1 - now.stand)) * open);
        bones[`finger${k}${s}`].quaternion.copy(flap).multiply(still.identity().slerp(turn, now.fold));
      });
    }
    legs.forEach((turns, i) => {
      const paw = i < 2 ? now.paw * (i % 2 ? -1 : 1) : 0;
      const dangle = (1 - now.stand) * Math.sin(beat - 1.6 - i) * 0.07;
      ['hip', 'knee', 'foot'].forEach((name, k) => {
        flap.setFromAxisAngle(X, k === 0 ? paw + dangle : k === 1 ? -paw * 0.7 : 0);
        bones[`${name}${i}`].quaternion.copy(flap).multiply(still.identity().slerp(turns[k], now.stand));
      });
    });
    // the neck makes an S: low bones carry the raising, high ones bring the head level again
    for (let i = 0; i < NECK_BONES; i++) {
      const share = (i < 3 ? 0.36 : -0.04);
      bones[`neck${i}`].rotation.set(-now.neck * share, now.neckYaw / NECK_BONES + 0.02 * Math.sin(clock * 1.1 - i * 0.5), 0);
    }
    bones.head.rotation.set(-now.head, now.headYaw, 0);
    bones.jaw.rotation.set(now.jaw * 0.62, 0, 0);
    for (let i = 0; i < TAIL_BONES; i++) {
      const k = (i + 1) / TAIL_BONES;
      const lag = Math.sin(clock * 2.1 - i * 0.65);
      bones[`tail${i}`].rotation.set(now.tail * (0.09 + k * 0.17) + Math.sin(beat - 2.2 - i * 0.55) * 0.05 * (1 - now.stand), now.tailYaw * (0.06 + k * 0.17) + lag * 0.07 * k, 0);
    }
    const breathe = 1 + Math.sin(clock * 1.7) * 0.012;
    bones.body.scale.setScalar(1);
    bones.neck0.scale.set(breathe, breathe, 1);
  }

  return {
    pose: now,
    update(dt, b, uniforms) {
      if (b.state !== 'frozen') clock += dt;
      // how fast he turns: he leans into it, and the tail follows
      const turned = lastFacing === null ? 0 : Math.atan2(Math.sin(b.facing - lastFacing), Math.cos(b.facing - lastFacing));
      lastFacing = b.facing;
      turning += (clamp(turned / Math.max(dt, 1e-3), -2, 2) - turning) * (1 - Math.exp(-dt * 3));
      if (b.state !== 'frozen') {
        choose(dt, b);
        const speed = b.velocity;
        const sideways = speed.x * Math.cos(b.facing) - speed.z * Math.sin(b.facing);
        if (b.state !== 'changing') {
          want.roll += clamp(sideways * 0.035 - turning * 0.3, -0.55, 0.55) * (1 - want.stand);
          want.pitch += clamp(-speed.y * 0.035, -0.45, 0.45) * (1 - want.stand);
          want.tailYaw -= turning * 0.6 + sideways * 0.03;
          want.neckYaw += turning * 0.2;
        }
        if (now.roll > 6) now.roll -= Math.PI * 4; // he has come out of his spin
        if (now.spin > 5 && want.spin === 0) now.spin -= Math.PI * 2;
        for (const name of Object.keys(now)) now[name] += (want[name] - now[name]) * (1 - Math.exp(-dt * rate[name]));
      }
      pose(b);
      const air = 1 - now.stand;
      root.position.copy(b.at);
      root.position.y += -chest * scale * air - now.sink;
      // he turns about his middle
      root.rotation.set(now.pitch, b.facing + Math.PI + now.spin, now.roll + (b.data.roll > 0 ? Math.sin(b.data.roll * 7) * 0.5 : 0));
      if (air > 0) {
        const middle = new THREE.Vector3(0, chest * scale, 0);
        root.position.add(middle).sub(middle.applyQuaternion(root.quaternion));
      }
      if (lastLife !== null && b.life < lastLife - 1) hurt = Math.min(1, hurt + 0.5);
      lastLife = b.life;
      hurt *= Math.exp(-dt * 4);
      black += ((b.data.roll > 0 ? 0.85 : 0) - black) * (1 - Math.exp(-dt * 4));
      uniforms.clock.value = clock;
      uniforms.throat.value = glow.throat;
      uniforms.spikes.value = glow.spikes;
      uniforms.horns.value = glow.horns;
      uniforms.eyes.value = glow.eyes;
      uniforms.hurt.value = hurt;
      uniforms.black.value = black;
      uniforms.frost.value += ((b.state === 'frozen' ? 1 : 0) - uniforms.frost.value) * (1 - Math.exp(-dt * 8));
      uniforms.fade.value = b.ending ? smoothstep(b.ending.share, 0.05, 0.6) : 0;
    },
  };
}
