// Works out the matrices of a figure only where something has moved since the last time.
// Her code asks for up to date matrices many times in each picture, mostly when little has changed.
// The results are those of three.js, to the last digit.
import * as THREE from 'three';

const PLAIN = THREE.Object3D.prototype.updateMatrixWorld;
const SKINNED = THREE.SkinnedMesh.prototype.updateMatrixWorld;
const before = new THREE.Matrix4();

const moved = ({ position: p, quaternion: q, scale: s }, last) => p.x !== last[0] || p.y !== last[1] || p.z !== last[2]
  || q.x !== last[3] || q.y !== last[4] || q.z !== last[5] || q.w !== last[6] || s.x !== last[7] || s.y !== last[8] || s.z !== last[9];

function remember({ position: p, quaternion: q, scale: s }, last) {
  last[0] = p.x; last[1] = p.y; last[2] = p.z;
  last[3] = q.x; last[4] = q.y; last[5] = q.z; last[6] = q.w;
  last[7] = s.x; last[8] = s.y; last[9] = s.z;
}

function keep(node) {
  const last = new Float64Array(10).fill(NaN);
  let under = null; // the parent and its count when the matrix in the world was last worked out
  let underAt = -1;
  node.worldCount = 0; // goes up each time the matrix in the world changes

  // Returns whether the matrix in the world has changed.
  function refresh(force) {
    const { parent } = node;
    if (node.matrixAutoUpdate && moved(node, last)) {
      remember(node, last);
      node.updateMatrix();
    }
    const at = parent?.worldCount; // undefined above the figure, where nothing is counted
    if (!force && !node.matrixWorldNeedsUpdate && node.matrixAutoUpdate && at !== undefined && parent === under && at === underAt) return false;
    under = parent;
    underAt = at;
    before.copy(node.matrixWorld);
    if (parent === null) node.matrixWorld.copy(node.matrix);
    else node.matrixWorld.multiplyMatrices(parent.matrixWorld, node.matrix);
    node.matrixWorldNeedsUpdate = false;
    if (before.equals(node.matrixWorld)) return false;
    node.worldCount += 1;
    if (node.isSkinnedMesh && node.bindMode === THREE.AttachedBindMode) node.bindMatrixInverse.copy(node.matrixWorld).invert();
    return true;
  }

  node.updateMatrixWorld = (force) => {
    const changed = refresh(false);
    for (const child of node.children) child.updateMatrixWorld(force || changed);
  };
  node.updateWorldMatrix = (parents, children, force = false) => {
    if (parents && node.parent !== null && node.parent.updateWorldMatrix(true, false) === true) force = true;
    const changed = refresh(false) || force;
    if (children) for (const child of node.children) child.updateWorldMatrix(false, true, changed);
    return changed;
  };
}

// Takes it away again, before the figure is built anew.
export function forgetMatrices(root) {
  root.traverse((node) => {
    if (node.worldCount === undefined) return;
    delete node.worldCount;
    delete node.updateMatrixWorld;
    delete node.updateWorldMatrix;
  });
}

// For root and all that hangs on it now. What moves by its own rules is left as it is.
export function keepMatrices(root) {
  root.traverse((node) => {
    if (node.worldCount === undefined && (node.updateMatrixWorld === PLAIN || node.updateMatrixWorld === SKINNED)) keep(node);
  });
}
