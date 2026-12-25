// Draws the sleeping sites of a region. All of them that share a material are one shape, so that a whole region costs
// only a few calls to draw. A site that wakes, or is hidden, is taken out of the shape until it sleeps again.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materialOf } from './shapes.js';
import { joinPieces } from './village-view.js';

const FOLDS = ['position', 'leaf']; // what is set to nothing, so that a part is not seen

// middle: { x, z } of the region
export function createSiteView(group, sites, materials, middle) {
  const centre = new THREE.Vector3(middle.x, 0, middle.z);
  const lists = {}; // material → [{ site, geometry }]
  const parts = []; // { site, geometry, start, count, kept, isShown }

  function addMesh(name, list) {
    const geometry = mergeGeometries(list.map((own) => own.geometry));
    let start = 0;
    for (const { site, geometry: piece } of list) {
      const { count } = piece.attributes.position;
      parts.push({ site, geometry, start, count, kept: null, isShown: true });
      start += count;
      piece.dispose();
    }
    const mesh = new THREE.InstancedMesh(geometry, materials[name], 1);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeTranslation(centre));
    mesh.customDepthMaterial = materials[name].shadow;
    mesh.castShadow = true;
    mesh.receiveShadow = name !== 'leaves';
    group.add(mesh);
  }

  function show(part, isShown) {
    part.isShown = isShown;
    const { geometry, start, count } = part;
    part.kept ??= Object.fromEntries(FOLDS.filter((name) => geometry.attributes[name])
      .map((name) => [name, geometry.attributes[name].array.slice(start * geometry.attributes[name].itemSize, (start + count) * geometry.attributes[name].itemSize)]));
    for (const [name, values] of Object.entries(part.kept)) {
      const attribute = geometry.attributes[name];
      if (isShown) attribute.array.set(values, start * attribute.itemSize);
      else attribute.array.fill(0, start * attribute.itemSize, (start + count) * attribute.itemSize);
      attribute.addUpdateRange(start * attribute.itemSize, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  return {
    // One site, or one material, in each step
    *build() {
      for (const site of sites) {
        const { pieces } = site.create();
        const drawn = Object.groupBy(pieces.filter((p) => !p.lives), (p) => materialOf(p.shape));
        for (const [name, list] of Object.entries(drawn)) (lists[name] ??= []).push({ site, geometry: joinPieces(list, centre) });
        yield;
      }
      for (const [name, list] of Object.entries(lists)) {
        addMesh(name, list);
        yield;
      }
    },
    draw() {
      for (const part of parts) {
        const isShown = !part.site.isAwake && !part.site.isHidden;
        if (isShown !== part.isShown) show(part, isShown);
      }
    },
  };
}
