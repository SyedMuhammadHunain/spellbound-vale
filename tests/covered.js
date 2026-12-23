// Finds what of her body comes through her clothes.
import * as THREE from 'three';

const v = () => new THREE.Vector3();
const [edge1, edge2, across, from, turned, way, near] = Array.from({ length: 7 }, v);
const line = new THREE.Line3();
const piece = new THREE.Triangle();

// The corners that are drawn of some meshes of her body, in the world, each with the bone it hangs on most.
// wanted: which bones count. every: 1 looks at all corners, 5 at each fifth.
export function bodyPoints(root, meshes, wanted, every = 1) {
  const found = [];
  for (const name of meshes) {
    const mesh = root.getObjectByName(name);
    mesh.skeleton.update();
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    const drawn = new Set(mesh.geometry.index.array);
    for (let i = 0; i < position.count; i += every) {
      if (!drawn.has(i)) continue;
      let most = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, most)) most = k;
      const bone = mesh.skeleton.bones[skinIndex.getComponent(i, most)].name;
      if (wanted.test(bone)) found.push({ bone, point: mesh.getVertexPosition(i, v()).applyMatrix4(mesh.matrixWorld) });
    }
  }
  return found;
}

// Does the way from a to b go through this piece of cloth?
function crosses(a, b, [p, q, r]) {
  way.subVectors(b, a);
  edge1.subVectors(q, p);
  edge2.subVectors(r, p);
  across.crossVectors(way, edge2);
  const flat = edge1.dot(across);
  if (Math.abs(flat) < 1e-12) return false;
  from.subVectors(a, p);
  const u = from.dot(across) / flat;
  if (u < 0 || u > 1) return false;
  turned.crossVectors(from, edge1);
  const w = way.dot(turned) / flat;
  if (w < 0 || u + w > 1) return false;
  const t = edge2.dot(turned) / flat;
  return t >= 0 && t <= 1;
}

// What each piece of cloth covers: the bones whose corners must stay behind it
const COVERS = {
  robe: { meshes: ['clothes', 'boots'], bones: /thigh|calf|foot|ball/ },
  cape: { meshes: ['clothes'], bones: /spine_03|clavicle|upperarm/ },
  sleeve_l: { meshes: ['clothes'], bones: /lowerarm_l/ },
  sleeve_r: { meshes: ['clothes'], bones: /lowerarm_r/ },
};

// The corners of her body that are on the other side of a piece of cloth. A boot that looks out
// under the hem is not one of them: the way along her bones to it does not go through the cloth.
export function throughCloth(girl, name, every = 5) {
  const { meshes, bones } = COVERS[name];
  girl.root.updateMatrixWorld(true);
  const { index, attributes: { position } } = girl.clothes.getObjectByName(name).geometry;
  const corners = Array.from({ length: position.count }, (_, i) => v().fromBufferAttribute(position, i));
  const cloth = Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => corners[index.getX(i * 3 + k)]));
  const count = (a, b) => cloth.reduce((sum, corner) => sum + crosses(a, b, corner), 0);

  // From the first of these bones that she has, along the others, to each bone
  const ways = {};
  function wayTo(bone) {
    if (ways[bone.name]) return ways[bone.name];
    const place = bone.getWorldPosition(v());
    const above = bones.test(bone.parent.name) ? wayTo(bone.parent) : null;
    ways[bone.name] = { place, crossed: above ? above.crossed + count(above.place, place) : 0 };
    return ways[bone.name];
  }
  const points = bodyPoints(girl.root, meshes, bones, every);
  const through = points.filter(({ bone, point }) => {
    const { place, crossed } = wayTo(girl.bone[bone]);
    const next = /spine|clavicle/.test(bone) ? null : girl.bone[bone].children.find((child) => child.isBone);
    const middle = place.clone();
    if (next) line.set(place, next.getWorldPosition(v())).closestPointToPoint(point, true, middle);
    return (crossed + count(place, middle) + count(middle, point)) % 2 === 1;
  });
  const depth = (point) => Math.min(...cloth.map(([a, b, c]) => piece.set(a, b, c).closestPointToPoint(point, near).distanceTo(point)));
  return { all: points.length, through, deepest: Math.max(0, ...through.map(({ point }) => depth(point))) };
}

// Does the straight way from a to b go through this piece of cloth?
export function isCut(girl, name, a, b) {
  const { index, attributes: { position } } = girl.clothes.getObjectByName(name).geometry;
  const corners = [v(), v(), v()];
  for (let i = 0; i < index.count; i += 3) {
    corners.forEach((corner, k) => corner.fromBufferAttribute(position, index.getX(i + k)));
    if (crosses(a, b, corners)) return true;
  }
  return false;
}
