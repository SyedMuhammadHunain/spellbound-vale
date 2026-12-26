// Sounds: book, menu and story chimes. See sound-list.js for how an entry looks.
// One family for all of them: paper, wood and small bells, all soft, all made in code.

// A small bell: its tone, and a fainter, shorter one above it
const bell = (freq, at, dur, gain) => [
  { wave: 'sine', freq, at, dur, gain, attack: 0.008, release: dur - 0.02 },
  { wave: 'sine', freq: freq * 2.76, at, dur: dur * 0.45, gain: gain * 0.2, attack: 0.005, release: dur * 0.45 - 0.01 },
];
// A tap on wood
const wood = (freq, at, gain) => [
  { wave: 'sine', freq: [freq, freq * 0.82], at, dur: 0.1, gain, attack: 0.004, release: 0.09 },
  { wave: 'noise', at, dur: 0.035, gain: gain * 0.8, attack: 0.003, release: 0.03, filter: { type: 'bandpass', freq: freq * 3.5, q: 2.5 } },
];
// A rustle of paper, its colour sliding from one pitch to another
const paper = (at, dur, gain, from, to) => [
  { wave: 'noise', at, dur, gain, attack: dur * 0.35, release: dur * 0.6, filter: { type: 'bandpass', freq: [from, to], q: 0.8 } },
];

const sound = (loud, ...layers) => ({ group: 'sounds', ui: true, loud, vary: 0.015, recipe: layers.flat() });
const story = (loud, ...layers) => ({ ...sound(loud, ...layers), rank: 'big' });

export default {
  // The example of a sound made in code: a small bright chime of three notes.
  chime: {
    group: 'sounds', loud: 0.5, ui: true,
    recipe: [
      { wave: 'sine', freq: 880, dur: 0.7, gain: 0.5, release: 0.6 },
      { wave: 'sine', freq: 1318.5, at: 0.09, dur: 0.8, gain: 0.4, release: 0.7 },
      { wave: 'triangle', freq: 1760, at: 0.18, dur: 0.9, gain: 0.2, release: 0.8 },
      { wave: 'noise', dur: 0.05, gain: 0.15, filter: { type: 'highpass', freq: 5000 } },
    ],
  },

  // The buttons
  'ui-start': sound(0.6, wood(300, 0, 0.5), bell(784, 0.05, 0.6, 0.25), bell(1175, 0.13, 0.6, 0.2)),
  'ui-button': sound(0.6, wood(360, 0, 0.55), wood(270, 0.07, 0.3)),
  'ui-ribbon': sound(0.5, paper(0, 0.11, 0.5, 2600, 4200), wood(520, 0.02, 0.25)),
  'ui-follow': sound(0.55, wood(440, 0, 0.4), bell(1047, 0.04, 0.4, 0.22)),
  'ui-again': sound(0.6, wood(220, 0, 0.55), wood(220, 0.12, 0.4)),
  'ui-light': sound(0.45, bell(1568, 0, 0.5, 0.25), bell(2093, 0.06, 0.45, 0.15)),
  // Choices and sliders
  'ui-switch': sound(0.55, wood(480, 0, 0.45), wood(640, 0.055, 0.35)),
  'ui-slider': sound(0.3, wood(700, 0, 0.4)),
  // The book
  'ui-page': sound(0.55, paper(0, 0.28, 0.55, 900, 3600), paper(0.2, 0.22, 0.35, 3000, 1400), wood(180, 0.38, 0.12)),
  'ui-open': sound(0.6, wood(130, 0, 0.45), paper(0.04, 0.45, 0.4, 500, 2400), bell(523, 0.2, 0.9, 0.18), bell(784, 0.3, 0.8, 0.12)),
  'ui-close': sound(0.6, paper(0, 0.2, 0.4, 2200, 600), wood(110, 0.14, 0.6)),
  'ui-spell': sound(0.5, paper(0, 0.07, 0.25, 3000, 5000), bell(1319, 0.02, 0.45, 0.3)),

  // The story
  'story-spell': story(0.7, bell(523, 0, 1.2, 0.25), bell(659, 0.14, 1.2, 0.25), bell(784, 0.28, 1.2, 0.25), bell(1047, 0.42, 1.6, 0.3), paper(0.3, 0.9, 0.1, 3000, 7000)),
  'story-quest': story(0.65, paper(0, 0.25, 0.35, 1200, 3000), bell(587, 0.12, 0.9, 0.3), bell(880, 0.32, 1.1, 0.3)),
  'story-step': story(0.6, wood(330, 0, 0.35), bell(988, 0.06, 0.8, 0.3)),
  'story-done': story(0.7, wood(262, 0, 0.3), bell(587, 0.04, 0.8, 0.22), bell(740, 0.16, 0.8, 0.22), bell(880, 0.28, 0.8, 0.22), bell(1175, 0.5, 1.6, 0.3)),
  'story-secret': story(0.6, paper(0, 0.4, 0.3, 700, 2200), bell(740, 0.2, 1.1, 0.25), bell(622, 0.45, 1.1, 0.22), bell(932, 0.72, 1.5, 0.22)),
  'story-colour': story(0.55, bell(1175, 0, 0.6, 0.22), bell(1480, 0.08, 0.6, 0.2), bell(1760, 0.16, 0.9, 0.2), bell(2349, 0.24, 1, 0.1)),
  'story-gift': story(0.65, wood(196, 0, 0.4), paper(0.03, 0.2, 0.25, 800, 2400), bell(659, 0.18, 1, 0.25), bell(988, 0.3, 1, 0.22), bell(1319, 0.42, 1.4, 0.22)),
};
