// Draws the buildings and things of the villages that sleep: each is one shape, made of the same pieces that it wakes up with.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createShapeGeometry, materialOf } from './shapes.js';

const THINGS_SEEN = 190; // metres; barrels and fences are too small to be seen from further away

const shapes = {}; // every shape is made once

function shapeOf(name) {
  if (shapes[name]) return shapes[name];
  const geometry = createShapeGeometry(name, true);
  if (materialOf(name) === 'solid') geometry.deleteAttribute('uv');
  return shapes[name] = geometry;
}

// Many pieces as one geometry, around a middle. Their colours are in the corners.
function joinPieces(pieces, middle) {
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  return mergeGeometries(pieces.map(({ shape, position, rotation, scale, color }) => {
    const geometry = shapeOf(shape).clone().applyMatrix4(matrix.compose(place.copy(position).sub(middle), rotation, scale));
    const { color: colors, leaf } = geometry.attributes;
    for (let i = 0; i < colors.count; i++) {
      colors.setXYZ(i, color.r, color.g, color.b);
      leaf?.setXY(i, leaf.getX(i) * scale.x, leaf.getY(i) * scale.y);
    }
    return geometry;
  }));
}

export function createVillageView(scene, sites, materials) {
  const buildings = sites.map((site) => {
    const { pieces, center } = site.create();
    const byMaterial = Object.groupBy(pieces, (p) => materialOf(p.shape));
    const meshes = Object.entries(byMaterial).map(([name, list]) => {
      const mesh = new THREE.InstancedMesh(joinPieces(list, center), materials[name], 1);
      mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(center));
      mesh.customDepthMaterial = materials[name].shadow;
      mesh.castShadow = true;
      mesh.receiveShadow = name !== 'leaves';
      scene.add(mesh);
      return mesh;
    });
    return { site, meshes };
  });

  return {
    draw({ position }) {
      for (const { site, meshes } of buildings) {
        const isSeen = !site.isAwake && (site.isBuilding || Math.hypot(site.x - position.x, site.z - position.z) < THINGS_SEEN);
        for (const mesh of meshes) mesh.visible = isSeen;
      }
    },
  };
}
