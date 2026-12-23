// Luck that is the same on every start: the world is made from it.

const clamp = (value) => Math.min(1, Math.max(0, value));
export const smooth = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };

// The same number between 0 and 1 for the same place, every time
export function chance(i, j, seed = 0) {
  let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Soft bumps from -1 to 1, one about every metre
export function noise(x, z, seed = 0) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = smooth(x - i);
  const v = smooth(z - j);
  const top = chance(i, j, seed) * (1 - u) + chance(i + 1, j, seed) * u;
  const bottom = chance(i, j + 1, seed) * (1 - u) + chance(i + 1, j + 1, seed) * u;
  return (top * (1 - v) + bottom * v) * 2 - 1;
}
