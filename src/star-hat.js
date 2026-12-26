// The world when the Demon Rani is gone, won as a gift (see rewards.js): small stars go round the witch's hat and
// wand, the sky behind the mountains is empty, the people say new things, and on the first evening lanterns rise over
// her garden while great stars pass.
import * as THREE from 'three';
import { AFTER_CHATS } from './demon-rani-words.js';
import { createLanternView, createSkyLanterns } from './sky-lanterns.js';
import { CHATS } from './story.js';

const HAT = { up: 0.3, round: 0.3 }; // metres above the bone of her head
const FEAST = { x: 0, z: -2, r: 30 }; // the garden
const STREAKS = 7;
const CALM = { x: 0, y: 0, z: 0, w: 0 };

function starShape(size) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = size * (i % 2 ? 0.45 : 1);
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  return new THREE.ShapeGeometry(shape);
}

export default function gift(kit) {
  for (const [person, pages] of Object.entries(AFTER_CHATS)) {
    if (CHATS[person]) Object.assign(CHATS[person], { any: pages, thanks: pages, night: pages });
  }
  const paint = new THREE.MeshBasicMaterial({ color: '#ffe58a', side: THREE.DoubleSide, fog: false });
  const star = starShape(0.045);
  const small = starShape(0.022);
  const hat = Array.from({ length: 5 }, (_, i) => new THREE.Mesh(i ? small : star, paint));
  const wand = Array.from({ length: 3 }, () => new THREE.Mesh(small, paint));
  const lanterns = createSkyLanterns();
  lanterns.feast = FEAST;
  createLanternView(kit.scene, lanterns);
  // Great slow stars with long tails across the evening sky
  const tail = new THREE.ConeGeometry(2.5, 90, 6, 1, true).rotateZ(-Math.PI / 2).translate(-45, 0, 0);
  const streakPaint = new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const streaks = Array.from({ length: STREAKS }, () => new THREE.Mesh(tail, streakPaint));
  kit.scene.add(...hat, ...wand, ...streaks);
  const head = new THREE.Vector3();
  let bone = null;
  let time = 0;
  let isFeastOver = false;
  let hasBegun = false;

  return {
    hat,
    streaks,
    update(dt, { feet }) {
      time += dt;
      if (kit.world.farShape) kit.world.farShape.root.visible = false;

      const girl = kit.girl();
      bone ??= girl?.root.getObjectByName('Head') ?? null;
      for (const mesh of [...hat, ...wand]) mesh.visible = Boolean(bone) && !kit.isCalm?.();
      if (bone) {
        bone.getWorldPosition(head).y += HAT.up;
        hat.forEach((mesh, i) => {
          const angle = time * 0.7 + (i / (hat.length - 1)) * Math.PI * 2;
          if (i === 0) mesh.position.set(head.x, head.y + 0.22, head.z); // the great one, on the point of her hat
          else mesh.position.set(head.x + Math.cos(angle) * HAT.round, head.y + 0.03 * Math.sin(time * 2 + i), head.z + Math.sin(angle) * HAT.round);
          mesh.rotation.y = time * 1.2 + i;
        });
        const tip = kit.wand();
        wand.forEach((mesh, i) => {
          const angle = time * 2.6 + (i / wand.length) * Math.PI * 2;
          mesh.position.set(tip.x + Math.cos(angle) * 0.09, tip.y + Math.sin(angle * 1.3) * 0.05, tip.z + Math.sin(angle) * 0.09);
          mesh.rotation.y = -time * 2;
        });
      }

      // The feast: the first evening, and only that one
      const isEvening = !isFeastOver && !kit.realm?.isAway && ['evening', 'night'].includes(kit.day.time);
      if (isEvening) hasBegun = true;
      else if (hasBegun) isFeastOver = true;
      lanterns.feast = isEvening ? FEAST : null;
      lanterns.update(dt, { feet, share: isEvening ? 1 : 0, storm: CALM });
      streaks.forEach((mesh, i) => {
        mesh.visible = isEvening;
        const share = (time / 9 + i / STREAKS) % 1;
        mesh.position.set(feet.x - 500 + share * 1000, 280 - share * 120 + i * 14, feet.z - 420 + i * 25);
        mesh.rotation.z = -0.12;
      });
    },
  };
}
