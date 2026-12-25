// How each of the people looks: body, colours, face, hair, hat, clothes and tool. See people-shapes.js for the names.
// tall and broad: how much taller and broader than normal. colors: see tintsOf there.
const colors = (coat, shirt, trousers, leather, boots) => ({ coat, shirt, trousers, leather, boots });
const FAIR = '#ffd9bd';
const ROSY = '#f9c7a4';
const TAN = '#e3a678';
const BROWN = '#b87a50';
const DARK = '#8a5638';

// The people of the regions have their looks in their own files, see region-list.js; at the end they are added here.
import { REGIONS } from './region-list.js';

export const PIMS_HAT = ['feather', '#b3324a', '#f0c050', '#58b8b0'];

export const LOOKS = {
  // A round man with a great moustache, in silk of his own; his head is bare, and that is the trouble
  pim: { body: 'manPeasant', tall: 0.95, broad: 1.12, belly: 1, skin: ROSY, hairColor: '#7a4a2c', hair: 'bald', beard: 'curled',
    colors: colors('#c98a2c', '#f6ead0', '#5a4a86', '#8f3a48', '#6a3f2a'), scarf: '#3f9f98', head: { jaw: 0.2, cheeks: 1, wide: 1.07, nose: 1.4 }, face: { eyes: '#4a78a8', eye: 0.95, blush: 0.6, brow: 1.1 } },
  // Strong arms, flour to the elbows
  berta: { body: 'womanPeasant', tall: 0.99, broad: 1.12, belly: 0.35, skin: ROSY, hairColor: '#c2632c', hair: 'bun', hat: ['toque', '#fffaf0'],
    colors: colors('#d8705a', '#fff4e2', '#6a4a3a', '#a84a3c', '#7a4a34'), skirt: ['#c9604e', 0.68, '#f3d9b0'], apron: ['#fff8ea', 0.52, true], head: { jaw: 0.24, cheeks: 0.9, wide: 1.04 }, face: { eyes: '#5f8a3f', blush: 0.6, lashes: true, mouth: 'smile', freckles: true } },
  // White over blue, it is the flour
  tomlin: { body: 'manPeasant', tall: 1.05, broad: 0.94, skin: FAIR, hairColor: '#efe6d6', hair: 'messy', hat: ['cap', '#f2ead8', '#5f86a8'], beard: 'moustache',
    colors: colors('#6f96b4', '#f7f0e0', '#7a6e62', '#a8743c', '#6a5240'), apron: ['#fbf6ea', 0.5, true], head: { jaw: 0.42, chin: 0.7, nose: 1.5 }, face: { eyes: '#6a86a0', brows: '#cfc2ac', eye: 0.9, lids: 0.7, blush: 0.2, mouth: 'flat' } },
  // Soot on the cheeks, the strongest arms of the town
  hilda: { body: 'womanRanger', tall: 1.07, broad: 1.13, skin: BROWN, gloves: '#5a3f34', hairColor: '#2c2430', hair: 'tail', tool: 'hammer',
    colors: colors('#7a4438', '#5a4a48', '#4a4650', '#4a332c', '#3a2c2a'), apron: ['#6a4630', 0.5, true], head: { jaw: 0.28 }, face: { eyes: '#c98a2c', lashes: true, tilt: 1, brow: 1.3, mouth: 'crooked', blush: 0.25 } },
  // Very old, a beard like a waterfall, and eyes that are young
  edwin: { body: 'manPeasant', tall: 0.96, broad: 0.93, stoop: 0.2, skin: FAIR, hairColor: '#f1efe9', hair: 'long', beard: 'long', hat: ['floppy', '#5a6a86', '#c9a24a'], tool: 'staff',
    colors: colors('#5f6f8c', '#d8cfc0', '#5c5160', '#7a5a44', '#5a4438'), cloak: ['#4a5878', 0.95, '#8a5a7a'], head: { jaw: 0.36, nose: 1.9, chin: 0.3 }, face: { eyes: '#4f9fc8', eye: 1.02, old: true, brow: 2.1, brows: '#ffffff', lids: 0.5, blush: 0.35 } },
  // His helmet is a little too big
  bram: { body: 'manRanger', tall: 1.0, broad: 1.08, belly: 0.6, skin: ROSY, gloves: '#6a4a38', hairColor: '#8a6a3a', hair: 'short', beard: 'moustache', hat: ['kettle', '#9aa6b4', '#c9a24a'], tool: 'spear',
    colors: colors('#a83a3c', '#d9b04a', '#4f5a74', '#7a5236', '#4a3a34'), head: { jaw: 0.24, cheeks: 0.6, wide: 1.03, nose: 1.3 }, face: { eyes: '#6a5a3a', lids: 0.9, brow: 1.5, tilt: -0.8, mouth: 'flat' } },
  // Broad as a door, and hungry
  osk: { body: 'manPeasant', tall: 1.12, broad: 1.2, belly: 0.4, skin: DARK, hairColor: '#241c22', hair: 'curls', beard: 'full', tool: 'hammer',
    colors: colors('#e0902e', '#c9b28a', '#5f6a58', '#6a4a34', '#4f3a30'), head: { jaw: 0.16, wide: 1.08 }, face: { eyes: '#7a4a24', eye: 0.92, brow: 1.7, mouth: 'smile' } },
  nella: { body: 'womanPeasant', tall: 0.97, broad: 1.0, skin: TAN, hairColor: '#4a2c28', hair: 'plait', hat: ['kerchief', '#d8504a'], tool: 'broom',
    colors: colors('#3f7f78', '#fbf0dc', '#5a4a48', '#8a4a3a', '#6a4434'), skirt: ['#3a7872', 0.72, '#e8c878'], apron: ['#f7e6c4', 0.5, false], face: { eyes: '#7a4a2c', lashes: true, mouth: 'grin', blush: 0.45 } },
  lise: { body: 'womanPeasant', tall: 1.03, broad: 0.92, skin: FAIR, hairColor: '#e8c98a', hair: 'long',
    colors: colors('#8a5bb4', '#f7eaf6', '#5a4a6a', '#5f3f7a', '#6a4a58'), skirt: ['#a884cc', 0.78, '#f0c860'], scarf: '#e88aa0', head: { jaw: 0.4 }, face: { eyes: '#6a5ab8', eye: 1.12, lashes: true, blush: 0.4 } },
  ivo: { body: 'manPeasant', tall: 1.06, broad: 0.9, skin: TAN, hairColor: '#a8502c', hair: 'messy',
    colors: colors('#6f8f9f', '#e8d8bc', '#8a6a4c', '#7a4a34', '#6a4c3a'), apron: ['#b8764a', 0.5, true], head: { jaw: 0.42, nose: 1.2 }, face: { eyes: '#3f8f6a', freckles: true, mouth: 'crooked', eye: 1.05, stubble: true } },

  greta: { body: 'womanPeasant', tall: 1.04, broad: 1.08, skin: TAN, hairColor: '#d8a24a', hair: 'plait', hat: ['straw', '#ecca74', '#c9483a'], tool: 'rake',
    colors: colors('#5f8f4a', '#fbeed0', '#7a5a44', '#7a5234', '#6a4a34'), skirt: ['#6a9a54', 0.6, '#4f7a40'], face: { eyes: '#4a7fb0', freckles: true, lashes: true, mouth: 'grin', blush: 0.5 } },
  hob: { body: 'manPeasant', tall: 0.93, broad: 1.02, skin: TAN, hairColor: '#6a4630', hair: 'messy', hat: ['straw', '#d8b45e', '#5f8f4a'],
    colors: colors('#c9b48a', '#f0dcb0', '#4f6a8a', '#8a5a3a', '#5a4434'), scarf: '#c9483a', head: { jaw: 0.24, cheeks: 0.6, nose: 1.4 }, face: { eyes: '#6a5030', eye: 1.05, stubble: true, mouth: 'smile', tilt: -0.6 } },
  milla: { body: 'womanPeasant', tall: 0.92, broad: 1.08, belly: 0.4, skin: BROWN, hairColor: '#3a2420', hair: 'bun', hat: ['kerchief', '#f0b43c'],
    colors: colors('#c94a44', '#fbeed0', '#5a4038', '#7a3c34', '#5f4030'), skirt: ['#a83c40', 0.72, '#f0b43c'], head: { jaw: 0.22, cheeks: 1, wide: 1.05 }, face: { eyes: '#5a3420', lashes: true, blush: 0.5, mouth: 'smile', old: true } },

  sanna: { body: 'womanRanger', tall: 1.0, broad: 0.95, skin: FAIR, hairColor: '#3f5f7a', hair: 'plait',
    colors: colors('#3f7fa0', '#e8f0ec', '#4a5a74', '#6a5a50', '#4f4440'), skirt: ['#4a8aa8', 0.5, '#e8c060'], scarf: '#f0b050', head: { jaw: 0.4 }, face: { eyes: '#e09a34', eye: 1.14, lashes: true, blush: 0.4 } },
  jorrit: { body: 'manPeasant', tall: 1.08, broad: 0.96, skin: TAN, hairColor: '#c8c0b4', hair: 'short', beard: 'full', hat: ['wool', '#3f6f8f', '#e8dcc0'], tool: 'rod',
    colors: colors('#e8dcc0', '#d8c8a4', '#4a6078', '#5a4a44', '#3f3a3c'), head: { jaw: 0.26, nose: 1.5 }, face: { eyes: '#5f8fa0', old: true, lids: 0.8, brow: 1.7 } },
  tove: { body: 'womanPeasant', tall: 0.98, broad: 1.0, skin: DARK, hairColor: '#2a2028', hair: 'curls',
    colors: colors('#b86a3a', '#e8d4b0', '#4a4048', '#5f4438', '#4a3630'), skirt: ['#6a5a6a', 0.62, '#d88a4a'], apron: ['#8a7f78', 0.46, true], face: { eyes: '#8a5a24', lashes: true, mouth: 'crooked', eye: 1.05 } },

  // The charcoal burner: soot on everything, and a hood against the drips
  rolf: { body: 'manRanger', tall: 0.98, broad: 1.02, stoop: 0.1, skin: TAN, gloves: '#2e2a30', hairColor: '#35282a', hair: 'messy', beard: 'curled', hat: ['wool', '#8a3f30', '#d8a24a'],
    colors: colors('#3f3a44', '#b8a488', '#4a3c34', '#2f2620', '#2a2224'), apron: ['#5a4434', 0.55, true], scarf: '#c9723a', head: { jaw: 0.3, cheeks: 0.3, nose: 1.6 }, face: { eyes: '#8a7a50', eye: 1.08, lids: 0.5, brow: 1.8, stubble: true, blush: 0.2 } },

  rurik: { body: 'manRanger', tall: 1.14, broad: 1.16, skin: ROSY, gloves: '#7a5a40', hairColor: '#b8502a', hair: 'messy', beard: 'full', tool: 'axe',
    colors: colors('#4f7a4a', '#c9503c', '#5a4a40', '#7a5236', '#4f3a2c'), head: { jaw: 0.18, wide: 1.05 }, face: { eyes: '#4a8a5a', brow: 1.7, eye: 0.95, mouth: 'smile', blush: 0.45 } },
  fenna: { body: 'womanRanger', tall: 0.95, broad: 0.92, skin: BROWN, hairColor: '#5a7048', hair: 'long', hat: ['floppy', '#7a6a3c', '#a8c060'],
    colors: colors('#8a8a44', '#e0d8b0', '#5a5a3c', '#6a5034', '#4f4030'), skirt: ['#6f7f44', 0.66, '#c8b45a'], head: { jaw: 0.42, nose: 1.2 }, face: { eyes: '#7ab04a', eye: 1.1, lashes: true, lids: 0.4, mouth: 'crooked' } },
  anselm: { body: 'manPeasant', tall: 1.1, broad: 0.9, stoop: 0.08, skin: DARK, hairColor: '#eeeae4', hair: 'short', beard: 'full',
    colors: colors('#4a4f78', '#e8e0d0', '#3f4460', '#8a6a3c', '#4a3c38'), skirt: ['#4a4f78', 0.84, '#c9a24a'], scarf: '#e8dcc0', head: { jaw: 0.36, chin: 0.4, nose: 1.3 }, face: { eyes: '#c08a3a', eye: 1.08, old: true, brow: 1.4, mouth: 'smile' } },
  dorte: { body: 'womanPeasant', tall: 1.02, broad: 1.1, belly: 0.3, skin: ROSY, hairColor: '#d8d0c8', hair: 'bun', hat: ['kerchief', '#7aa0c0'],
    colors: colors('#6a88a8', '#fbf4e6', '#5a5660', '#5a6a84', '#5a4840'), skirt: ['#5f7c9c', 0.74, '#f0e6d0'], apron: ['#f5efe0', 0.54, true], head: { jaw: 0.2, cheeks: 0.9, wide: 1.04 }, face: { eyes: '#5a7a90', old: true, blush: 0.6, lashes: true } },
};

for (const { people = {} } of REGIONS) {
  for (const [id, { look }] of Object.entries(people)) if (look) LOOKS[id] = look;
}
