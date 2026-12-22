// Towers, houses and trees, described piece by piece.
import * as THREE from 'three';
import { groundHeight } from './ground.js';
import { createPiece } from './debris.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

const STONE = ['#b9b3a6', '#a9a498', '#c7c1b3', '#9f9a90'];
const WALL = ['#f4e3bf', '#efdab0', '#f8ebcf'];
const WOOD = '#7a4a28';
const LEAVES = ['#4fae3d', '#62c04a', '#3f9a38', '#7ccf55'];

function createStructure(kind, x, z, build) {
  const base = vec(x, groundHeight(x, z), z);
  const pieces = [];
  build((shape, position, scale, color, extra = {}) => {
    pieces.push(createPiece({ shape, position: position.add(base), scale, color, ...extra }));
  });
  return { kind, center: base, pieces };
}

export function createTower(x, z, roofColor) {
  return createStructure('tower', x, z, (add) => {
    function ring(layer, y, radius, count, height, color, depth = 0.6, extra = {}) {
      const width = (2 * Math.PI * radius) / count;
      for (let i = 0; i < count; i++) {
        const angle = ((i + (layer % 2) / 2) / count) * Math.PI * 2;
        const position = vec(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
        const rotation = new THREE.Euler(0, angle, 0);
        add('box', position, vec(width, height, depth), color(i), { layer, rotation, ...extra });
      }
    }

    for (let layer = 0; layer < 12; layer++) {
      ring(layer, 0.3 + layer * 0.6, 2.2, 14, 0.58, (i) => {
        if (layer < 3 && (i === 0 || i === 13)) return WOOD;
        if ((layer === 6 || layer === 7) && i % 5 === 0) return '#2f4259';
        return pick(STONE);
      });
    }
    ring(12, 7.4, 2.6, 16, 0.4, () => '#8e897f', 0.9);
    ring(13, 7.9, 2.8, 16, 0.6, (i) => pick(STONE), 0.4);

    [14, 12, 10, 8, 6, 3].forEach((count, i) => {
      const color = new THREE.Color(roofColor).offsetHSL(0, 0, (i % 2) * 0.04);
      ring(14 + i, 8.45 + i * 0.6, 2.6 - i * 0.45, count, 0.65, () => color, 0.8, { burns: true });
    });
    add('box', vec(0, 12.6, 0), vec(0.1, 1.6, 0.1), WOOD, { layer: 20, burns: true });
    add('box', vec(0.55, 13.1, 0), vec(1, 0.55, 0.06), roofColor, { layer: 21, burns: true });
  });
}

export function createHouse(x, z, roofColor) {
  const width = 7;
  const depth = 5;
  const wallTop = 2.7;
  const roofRise = 2.2;
  return createStructure('house', x, z, (add) => {
    for (let layer = 0; layer < 3; layer++) {
      const y = 0.45 + layer * 0.9;
      for (let i = 0; i < width; i++) {
        const px = i - 3;
        const isDoor = i === 3 && layer < 2;
        const isWindow = (i === 1 || i === 5) && layer === 1;
        const color = isDoor ? WOOD : isWindow ? '#7cc4e8' : pick(WALL);
        add('box', vec(px, y, depth / 2), vec(0.98, 0.88, 0.35), color, { layer, burns: true });
        const backColor = isWindow ? '#7cc4e8' : pick(WALL);
        add('box', vec(px, y, -depth / 2), vec(0.98, 0.88, 0.35), backColor, { layer, burns: true });
      }
      for (let i = 0; i < depth - 1; i++) {
        const pz = i - 1.5;
        for (const side of [-1, 1]) {
          add('box', vec(side * 3.32, y, pz), vec(0.35, 0.88, 1), pick(WALL), { layer, burns: true });
        }
      }
    }

    // Triangular ends under the roof
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1]) {
        const size = vec(0.35, roofRise / 3, depth * (1 - (row + 0.8) / 3.2));
        add('box', vec(side * 3.32, wallTop + (row + 0.5) * (roofRise / 3), 0), size, pick(WALL), { layer: 3, burns: true });
      }
    }

    const half = depth / 2 + 0.5;
    const slope = Math.atan2(roofRise, depth / 2);
    const slabLength = half / Math.cos(slope) / 4;
    for (let row = 0; row < 4; row++) {
      const outward = half * (1 - (row + 0.5) / 4);
      const y = wallTop + roofRise * (1 - outward / (depth / 2)) + 0.15;
      const color = new THREE.Color(roofColor).offsetHSL(0, 0, (row % 2) * 0.05);
      for (let i = 0; i < 8; i++) {
        for (const side of [-1, 1]) {
          const rotation = new THREE.Euler(side * slope, 0, 0);
          add('box', vec(i - 3.5, y, side * outward), vec(0.98, 0.2, slabLength * 1.06), color, { layer: 4 + row, rotation, burns: true });
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      add('box', vec(2, 4.4 + i * 0.5, -1), vec(0.7, 0.5, 0.7), '#a65f4a', { layer: 5 + i });
    }
  });
}

export function createTree(x, z) {
  return createStructure('tree', x, z, (add) => {
    for (let i = 0; i < 5; i++) {
      const thickness = 0.8 - i * 0.09;
      add('log', vec(Math.sin(i) * 0.08, 0.35 + i * 0.7, 0), vec(thickness, 0.75, thickness), WOOD, { layer: i, burns: true });
    }
    for (let i = 0; i < 26; i++) {
      const angle = i * 2.4; // golden angle spreads the leaves evenly
      const height = i / 25;
      const spread = 1.75 * Math.sin(Math.PI * (0.15 + height * 0.8));
      const size = 1.3 + Math.random() * 0.6;
      const position = vec(Math.cos(angle) * spread, 3 + height * 2.9, Math.sin(angle) * spread);
      add('ball', position, vec(size, size * 0.85, size), pick(LEAVES), { layer: 5, burns: true, leaf: true });
    }
  });
}
