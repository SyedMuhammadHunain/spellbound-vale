// Has the maps of the land made by some workers side by side, each a part of the rows: alone it takes 4 seconds, in which
// the page would stand still.
import { createLandMap, MAP_SIZE } from './land.js';

const MOST = 4;

// The rows of all parts, one below the other
export function joinMaps(parts) {
  const joined = {};
  for (const [name, first] of Object.entries(parts[0])) {
    joined[name] = new first.constructor(parts.reduce((sum, part) => sum + part[name].length, 0));
    let at = 0;
    for (const part of parts) {
      joined[name].set(part[name], at);
      at += part[name].length;
    }
  }
  return joined;
}

const inWorker = (from, until) => new Promise((done, fail) => {
  const worker = new Worker(new URL('./land-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: { maps, error } }) => { worker.terminate(); if (maps) done(maps); else fail(new Error(error)); };
  worker.onerror = ({ message }) => { worker.terminate(); fail(new Error(message)); };
  worker.postMessage({ from, until });
});

// make(from, until): returns a promise of the maps of these rows. Where that fails the maps are made here.
export async function makeLandMap({ make = inWorker, count = Math.min(MOST, Math.max(1, (navigator.hardwareConcurrency ?? 2) - 1)) } = {}) {
  const row = (i) => Math.round((MAP_SIZE * i) / count);
  try {
    return joinMaps(await Promise.all(Array.from({ length: count }, (_, i) => make(row(i), row(i + 1)))));
  } catch (error) {
    console.warn('The land is made without workers:', error);
    return createLandMap();
  }
}
