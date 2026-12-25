// The land of the Goblin King: Clatterburg in the west. Data only, see region-list.js of the kit; all heavy
// things are in goblin-content.js. The quest "Give it back" and the secrets are not here yet.
import * as THREE from 'three';

const X = -390;
const Z = -110;

// What is seen from far away: the great wheel of the gate, banners on long poles and smoke from bent pipes
function far({ createPaint }) {
  const group = new THREE.Group();
  const paint = (color) => createPaint({ color });
  const add = (geometry, color, x, y, z, turn = 0) => {
    const mesh = new THREE.Mesh(geometry, paint(color));
    mesh.position.set(X + x, y, Z + z);
    mesh.rotation.y = turn;
    group.add(mesh);
  };
  add(new THREE.TorusGeometry(2.3, 0.3, 5, 14), '#b9513f', 37.8, 4.7, 0, Math.PI / 2);
  const poles = [[36, 8], [21, 31], [-22, 31], [-37, -6], [-10, -36], [25, -28]];
  poles.forEach(([x, z], i) => {
    add(new THREE.CylinderGeometry(0.14, 0.2, 13, 5), '#6b4128', x, 2.5, z);
    add(new THREE.BoxGeometry(0.1, 2, 2.6), ['#d2543c', '#e8b13a', '#7a4f9c', '#2f8f8f'][i % 4], x, 7.8, z + 1.4);
  });
  const smoke = new THREE.IcosahedronGeometry(1, 1);
  for (const [x, z] of [[18, -22], [-13, 24], [30, 15]]) {
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(smoke, paint('#d9d4e0'));
      puff.position.set(X + x + i * 0.7, 3 + i * 1.5, Z + z);
      puff.scale.setScalar(0.5 + i * 0.28);
      group.add(puff);
    }
  }
  return group;
}

export default {
  id: 'goblin-king', x: X, z: Z, r: 70,
  content: () => import('./goblin-content.js'),
  level: [{ r: 56, edge: 22, height: -4 }],
  ground: [{ r: 40, soft: 16, color: '#b98f62' }],
  grows: [{ r: 40, soft: 18, trees: 0, stones: 0.2, grass: 0.25, small: 0.25 }],
  air: { r: 45, soft: 60, tint: '#ffc98a', amount: 0.14 },
  far,
};
