// Walking, looking around, and the hand with the staff.
import * as THREE from 'three';
import { groundHeight, TOWERS, WALK_RADIUS } from './ground.js';

const EYE_HEIGHT = 1.75;
const WALK_SPEED = 6;
const RUN_SPEED = 11;
const LOOK_SPEED = 0.0022;
const HAND_SIZE = 2.1;
const HAND_DISTANCE = -1.25;
const REST_WRIST = new THREE.Vector3(0.5, -0.66, HAND_DISTANCE);
const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

const UP = new THREE.Vector3(0, 1, 0);
const between = new THREE.Vector3();

function stretch(mesh, from, to) {
  between.subVectors(to, from);
  mesh.position.copy(from).addScaledVector(between, 0.5);
  mesh.scale.y = Math.max(between.length(), 0.001);
  mesh.quaternion.setFromUnitVectors(UP, between.normalize());
}

// Joint positions for when there is no camera. curl 0 is open, 1 is a fist.
function makePose(curl) {
  const joints = [new THREE.Vector3(0, 0, 0)];
  const thumb = [[-0.03, 0.02, -0.01], [-0.055, 0.045, -0.02], [-0.075, 0.07, -0.025], [-0.09, 0.095, -0.03]];
  const thumbClosed = [[-0.03, 0.02, -0.01], [-0.045, 0.045, -0.03], [-0.03, 0.065, -0.05], [-0.005, 0.07, -0.055]];
  thumb.forEach((open, i) => {
    joints.push(new THREE.Vector3(...open).lerp(new THREE.Vector3(...thumbClosed[i]), curl));
  });
  const fingers = [[-0.03, 0.09, 0.95], [-0.008, 0.095, 1.05], [0.014, 0.09, 1], [0.034, 0.08, 0.8]];
  for (const [x, y, length] of fingers) {
    const joint = new THREE.Vector3(x, y, 0);
    joints.push(joint.clone());
    let angle = 0.1;
    for (const bone of [0.042, 0.026, 0.021]) {
      angle += curl * 1.35;
      joint.add(new THREE.Vector3(x * 0.12, Math.cos(angle) * bone * length, -Math.sin(angle) * bone * length));
      joints.push(joint.clone());
    }
  }
  return joints;
}
const GRIP = makePose(1);
const OPEN = makePose(0);

function createStaff() {
  const staff = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({ color: '#7b4b27' });
  const gold = new THREE.MeshLambertMaterial({ color: '#e0ad3b' });
  const glow = new THREE.MeshBasicMaterial({ color: '#ff8a2b' });
  staff.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1.5, 9), wood));
  for (const y of [0.55, 0.72]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10), gold);
    band.position.y = y;
    staff.add(band);
  }
  for (let i = 0; i < 4; i++) {
    const claw = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 10, Math.PI), gold);
    claw.position.y = 0.82;
    claw.rotation.set(0, (i / 4) * Math.PI * 2, -Math.PI / 2);
    staff.add(claw);
  }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 18, 12), glow);
  orb.position.y = 0.83;
  staff.add(orb);
  staff.rotation.set(-0.35, 0, 0.12);

  // A soft round shine, because the glow of the whole picture skips dark colours like orange.
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const pen = dot.getContext('2d');
  const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, '#fffc');
  fade.addColorStop(0.4, '#fff4');
  fade.addColorStop(1, '#fff0');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 64, 64);
  const shine = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(dot), blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  shine.scale.setScalar(0.42);
  orb.add(shine);
  return { staff, orb, setColor(color) { glow.color.set(color).multiplyScalar(1.3); shine.material.color.set(color); } };
}

function createHand(camera) {
  const skin = new THREE.MeshLambertMaterial({ color: '#d99a6c' });
  const joints = GRIP.map((j) => j.clone().multiplyScalar(HAND_SIZE));
  const balls = joints.map((_, i) => new THREE.Mesh(new THREE.SphereGeometry(i === 0 ? 0.05 : 0.024, 10, 8), skin));
  const bones = BONES.map(([a, b]) => {
    const isPalm = a === 0 || (a % 4 === 1 && b % 4 === 1);
    const size = isPalm ? 0.036 : 0.022;
    return new THREE.Mesh(new THREE.CylinderGeometry(size, size, 1, 8), skin);
  });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin);
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.17, 1, 14),
    new THREE.MeshLambertMaterial({ color: '#4b2a86' }),
  );
  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.108, 0.108, 0.045, 14),
    new THREE.MeshLambertMaterial({ color: '#e0ad3b' }),
  );
  const { staff, orb, setColor } = createStaff();
  const group = new THREE.Group();
  group.add(...balls, ...bones, palm, staff);
  group.position.copy(REST_WRIST);
  camera.add(group, sleeve, cuff);

  const target = new THREE.Vector3();
  const palmCenter = new THREE.Vector3();
  const pinch = new THREE.Vector3();
  const elbow = new THREE.Vector3();
  const wrist = new THREE.Vector3();
  let kick = 0;

  return {
    orb,
    setColor,
    castMotion() { kick = 1; },

    update(dt, seen, isWalking, time) {
      kick = Math.max(0, kick - dt * 3);
      const follow = 1 - Math.exp(-dt * 18);

      // The webcam faces the player, so x and y are turned around.
      if (seen.wrist) target.set((0.5 - seen.wrist.x) * 2.1, (0.5 - seen.wrist.y) * 1.5 - 0.1, HAND_DISTANCE);
      else target.copy(REST_WRIST);
      if (seen.gesture === 'Pinch') {
        // The fingertips of the drawn hand go where the slash line is.
        const halfHeight = Math.tan((camera.fov * Math.PI) / 360) * -HAND_DISTANCE;
        target.set(seen.fingertips.x * halfHeight * camera.aspect, seen.fingertips.y * halfHeight, HAND_DISTANCE);
        target.sub(pinch.addVectors(joints[4], joints[8]).multiplyScalar(0.5)).setZ(HAND_DISTANCE);
      }
      if (isWalking) target.y += Math.sin(time * 9) * 0.015;
      target.z -= kick * 0.25;
      group.position.lerp(target, follow);

      joints.forEach((joint, i) => {
        if (seen.joints) {
          const root = seen.joints[0];
          const j = seen.joints[i];
          target.set(root.x - j.x, root.y - j.y, j.z - root.z);
        } else target.lerpVectors(GRIP[i], OPEN[i], kick);
        joint.lerp(target.multiplyScalar(HAND_SIZE), follow);
        balls[i].position.copy(joint);
      });
      BONES.forEach(([a, b], i) => stretch(bones[i], joints[a], joints[b]));

      palmCenter.copy(joints[0]).add(joints[5]).add(joints[17]).divideScalar(3);
      stretch(palm, joints[0], joints[9]);
      palm.scale.set(0.085, palm.scale.y * 0.52, 0.045);
      staff.position.copy(palmCenter);
      staff.position.y += 0.2;
      staff.position.z -= 0.075;

      wrist.copy(group.position);
      elbow.set(wrist.x + 0.18, wrist.y - 0.75, wrist.z + 0.55);
      stretch(sleeve, elbow, wrist);
      cuff.position.copy(wrist);
      cuff.quaternion.copy(sleeve.quaternion);
    },
  };
}

export function createPlayer(camera, structures) {
  const keys = new Set();
  const hand = createHand(camera);
  const move = new THREE.Vector3();
  camera.rotation.order = 'YXZ';
  camera.position.set(0, groundHeight(0, 8) + EYE_HEIGHT, 8);
  // Start by looking at the first tower, so the first fireball hits something.
  let yaw = Math.atan2(camera.position.x - TOWERS[0].x, camera.position.z - TOWERS[0].z);
  let pitch = 0;

  addEventListener('keydown', (event) => keys.add(event.code));
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());

  function isBlocked(x, z) {
    if (Math.hypot(x, z) > WALK_RADIUS) return true;
    const feet = groundHeight(x, z);
    return structures.some((s) => Math.hypot(s.center.x - x, s.center.z - z) < 7 && s.pieces.some((p) => {
      if (p.state !== 'solid' || p.leaf) return false;
      const y = p.position.y - feet;
      return y > 0.2 && y < 2 && Math.hypot(p.position.x - x, p.position.z - z) < 0.75;
    }));
  }

  return {
    hand,

    look(dx, dy) {
      yaw -= dx * LOOK_SPEED;
      pitch = THREE.MathUtils.clamp(pitch - dy * LOOK_SPEED, -1.4, 1.4);
    },

    update(dt, seenHand, time) {
      const { position } = camera;
      move.set(keys.has('KeyD') - keys.has('KeyA'), 0, keys.has('KeyS') - keys.has('KeyW'));
      const isWalking = move.lengthSq() > 0;
      if (isWalking) {
        const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED;
        move.normalize().applyAxisAngle(UP, yaw).multiplyScalar(speed * dt);
        // A rebuilt wall can close around the player; then let them walk out.
        const stuck = isBlocked(position.x, position.z);
        if (stuck || !isBlocked(position.x + move.x, position.z)) position.x += move.x;
        if (stuck || !isBlocked(position.x, position.z + move.z)) position.z += move.z;
      }
      const eyes = groundHeight(position.x, position.z) + EYE_HEIGHT;
      position.y += (eyes - position.y) * (1 - Math.exp(-dt * 14));
      camera.rotation.set(pitch, yaw, 0);
      hand.update(dt, seenHand, isWalking, time);
    },
  };
}
