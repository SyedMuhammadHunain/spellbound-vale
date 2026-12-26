// Every sound of the game, as plain data, and the rules an entry must keep. Each part has its own file in
// sounds/, so that nobody has to change the file of another. Names must be new in all of them together.
//
//   'stone-breaks': {
//     group: 'sounds',                 // 'music', 'sounds' or 'voices'
//     files: ['stone-1.ogg', 'stone-2.ogg', 'stone-3.ogg'],  // under public/sounds/, each one a variant
//     // or, instead of files, a recipe made in code, see sound-makers.js
//     recipe: [{ wave: 'noise', dur: 0.4, filter: { type: 'lowpass', freq: [2000, 300] } }],
//     loud: 0.8,                       // 0..1, else 1
//     reach: 60,                       // metres to where it is no more heard, else 40 (only with `at`)
//     near: 6,                         // metres of full loudness, else a tenth of reach
//     rank: 'normal',                  // 'small', 'normal', 'big' or 'always' (never dropped), else 'normal'
//     variants: 3,                     // of a recipe, else 3
//     lowpass: 900,                    // of a file that is not streamed: dull above these hertz
//     vary: 0.06,                      // how much the pitch changes from time to time, else 0.06 (music: 0)
//     most: 6,                         // of this name at once, else 6
//     loop: true,                      // goes on until stopped; play it with sound.loop
//     once: true,                      // heard rarely, one file is enough
//     stream: true,                    // a long file, played while it loads; needs loop or once, one file
//     ui: true,                        // of the book: heard in the pause, never dull, no echo
//   },

import spells from './sounds/spells.js';
import nature from './sounds/nature.js';
import breaking from './sounds/breaking.js';
import steps from './sounds/steps.js';
import people from './sounds/people.js';
import town from './sounds/town.js';
import creatures from './sounds/creatures.js';
import bosses from './sounds/bosses.js';
import book from './sounds/book.js';
import music from './sounds/music.js';

export const PARTS = { spells, nature, breaking, steps, people, town, creatures, bosses, book, music };
export const SOUNDS = Object.assign({}, ...Object.values(PARTS));

export const GROUPS = ['music', 'sounds', 'voices'];
export const RANKS = ['small', 'normal', 'big', 'always'];
const WAVES = ['sine', 'triangle', 'square', 'sawtooth', 'noise'];
const KEYS = ['group', 'files', 'recipe', 'loud', 'reach', 'near', 'rank', 'variants', 'vary', 'most', 'loop', 'once', 'stream', 'ui', 'lowpass'];

const above = (value, low) => value === undefined || (Number.isFinite(value) && value > low);
const isFreq = (freq) => [freq].flat().every((f) => Number.isFinite(f) && f > 0);

// What is wrong with an entry, as a list of texts; [] when all is well
export function checkSound(name, entry) {
  const wrong = [];
  const need = (isRight, text) => { if (!isRight) wrong.push(`${name}: ${text}`); };
  const { group, files, recipe, loud, reach, near, rank, variants, vary, most, loop, once, stream } = entry;
  for (const key of Object.keys(entry)) need(KEYS.includes(key), `unknown key ${key}`);
  need(GROUPS.includes(group), `group is one of ${GROUPS.join(', ')}`);
  need((files === undefined) !== (recipe === undefined), 'needs files or a recipe, not both');
  need(loud === undefined || (loud >= 0 && loud <= 1), 'loud is 0..1');
  need(above(reach, 0), 'reach is metres, more than 0');
  need(near === undefined || (near >= 0 && near < (reach ?? 40)), 'near is less than reach');
  need(rank === undefined || RANKS.includes(rank), `rank is one of ${RANKS.join(', ')}`);
  need(above(most, 0), 'most is at least 1');
  need(above(entry.lowpass, 0), 'lowpass is hertz, more than 0');
  need(vary === undefined || (vary >= 0 && vary < 0.5), 'vary is 0..0.5');
  const repeats = !loop && !once;
  if (files !== undefined) {
    need(Array.isArray(files) && files.length > 0 && files.every((f) => typeof f === 'string' && f), 'files are names');
    need(!repeats || files.length >= 3, 'a sound that repeats needs three files or more');
  }
  need(!repeats || variants === undefined || variants >= 3, 'a sound that repeats needs three variants or more');
  need(!stream || (files?.length === 1 && !repeats), 'stream needs one file, and loop or once');
  if (Array.isArray(recipe)) {
    need(recipe.length > 0, 'recipe has no layer');
    for (const layer of recipe) {
      need(WAVES.includes(layer.wave), `wave is one of ${WAVES.join(', ')}`);
      need(layer.wave === 'noise' || isFreq(layer.freq), 'a tone needs freq, more than 0');
      need(!layer.filter || isFreq(layer.filter.freq), 'a filter needs freq, more than 0');
      need(loop || layer.dur > 0, 'a layer needs dur, or the entry is a loop');
    }
  } else need(recipe === undefined || typeof recipe === 'function', 'recipe is a list of layers, or a function');
  return wrong;
}

export function checkList(parts) {
  const wrong = [];
  const seen = new Set();
  for (const part of Object.values(parts)) {
    for (const [name, entry] of Object.entries(part)) {
      if (seen.has(name)) wrong.push(`${name}: the name is there twice`);
      seen.add(name);
      wrong.push(...checkSound(name, entry));
    }
  }
  return wrong;
}
