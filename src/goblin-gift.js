// The gift of the Goblin Market, which she keeps everywhere (see rewards.js): her hat and her broom in the colours
// chosen there, and a small goblin drum on the broom, which she may leave off. The choice is kept with the story,
// as quests.wear keeps the light of her wand.
import * as THREE from 'three';
import { createPaint } from './paint.js';

export const DYES = [['plum', null], ['rose', '#c2417c'], ['sea', '#1f8f8a'], ['moss', '#4f8a2f'], ['ember', '#c4572a'], ['night', '#2b3a86']];
const BROOM_DYES = { rose: '#ff7ab8', sea: '#38d6c4', moss: '#9ad64a', ember: '#ff8a3c', night: '#5a6ce0' };

export const colorOf = (name) => DYES.find(([own]) => own === name)?.[1] ?? null;
export const nextDye = (name) => DYES[(Math.max(0, DYES.findIndex(([own]) => own === name)) + 1) % DYES.length][0];

// The cloth of her hat is a painted picture: what is purple in it takes the new colour, the gold stays.
export function dye(pixels, before, color) {
  const paint = color && new THREE.Color(color).convertLinearToSRGB();
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [before[i], before[i + 1], before[i + 2]];
    if (!paint || b <= r) pixels.set([r, g, b], i);
    else pixels.set([paint.r, paint.g, paint.b].map((c) => Math.min(255, c * b * 1.1)), i);
  }
}

function createDrum() {
  const drum = new THREE.Group();
  const add = (geometry, color, y = 0) => {
    const mesh = new THREE.Mesh(geometry, createPaint({ color }));
    mesh.position.y = y;
    drum.add(mesh);
  };
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.11, 14), '#c0442f');
  for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.097, 0.097, 0.018, 14), '#d9a441', side * 0.055);
    add(new THREE.CircleGeometry(0.085, 14).rotateX((-side * Math.PI) / 2), '#f3e6c4', side * 0.066);
  }
  drum.position.set(0, -0.13, 0.42);
  return drum;
}

export default function gift(kit) {
  const worn = new Map(); // broom → its drum
  let hat = null;
  let shown = {};
  let time = 0;

  function find() {
    const girl = kit.girl();
    hat ??= girl?.clothes?.getObjectByName('hat') ?? null;
    for (const broom of [girl?.broom, kit.scene.children.find((child) => child.name === 'broom')]) {
      if (!broom || worn.has(broom)) continue;
      const drum = createDrum();
      broom.add(drum);
      worn.set(broom, drum);
      shown = {}; // to colour this one too
    }
  }

  function colourHat(name) {
    const map = hat.material.map;
    map.userData.before ??= map.image.data.slice();
    dye(map.image.data, map.userData.before, colorOf(name));
    map.needsUpdate = true;
  }

  function colourBroom(broom, name) {
    for (const [part, share] of [['broom-handle', 1], ['broom-twigs', 0.55]]) {
      const material = broom.getObjectByName(part)?.material;
      if (!material) continue;
      material.userData.before ??= material.color.clone();
      material.color.copy(material.userData.before);
      if (BROOM_DYES[name]) material.color.lerp(new THREE.Color(BROOM_DYES[name]), share);
    }
  }

  return {
    update(dt) {
      time += dt;
      if (worn.size < 2 || !hat) find();
      const { hat: hatName, broom: broomName, drum } = kit.quests.story.colors;
      if (hat && shown.hat !== hatName) {
        colourHat(hatName);
        shown.hat = hatName;
      }
      if (shown.broom !== broomName) {
        for (const broom of worn.keys()) colourBroom(broom, broomName);
        shown.broom = broomName;
      }
      for (const own of worn.values()) {
        own.visible = drum !== 'off';
        own.rotation.z = Math.sin(time * 7) * 0.14; // it swings
      }
    },
  };
}
