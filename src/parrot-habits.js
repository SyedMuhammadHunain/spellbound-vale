// What a parrot does while it sits: it looks around, cleans its feathers, calls, hops to another place,
// and on the ground it walks and pecks. After each of these it sits still for a while.
import * as THREE from 'three';
import { groundHeight, pondAt } from './ground.js';

const REST = [1.2, 5]; // seconds between two habits
const LASTS = { look: 1.4, preen: 1.8, call: 1.6, peck: 1.8 };
const CLIPS = { preen: 'Peck', call: 'Call', peck: 'Peck' };
const IN_TREES = ['look', 'look', 'look', 'preen', 'preen', 'call', 'hop'];
const ON_GROUND = ['look', 'peck', 'peck', 'walk', 'walk', 'hop'];
const HOP_FAR = 1.9; // metres
const HOP_TIME = 0.4;
const HOP_HIGH = 0.35;
const WALK_SPEED = 0.45; // metres per second

const between = ([least, most]) => least + Math.random() * (most - least);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function setClip(bird, clip) {
  if (bird.clip === clip) return;
  bird.clip = clip;
  bird.clipTime = 0;
}

export function rest(bird) {
  bird.habit = { name: 'rest', left: between(REST) };
}

// A place on the ground is a perch without a tree.
export function groundPerch(x, z) {
  return { site: null, position: new THREE.Vector3(x, groundHeight(x, z), z) };
}

function moveTo(bird, name, perch) {
  const from = bird.position.clone();
  const way = perch.position.clone().sub(from);
  const seconds = name === 'hop' ? HOP_TIME : way.length() / WALK_SPEED;
  bird.perch = perch;
  bird.habit = { name, left: seconds, seconds, from };
  bird.wishYaw = Math.atan2(way.x, way.z);
}

// free(bird, reach) returns places nearby where nobody sits.
function begin(bird, free) {
  const isOnGround = !bird.perch.site;
  const name = bird.isEating ? pick(['peck', 'peck', 'look']) : pick(isOnGround ? ON_GROUND : IN_TREES);
  if (name === 'hop' || name === 'walk') {
    const angle = Math.random() * 6.28;
    const { x, z } = bird.position;
    const far = 0.6 + Math.random() * 0.7;
    const perch = isOnGround ? groundPerch(x + Math.cos(angle) * far, z + Math.sin(angle) * far) : pick(free(bird, HOP_FAR));
    if (perch && !(isOnGround && pondAt(perch.position.x, perch.position.z))) moveTo(bird, name, perch);
    else rest(bird);
    return;
  }
  bird.habit = { name, left: LASTS[name] * (name === 'peck' ? 1 + Math.floor(Math.random() * 3) : 1) };
  if (name === 'look') bird.wishYaw = bird.yaw + (Math.random() - 0.5) * 2.6;
}

// place: where its perch is now. isHuddled: at night and in bad weather it only sits.
export function followHabit(bird, dt, place, { isHuddled, free }) {
  bird.habit ??= { name: 'rest', left: between(REST) };
  bird.habit.left -= dt;
  if (bird.habit.left <= 0) {
    if (bird.habit.name === 'rest' && !isHuddled) begin(bird, free);
    else rest(bird);
  }
  const { name, left, seconds, from } = bird.habit;
  bird.position.copy(place);
  if (from) {
    const share = 1 - Math.max(0, left) / seconds;
    bird.position.lerpVectors(from, place, share);
    if (name === 'hop') bird.position.y += Math.sin(share * Math.PI) * HOP_HIGH;
  }
  setClip(bird, name === 'hop' ? 'Fly' : name === 'walk' ? 'Walk' : CLIPS[name] ?? 'Idle');
  bird.yaw += turnBy(bird.yaw, bird.wishYaw) * (1 - Math.exp(-dt * 5));
}
