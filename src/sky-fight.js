// What a fight in the air adds: with no key pressed the broom circles him by itself, the right mouse button darts,
// the aim helps a little and leads him, and the view turns softly to him while she does not move the mouse.
import * as THREE from 'three';

export const ROUND = { far: 25, above: 1.5 }; // metres from him while she circles
export const AIM = { degrees: 6, pace: 45 }; // how near the mark, and the metres a second of what she casts
const TURN_PACE = 1.6; // how fast the view comes round
const MOUSE_RESTS = 1.2; // seconds without the mouse before it does

const away = new THREE.Vector3();

// Where the broom wants to go: round him, at its distance and a little above him, and never lower than `least`
// (a height to keep over the floor). far: the width of the circle. At most 1 long.
export function circleWish(feet, him, out, least = -Infinity, far = ROUND.far) {
  away.subVectors(feet, him).setY(0);
  const away_ = away.length() || 1;
  away.divideScalar(away_);
  const nearer = THREE.MathUtils.clamp((away_ - far) / 8, -1, 1);
  out.set(-away.z, 0, away.x).multiplyScalar(0.6).addScaledVector(away, -nearer);
  out.y = THREE.MathUtils.clamp((Math.max(him.y + ROUND.above, least) - feet.y) / 6, -0.7, 0.7);
  return out.clampLength(0, 1);
}

// The part of a target that lies nearest to the line of sight, within a few degrees, or null.
// targets: [{ structure, pieces, velocity }]
export function aimAssist(origin, direction, targets) {
  let best = null;
  let least = (AIM.degrees * Math.PI) / 180;
  for (const target of targets) {
    for (const piece of target.pieces) {
      if (piece.state !== 'solid') continue;
      away.subVectors(piece.position, origin);
      const far = away.length();
      // a large part is as good as hit when the mark is at its edge
      const off = Math.max(0, away.angleTo(direction) - Math.atan2(piece.radius, far) * 0.5);
      if (off >= least) continue;
      least = off;
      const point = piece.position.clone().addScaledVector(target.velocity, far / AIM.pace);
      best = { point, piece, structure: target.structure };
    }
  }
  return best;
}

// How much the view turns towards him in this picture: [yaw, pitch]. view: { yaw, pitch }, see player.js
export function softTurn(view, eyes, him, dt) {
  const [dx, dy, dz] = [him.x - eyes.x, him.y - eyes.y, him.z - eyes.z];
  const yaw = Math.atan2(-dx, -dz);
  const pitch = THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.9, 0.9);
  const share = 1 - Math.exp(-dt * TURN_PACE);
  return [Math.atan2(Math.sin(yaw - view.yaw), Math.cos(yaw - view.yaw)) * share, (pitch - view.pitch) * share];
}

const LOOK = 0.0022; // radians a mouse step, see player.js

// Puts it all on her for one fight. him(): { at, velocity, pieces, structure, isFalling, least, round } or null. Returns { update(dt), end() }.
export function createSkyFight({ player, spells, combat, camera, him, isCalm = () => false, target = globalThis }) {
  let rests = MOUSE_RESTS;
  const wish = new THREE.Vector3();
  const moved = () => { rests = 0; };
  const dart = (event) => {
    if (event.button === 2) combat.leap();
  };
  const noMenu = (event) => event.preventDefault();
  target.addEventListener?.('mousemove', moved);
  target.addEventListener?.('mousedown', dart);
  target.addEventListener?.('contextmenu', noMenu);
  player.autoFly = (feet) => {
    const now = him();
    return now && player.flightMode === 'broom' ? circleWish(feet, now.at, wish, now.least, now.round) : null;
  };
  // without the spells (the kit does not hand them over) there is no help with the aim
  if (spells) spells.assist = (origin, direction) => {
    const now = him();
    return now ? aimAssist(origin, direction, [now]) : null;
  };
  return {
    update(dt) {
      rests += dt;
      const now = him();
      if (!now || isCalm() || (rests < MOUSE_RESTS && !now.isFalling) || !player.isUp) return;
      const [yaw, pitch] = softTurn(player, camera.position, now.at, now.isFalling ? dt * 2.5 : dt);
      player.look(-yaw / LOOK, -pitch / LOOK);
    },
    end() {
      player.autoFly = null;
      if (spells) spells.assist = null;
      target.removeEventListener?.('mousemove', moved);
      target.removeEventListener?.('mousedown', dart);
      target.removeEventListener?.('contextmenu', noMenu);
    },
  };
}
