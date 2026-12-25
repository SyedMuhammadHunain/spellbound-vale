// The desert of Oshenne in the south-west, as the region kit reads it: the land, the sand, the dry circle. What stands
// there is in mummy-king-content.js. (Data only, so it imports nothing.)
const MIDDLE = { x: -360, z: 245 };
export const PYRAMID_GROUND = { x: -365, z: 265, r: 40, edge: 24 };
export const COURT = { x: -372, z: 208, r: 22 }; // before the door of the pyramid
export const CAMP = { x: -332, z: 208, r: 14 };
export const OASIS = { x: -312, z: 228, r: 11 };
export const DESERT = { ...MIDDLE, bare: 60, rim: 90 };

export default {
  id: 'mummy-king', ...MIDDLE, r: DESERT.rim,
  content: () => import('./mummy-king-content.js'),
  level: [PYRAMID_GROUND, { ...COURT, edge: 14 }, { ...CAMP, edge: 12 }],
  // Going in: the grass turns yellow, then pale, then there is only sand.
  ground: [
    { r: 82, soft: 16, color: '#bdb95c' },
    { r: 72, soft: 14, color: '#d9bd6c' },
    { r: 58, soft: 14, color: '#e9b87a' },
    { x: -385, z: 225, r: 14, soft: 24, color: '#f2cb90' }, { x: -335, z: 285, r: 10, soft: 26, color: '#f2cb90' },
    { x: -395, z: 285, r: 8, soft: 22, color: '#d99d63' }, { x: -340, z: 248, r: 6, soft: 20, color: '#d99d63' },
  ],
  // Flowers and bushes stop first, trees get rare, and single dry tufts stay longest.
  grows: [
    { r: 74, soft: 16, small: 0, trees: 0.3 },
    { r: 62, soft: 16, trees: 0.04, stones: 0.4, grass: 0.12 },
    { r: 52, soft: 10, trees: 0, stones: 0.2, grass: 0 },
    // Nothing at all grows or lies in the pyramid and on the court before it.
    { x: PYRAMID_GROUND.x, z: PYRAMID_GROUND.z, r: PYRAMID_GROUND.r, soft: 3, trees: 0, stones: 0, grass: 0, small: 0 },
    { ...COURT, soft: 3, trees: 0, stones: 0, grass: 0, small: 0 },
  ],
  dunes: { r: 70, soft: 20, high: 2.4, wide: 27 },
  pond: { ...OASIS },
  dry: { r: 82 },
  air: { r: DESERT.rim, soft: 50, tint: '#ffbe7a', amount: 0.3, haze: 1, power: 1.05 },
};
