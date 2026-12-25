// What the region of the Demon Rani does in each picture besides the quest: her two secrets, which the land cannot
// see to while she is away (the quests stand still then), and the world after the victory (star-hat.js).
import * as THREE from 'three';
import { SECRETS } from './demon-rani-words.js';

const TAKES = 2.2; // metres
const SHOWN = 60;

const paint = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false });

// A page that floats in a soft light
function createPage(light) {
  const group = new THREE.Group();
  const page = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.75), paint('#f6e9c8', 1));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), paint(light, 0.25));
  group.add(page, halo);
  return group;
}

export function createAfter(kit, { gift = () => import('./star-hat.js') } = {}) {
  const pages = Object.entries(SECRETS).map(([id, secret]) => {
    const view = createPage(secret.light);
    view.position.set(secret.x, secret.y, secret.z);
    view.visible = false;
    kit.add(view);
    return { id, ...secret, view };
  });
  let time = 0;
  let after = null; // the world when she is gone: what the gift gave
  let isLoading = false;

  return {
    pages,
    update(dt, now) {
      time += dt;
      const { quests } = kit;
      const isFound = (id) => quests.story.secrets.includes(id);
      for (const page of pages) {
        page.view.visible = Boolean(kit.realm?.isAway) && !isFound(page.id) && Math.hypot(page.x - now.feet.x, page.z - now.feet.z) < SHOWN;
        if (!page.view.visible) continue;
        page.view.rotation.y = time * 0.8;
        const { x, y, z } = now.feet;
        if (Math.hypot(page.x - x, page.z - z) > TAKES || page.y < y - 0.9 || page.y > y + 3) continue;
        quests.find(page.id);
        kit.say?.(`${page.name}. ${page.text}`, 8);
      }
      if (!after && !isLoading && !kit.realm?.isAway && quests.boss('demon-rani').beaten) {
        isLoading = true;
        gift().then(({ default: begin }) => { after = begin(kit); }, (error) => console.warn('The sky after her could not be loaded:', error));
      }
      if (!kit.realm?.isAway) after?.update?.(dt, now);
    },
  };
}
