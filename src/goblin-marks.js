// What floats over the goblins: stars round a dizzy head, a red mark over one that is about to strike,
// and the block of ice round a frozen one. Three drawings, and none when there is nothing to show.
import * as THREE from 'three';

const MOST = { stars: 36, marks: 8, ice: 24 };

function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const [r, a] = [i % 2 ? 0.45 : 1, (i / 10) * Math.PI * 2 + Math.PI / 2];
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape);
}
// An exclamation mark: a thick wedge and a dot
function markGeometry() {
  const wedge = new THREE.Shape([[-0.2, 1], [0.2, 1], [0.07, 0.15], [-0.07, 0.15]].map(([x, y]) => new THREE.Vector2(x, y)));
  const dot = new THREE.Shape([[0, -0.16], [0.13, -0.02], [0, 0.12], [-0.13, -0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry([wedge, dot]);
}

export function createGoblinMarks(scene) {
  const glow = (color, much) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(much), side: THREE.DoubleSide });
  const make = (geometry, material, most) => {
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  };
  const stars = make(starGeometry(), glow('#ffd95a', 1.6), MOST.stars);
  const marks = make(markGeometry(), glow('#ff5236', 2.2), MOST.marks);
  const ice = make(new THREE.BoxGeometry(0.85, 1.25, 0.85), new THREE.MeshBasicMaterial({ color: '#bfeeff', transparent: true, opacity: 0.38, depthWrite: false }), MOST.ice);
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler();
  let time = 0;

  function put(mesh, quaternion, scale) {
    if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, matrix.compose(place, quaternion, size.setScalar(scale)));
  }

  return {
    meshes: [stars, marks, ice],
    update(dt, goblins, camera) {
      time += dt;
      stars.count = marks.count = ice.count = 0;
      for (const goblin of goblins) {
        const { state, at } = goblin;
        const top = at.y + goblin.up + 1.25 * goblin.size;
        if (state === 'dizzy' || state === 'down') {
          if (at.distanceToSquared(camera.position) > 900) continue;
          for (let i = 0; i < 3; i++) {
            const a = time * 4 + (i * Math.PI * 2) / 3 + goblin.id;
            place.set(at.x + Math.cos(a) * 0.34, top - 0.26 + Math.sin(a * 2) * 0.04, at.z + Math.sin(a) * 0.34);
            put(stars, camera.quaternion, 0.085);
          }
        } else if (state === 'announcing') {
          place.set(at.x, top + 0.22 + Math.sin(time * 14) * 0.04, at.z);
          put(marks, camera.quaternion, 0.3 + 0.18 * goblin.announce);
        } else if (state === 'frozen') {
          place.set(at.x, at.y + 0.6 * goblin.size, at.z);
          put(ice, turn.setFromEuler(angles.set(0, goblin.facing, 0)), goblin.size);
        }
      }
      for (const mesh of this.meshes) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of this.meshes) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
    },
  };
}
