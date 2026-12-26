// Sounds: book, menu and story chimes. See sound-list.js for how an entry looks.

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
};
