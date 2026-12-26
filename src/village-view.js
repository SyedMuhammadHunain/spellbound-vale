// Draws the buildings and things of the villages that sleep: each is made of the same pieces that it wakes up with.
// All that share a material are drawn together with one call. One that wakes (hit, burnt, broken) is
// left out of it at once, and its pieces are drawn as they are, see view of the pieces.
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

// One mesh that draws many shapes with one material. list: [{ geometry, place }]
function createBatch(list, material, name) {
  const sum = (count) => list.reduce((total, { geometry }) => total + count(geometry), 0);
  const mesh = new THREE.BatchedMesh(list.length, sum((g) => g.attributes.position.count), sum((g) => g.index?.count ?? 0), material);
  mesh.customDepthMaterial = material.shadow;
  mesh.castShadow = true;
  mesh.receiveShadow = name !== 'leaves';
  mesh.frustumCulled = false; // each shape in it is left out by itself when it is out of sight
  for (const part of list) {
    part.mesh = mesh;
    part.id = mesh.addInstance(mesh.addGeometry(part.geometry));
    mesh.setMatrixAt(part.id, part.place);
    part.geometry = null; // the mesh has its own copy
  }
  return mesh;
}

export function createVillageView(scene, sites, materials) {
  const batches = new Map(); // by material and what the corners know
  const buildings = sites.map((site) => {
    const { pieces, center } = site.create();
    const place = new THREE.Matrix4().makeTranslation(center);
    const groups = Object.values(Object.groupBy(pieces.filter((p) => !p.lives), (p) => `${materialOf(p.shape)} ${p.moves}`));
    const parts = groups.map((list) => {
      const name = materialOf(list[0].shape);
      const geometry = joinPieces(list, center);
      const key = `${name} ${Object.keys(geometry.attributes).sort()} ${Boolean(geometry.index)}`;
      const part = { geometry, place, moves: list[0].moves };
      if (!batches.has(key)) batches.set(key, { name, list: [] });
      batches.get(key).list.push(part);
      return part;
    });
    return { site, parts, place };
  });
  const meshes = [...batches.values()].map(({ name, list }) => createBatch(list, materials[name], name));
  scene.add(...meshes);

  // The first picture, behind the menu, draws everything once. Otherwise the game
  // stops for a moment when a village is seen for the first time.
  let isFirst = true;
  return {
    draw({ position }) {
      for (const mesh of meshes) mesh.perObjectFrustumCulled = !isFirst;
      for (const { site, parts, place } of buildings) {
        const far = () => Math.hypot(site.x - position.x, site.z - position.z);
        // seenWithin: what is inside a hall; isHidden: the thorns of the castle after they have withered
        const isSeen = isFirst || !site.isAwake && !site.isHidden && (site.isBuilding || site.isSeenFar ? !(far() > site.seenWithin) : far() < THINGS_SEEN);
        for (const { mesh, id, moves } of parts) {
          mesh.setVisibleAt(id, isSeen);
          if (isSeen && moves) mesh.setMatrixAt(id, motionOf(site, moves).multiply(place));
        }
      }
      isFirst = false;
    },
  };
}
