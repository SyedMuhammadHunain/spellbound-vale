// Aurelle's gift, see rewards.js: Q pressed again while she leaps leaps a second time, with small wings of light, and
// then rests. The wings also show while she flies. Won once, it works in every fight.
import * as THREE from 'three';

export const AGAIN = { within: 0.8, rest: 1.5 }; // seconds after a leap; and after the second one
export const SHOWS = 0.9; // seconds that the wings are seen

// press(time) at every Q: true when this one is the second leap
export function createSecondLeap() {
  let first = -Infinity;
  let rests = -Infinity;
  return (time) => {
    if (time < rests) return false;
    if (time - first > AGAIN.within || time - first < 0.08) {
      first = time;
      return false;
    }
    first = -Infinity;
    rests = time + AGAIN.rest;
    return true;
  };
}

function createWings() {
  const wings = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: '#ffe39a', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, fog: false });
  for (const way of [-1, 1]) {
    const wing = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const feather = new THREE.Mesh(new THREE.CircleGeometry(1, 8).scale(0.38 - i * 0.05, 0.07, 1).translate(0.38 - i * 0.05, 0, 0), material);
      feather.rotation.z = 0.55 - i * 0.3;
      wing.add(feather);
    }
    wing.position.x = way * 0.12;
    wing.scale.x = way;
    wings.add(wing);
  }
  wings.visible = false;
  return wings;
}

export default function gift(kit) {
  const isSecond = createSecondLeap();
  const wings = createWings();
  kit.scene.add(wings);
  let time = 0;
  let shows = 0;
  globalThis.addEventListener?.('keydown', (event) => {
    if (event.code !== 'KeyQ' || event.repeat || !kit.fight.isOn || !isSecond(time)) return;
    kit.combat.leap(true);
    shows = SHOWS;
  });
  return {
    update(dt, { feet }) {
      time += dt;
      shows -= dt;
      wings.visible = shows > 0 || kit.player.flightMode !== 'walk';
      if (!wings.visible) return;
      wings.position.set(feet.x, feet.y + 1.25, feet.z);
      wings.rotation.y = kit.player.yaw;
      wings.translateZ(0.22); // behind her
      const beat = Math.sin(time * 9) * 0.35;
      wings.children[0].rotation.y = -beat;
      wings.children[1].rotation.y = beat;
    },
  };
}
