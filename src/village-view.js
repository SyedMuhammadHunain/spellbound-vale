// Draws the buildings and things of the villages that sleep: each is one shape, made of the same pieces that it wakes up with.
// Doors, shutters and everything else that lives is drawn apart, see house-life.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { motionOf } from './motion.js';
import { drawnScale, markSurface } from './surface.js';
import { createShapeGeometry, materialOf } from './shapes.js';

const THINGS_SEEN = 190; // metres; barrels and fences are too small to be seen from further away

const shapes = {}; // every shape is made once

function shapeOf(name) {
  if (shapes[name]) return shapes[name];
  const geometry = createShapeGeometry(name);
  if (['solid', 'pane'].includes(materialOf(name))) geometry.deleteAttribute('uv');
  return shapes[name] = geometry;
}

// Many pieces as one geometry, around a middle. Their colours are in the corners.
export function joinPieces(pieces, middle) {
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const size = new THREE.Vector3();
  return mergeGeometries(pieces.map(({ shape, position, rotation, scale, color, matter, leaf: isLeaf }) => {
    const geometry = shapeOf(shape).clone();
    drawnScale(scale, isLeaf, size);
    if (materialOf(shape) === 'solid') markSurface(geometry, size, matter);
    geometry.applyMatrix4(matrix.compose(place.copy(position).sub(middle), rotation, size));
    const { color: colors, leaf } = geometry.attributes;
    for (let i = 0; i < colors.count; i++) {
      if (shape.startsWith('crop-')) continue; // a vegetable has its own colours
      colors.setXYZ(i, color.r, color.g, color.b);
      leaf?.setXY(i, leaf.getX(i) * scale.x, leaf.getY(i) * scale.y);
    }
    return geometry;
  }));
}

export function createVillageView(scene, sites, materials) {
  const buildings = sites.map((site) => {
    const { pieces, center } = site.create();
    const place = new THREE.Matrix4().makeTranslation(center);
    const parts = Object.values(Object.groupBy(pieces.filter((p) => !p.lives), (p) => `${materialOf(p.shape)} ${p.moves}`));
    const meshes = parts.map((list) => {
      const name = materialOf(list[0].shape);
      const mesh = new THREE.InstancedMesh(joinPieces(list, center), materials[name], 1);
      mesh.setMatrixAt(0, place);
      mesh.userData.moves = list[0].moves;
      mesh.customDepthMaterial = materials[name].shadow;
      mesh.castShadow = true;
      mesh.receiveShadow = name !== 'leaves';
      scene.add(mesh);
      return mesh;
    });
    return { site, meshes, place };
  });

  // The first picture, behind the menu, draws everything once. Otherwise the game
  // stops for a moment when a village is seen for the first time.
  let isFirst = true;
  return {
    draw({ position }) {
      for (const { site, meshes, place } of buildings) {
        const far = () => Math.hypot(site.x - position.x, site.z - position.z);
        // seenWithin: what is inside a hall; isHidden: the thorns of the castle after they have withered
        const isSeen = isFirst || !site.isAwake && !site.isHidden && (site.isBuilding || site.isSeenFar ? !(far() > site.seenWithin) : far() < THINGS_SEEN);
        for (const mesh of meshes) {
          mesh.visible = isSeen;
          mesh.frustumCulled = !isFirst && !mesh.userData.moves;
          if (!isSeen || !mesh.userData.moves) continue;
          mesh.setMatrixAt(0, motionOf(site, mesh.userData.moves).multiply(place));
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
      isFirst = false;
    },
  };
}
