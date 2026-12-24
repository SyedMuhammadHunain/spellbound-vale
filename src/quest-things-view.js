// Draws the things of the quests: Pim's hat, and the five lanterns with their light on the water.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { PIMS_HAT } from './people-looks.js';
import { hatGeometry } from './people-shapes.js';

const HAT_SIZE = 1.7; // larger than on his head, or nobody would find it up there
const SHOWN = 260; // metres

// A lantern of paper and thin wood: the colour of each corner says what it is; paper glows, see below.
function lanternGeometry() {
  const parts = [];
  const add = (geometry, color, y, glows = 0) => parts.push({ geometry: geometry.toNonIndexed().translate(0, y, 0), color: new THREE.Color(color), glows });
  add(new THREE.CylinderGeometry(0.3, 0.34, 0.07, 6), '#7a4a26', 0.03);
  add(new THREE.CylinderGeometry(0.25, 0.21, 0.46, 6), '#ffdf9a', 0.3, 1);
  add(new THREE.CylinderGeometry(0.1, 0.33, 0.16, 6), '#a3322a', 0.6);
  add(new THREE.CylinderGeometry(0.03, 0.05, 0.1, 5), '#e0a52c', 0.72);
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) * Math.PI) / 3;
    parts.push({ geometry: new THREE.BoxGeometry(0.03, 0.47, 0.03).toNonIndexed().translate(Math.sin(angle) * 0.245, 0.3, Math.cos(angle) * 0.245), color: new THREE.Color('#7a4a26'), glows: 0 });
  }
  const all = new THREE.BufferGeometry();
  const join = (name) => new THREE.Float32BufferAttribute(parts.flatMap(({ geometry }) => [...geometry.attributes[name].array]), 3);
  all.setAttribute('position', join('position'));
  all.setAttribute('normal', join('normal'));
  all.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap(({ geometry, color }) => Array(geometry.attributes.position.count).fill(color.toArray()).flat()), 3));
  all.setAttribute('glows', new THREE.Float32BufferAttribute(parts.flatMap(({ geometry, glows }) => Array(geometry.attributes.position.count).fill(glows)), 1));
  return all;
}

const glowPicture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  const round = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, alpha] of [[0, 1], [0.18, 0.55], [0.5, 0.14], [1, 0]]) round.addColorStop(at, `rgba(255,255,255,${alpha})`);
  pen.fillStyle = round;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
};

// things: see quest-things.js
export function createQuestThingsView(scene, things, effects) {
  const hat = new THREE.Mesh(hatGeometry(PIMS_HAT), createPaint({ vertexColors: true, side: THREE.DoubleSide }));
  hat.scale.setScalar(HAT_SIZE);
  hat.castShadow = true;
  hat.rotation.order = 'YXZ';
  scene.add(hat);

  const geometry = lanternGeometry();
  const picture = glowPicture();
  const lights = things.lanterns.map(() => {
    const light = { value: 0 };
    const material = createPaint({ vertexColors: true });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.light = light;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float glows; varying float vGlows;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlows = glows;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float light; varying float vGlows;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, 0.62, 0.22) * vGlows * light * 1.5;');
    };
    const mesh = new THREE.Mesh(geometry, material);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: picture, color: '#ffb24a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
    glow.position.y = 0.34;
    mesh.add(glow);
    scene.add(mesh);
    return { mesh, glow, light };
  });
  const place = new THREE.Vector3();
  let time = 0;
  let untilSpark = 0;

  return {
    hat,
    // height(x, z): of the water, with its waves
    update(dt, eyes, night, height) {
      time += dt;
      const { state, place: at, turn, tilt } = things.hat;
      hat.visible = state !== 'taken' && at.distanceTo(eyes) < SHOWN;
      hat.position.copy(at);
      hat.rotation.set(tilt, turn, state === 'up' ? Math.sin(time * 1.3) * 0.07 : 0); // it laughs at him
      const isSparkling = (untilSpark -= dt) < 0;
      if (isSparkling) untilSpark = 0.09;
      things.lanterns.forEach((lantern, i) => {
        const { mesh, glow, light } = lights[i];
        mesh.visible = lantern.isShown && lantern.place.distanceTo(eyes) < SHOWN * 1.5;
        if (!mesh.visible) return;
        mesh.position.copy(lantern.place);
        const swims = lantern.state === 'lost';
        if (swims) mesh.position.y = height(lantern.place.x, lantern.place.z) - 0.02;
        mesh.rotation.set(swims ? Math.sin(time * 1.1 + i) * 0.07 : 0, time * 0.2 + i, swims ? Math.cos(time * 0.9 + i * 2) * 0.07 : 0);
        const flicker = 0.93 + 0.07 * Math.sin(time * 9 + i * 3);
        light.value = lantern.light * flicker;
        glow.material.opacity = Math.min(1, lantern.light * 1.2 + (swims ? 0.12 : 0)) * flicker * (0.25 + 0.75 * night);
        glow.scale.setScalar((swims ? 2.2 : 3.4) + lantern.light);
        if (lantern.state === 'flying' && isSparkling) effects.burst(place.copy(lantern.place).setY(lantern.place.y + 0.2), '#ffc861', 2, 0.5, 0.12, 0.9, 0.7);
      });
    },
  };
}
