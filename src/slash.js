// The slash: cutting things along a line drawn across the view.
import * as THREE from 'three';
import { collapse, loosen, slide } from './debris.js';

const CUT_RANGE = 60;
const PUSH = 1.6; // how fast the cut part moves in the direction of the pull
const DOWNHILL = 3; // extra speed when the cut is slanted
const SLIDE_TIME = 0.5;

// The flat sheet from the player's eyes through both ends of the line.
export function createCutPlane(eyes, from, to) {
  const a = from.clone().sub(eyes).normalize();
  const b = to.clone().sub(eyes).normalize();
  const normal = a.clone().cross(b).normalize();
  if (normal.y < 0) normal.negate();
  const middle = a.clone().add(b).normalize();
  const reach = a.dot(middle); // cosine of half the angle the line covers
  const offset = new THREE.Vector3();

  return {
    normal,
    height: (point) => offset.copy(point).sub(eyes).dot(normal), // above or below the sheet

    // Is this point on the sheet, between the two ends of the line?
    isCrossed(point, size) {
      const height = this.height(point);
      const distance = offset.length();
      if (Math.abs(height) > size || distance > CUT_RANGE) return false;
      return offset.addScaledVector(normal, -height).normalize().dot(middle) > reach;
    },
  };
}

// Returns the pieces the line went through, so sparks can fly there.
export function cut(structures, eyes, from, to) {
  const plane = createCutPlane(eyes, from, to);
  // Straight down, but bent so that it runs along the sheet.
  const downhill = new THREE.Vector3(0, -1, 0).addScaledVector(plane.normal, plane.normal.y);
  const push = to.clone().sub(from).normalize().multiplyScalar(PUSH);
  if (push.dot(downhill) < 0) push.negate(); // nothing slides uphill
  push.addScaledVector(downhill, DOWNHILL);
  const touched = [];

  for (const structure of structures) {
    const solid = structure.pieces.filter((p) => p.state === 'solid');
    const size = (p) => Math.max(p.scale.x, p.scale.y, p.scale.z) / 2;
    const onSheet = solid.filter((p) => Math.abs(plane.height(p.position)) < size(p));
    const crossed = onSheet.filter((p) => plane.isCrossed(p.position, size(p)));
    if (crossed.length === 0) continue;
    touched.push(...crossed);

    // A line that ends inside a building only knocks out what it touched.
    const isThrough = crossed.length > onSheet.length / 2;
    if (isThrough) {
      const top = solid.filter((p) => plane.height(p.position) > 0);
      for (const piece of top) slide(piece, push, SLIDE_TIME);
    } else {
      for (const piece of crossed) loosen(piece, push);
    }
    collapse(structure, push);
  }
  return touched;
}
