// Draws the lost pages: each hangs in the air, turns slowly and glitters, until she has it.
import * as THREE from 'three';
import { createPaint } from './paint.js';
import { SECRETS } from './secrets.js';

const SHOWN = 120; // metres
const GLITTERS = 60;

// A sheet of parchment, a little rolled, with some lines of ink on both sides
function pagePicture() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [96, 128];
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#f6e3b0';
  pen.fillRect(0, 0, 96, 128);
  pen.strokeStyle = '#8f2a22';
  pen.lineWidth = 3;
  pen.strokeRect(7, 7, 82, 114);
  pen.strokeStyle = '#5a3a20';
  for (let i = 0; i < 5; i++) {
    pen.beginPath();
    pen.moveTo(18, 78 + i * 8);
    pen.lineTo(i === 4 ? 52 : 78, 78 + i * 8);
    pen.stroke();
  }
  pen.beginPath();
  for (let i = 0; i <= 10; i++) pen.lineTo(48 + Math.sin(i * Math.PI / 5) * (i % 2 ? 9 : 24), 41 - Math.cos(i * Math.PI / 5) * (i % 2 ? 9 : 24)); // a star
  pen.fillStyle = '#d99a2b';
  pen.fill();
  pen.stroke();
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

export function createSecretsView(scene, secrets, effects) {
  const geometry = new THREE.PlaneGeometry(0.42, 0.56, 8, 1);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getX(i) ** 2 * 1.5);
  geometry.computeVertexNormals();
  const map = pagePicture();
  const material = createPaint({ map, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.45 }); // it can be found in the dark
  const pages = Object.entries(SECRETS).map(([id, { x, y, z }]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return { id, mesh, y };
  });
  const place = new THREE.Vector3();
  let time = 0;
  let wait = 0;

  return {
    update(dt, eyes) {
      time += dt;
      const isGlittering = (wait -= dt) < 0;
      if (isGlittering) wait = 0.14;
      pages.forEach(({ id, mesh, y }, i) => {
        const far = mesh.position.distanceTo(eyes);
        mesh.visible = far < SHOWN && !secrets.isFound(id) && !secrets.isHidden(id);
        if (!mesh.visible) return;
        mesh.position.y = y + Math.sin(time * 1.4 + i) * 0.07;
        mesh.rotation.set(0.12, time * 0.8 + i, 0.08);
        if (!isGlittering || far > GLITTERS) return;
        place.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.1).add(mesh.position);
        effects.burst(place, '#ffdf7a', 1, 0.15, 0.09, 0.9, -0.3);
      });
    },
    // She has it: sparks fly
    take(id) { effects.burst(pages.find((page) => page.id === id).mesh.position, '#ffd257', 46, 3, 0.14, 1.1, 1.5); },
  };
}
