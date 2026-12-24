// What the sky sends down to her: the light of meteors, and the clouds at the edge of the world.
import * as THREE from 'three';
import { WALK_RADIUS } from './ground.js';
import { smooth } from './noise.js';

const METEOR = { color: '#ffcf8a', power: 58, away: 13, high: 11 }; // metres from her, where their light falls on the land
const EDGE = 70; // metres before the end of the world, where the wind begins
const CLOUDS = 13; // each second, at the very edge

// world and effects: see world.js and effects.js. look: the colours of this moment, see day.js
export function createLivingSky(scene, world, effects, look) {
  const { skyEvents: events } = world;
  const place = new THREE.Vector3();
  const speed = new THREE.Vector3();
  const random = (size) => (Math.random() - 0.5) * 2 * size;

  // All magic shares one lamp, and magic goes first.
  function lightLand({ x, y, z }) {
    const power = METEOR.power * events.light;
    if (power < 1 || effects.lamp.intensity > power + 1) return;
    const { lightAt } = events;
    const flat = Math.hypot(lightAt.x, lightAt.z) || 1;
    effects.light(place.set(x + (lightAt.x / flat) * METEOR.away, y, z + (lightAt.z / flat) * METEOR.away), METEOR.color, power, METEOR.high);
  }

  // Torn clouds blow against her where the land ends.
  function blowAtEdge(dt, { x, y, z }) {
    const far = Math.hypot(x, z);
    const share = smooth((far - WALK_RADIUS + EDGE) / EDGE);
    if (Math.random() > share * CLOUDS * dt) return;
    const [outX, outZ] = [x / far, z / far];
    const [ahead, aside] = [9 + Math.random() * 12, random(11)];
    place.set(x + outX * ahead - outZ * aside, y + 0.5 + Math.random() * 6, z + outZ * ahead + outX * aside);
    speed.set(-outX * 9, 0.4, -outZ * 9);
    effects.strokes.add('chimney', place, speed, 0.9 + Math.random() * 1.1, 1.5 + Math.random());
  }

  return {
    events,
    answer: (yaw) => events.answer({ x: -Math.sin(yaw), z: -Math.cos(yaw) }), // she casts a spell this way
    // feet and velocity: hers
    update(dt, { feet }) {
      if (dt === 0) return;
      lightLand(feet);
      blowAtEdge(dt, feet);
    },
  };
}
