// Finds what of her legs comes through her robe.
import * as THREE from 'three';

const v = () => new THREE.Vector3();
const [edge1, edge2, across, from, turned, way, near] = Array.from({ length: 7 }, v);
const line = new THREE.Line3();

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

const LEG = ['thigh', 'calf', 'foot', 'ball'];

// The corners of her legs that are on the other side of the robe. A boot that looks out
// under the hem is not one of them: the way along her leg did not go through the cloth.
export function throughRobe(girl, every = 5) {
  girl.root.updateMatrixWorld(true);
  const robe = girl.clothes.getObjectByName('robe');
  const { position } = robe.geometry.attributes;
  const corners = Array.from({ length: position.count }, (_, i) => v().fromBufferAttribute(position, i));
  const { index } = robe.geometry;
  const cloth = Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map((k) => corners[index.getX(i * 3 + k)]));
  const count = (a, b) => cloth.reduce((sum, piece) => sum + crosses(a, b, piece), 0);
  const places = {};
  for (const side of ['l', 'r']) places[side] = LEG.map((name) => girl.bone[`${name}_${side}`].getWorldPosition(v()));

  const points = bodyPoints(girl.root, ['clothes', 'boots'], /thigh|calf|foot|ball/, every);
  const through = points.filter(({ bone, point }) => {
    const [name, side] = bone.split('_');
    const leg = places[side];
    const at = LEG.indexOf(name);
    let crossed = 0;
    for (let i = 0; i < at; i++) crossed += count(leg[i], leg[i + 1]);
    const start = leg[at];
    if (at < 3) line.set(start, leg[at + 1]).closestPointToPoint(point, true, near);
    else near.copy(start);
    const middle = near.clone();
    return (crossed + count(start, middle) + count(middle, point)) % 2 === 1;
  });
  const deepest = Math.max(0, ...through.map(({ point }) => depth(girl, point)));
  return { all: points.length, through, deepest };
}

// How far a point is from the cloth of the robe
export function depth(girl, point) {
  const { index, attributes: { position } } = girl.clothes.getObjectByName('robe').geometry;
  const piece = new THREE.Triangle();
  let least = Infinity;
  for (let i = 0; i < index.count; i += 3) {
    piece.setFromAttributeAndIndices(position, index.getX(i), index.getX(i + 1), index.getX(i + 2));
    least = Math.min(least, piece.closestPointToPoint(point, near).distanceTo(point));
  }
  return least;
}
