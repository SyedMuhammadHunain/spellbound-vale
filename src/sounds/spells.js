// Sounds: The ten spells and the failed sign. See sound-list.js for how an entry looks, spell-sounds.js for when.
// So that each spell is known by its sound alone, each has its own body, height and way of moving:
//   fireball     warm breath of fire, low, it flutters
//   lightning    instant crack, very high, it stutters
//   telekinesis  hollow humming tones that beat slowly, they glide
//   storm        whistling wind, it swells and sinks very slowly
//   heal         pure chimes that climb
//   slash        a metal "shing", one fast stroke
//   ice          small glass bells, scattered
//   hole         very deep, it is drawn inward
//   ball         a choir-like chord that swells
//   flame        a dragon's growl, rough, and dry crackle

import { noise, tone } from '../sound-makers.js';

// What `build` makes runs through `node` before it goes on. A moving part (lfo) ends with the sound.
function through(make, node, build, lfo) {
  node.connect(make.out);
  const inner = { ...make, out: node, end: make.end };
  build(inner);
  make.end = inner.end;
  if (lfo && inner.end > make.start && inner.end < Infinity) lfo.stop(inner.end);
}
function mover(make, rate, depth, param) {
  const lfo = make.context.createOscillator();
  const amount = make.context.createGain();
  lfo.frequency.value = rate * make.rate;
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start(make.start);
  make.sources.push(lfo);
  return lfo;
}
// The loudness trembles: rate times a second, depth 0..0.5
function pulse(make, rate, depth, build) {
  const node = make.context.createGain();
  node.gain.value = 1 - depth;
  through(make, node, build, mover(make, rate, depth, node.gain));
}
// A filter that moves to and fro, around freq by depth Hz
function sway(make, { type = 'bandpass', freq, q = 1, rate, depth }, build) {
  const node = make.context.createBiquadFilter();
  node.type = type;
  node.Q.value = q;
  node.frequency.value = freq;
  through(make, node, build, mover(make, rate, depth, node.frequency));
}

const low = (freq, q) => ({ type: 'lowpass', freq, q });
const high = (freq, q) => ({ type: 'highpass', freq, q });
const band = (freq, q) => ({ type: 'bandpass', freq, q });
// Short bells one after the other: [freq, at]
const bells = (make, notes, { gain, dur, wave = 'sine', attack = 0.004 }) => {
  for (const [freq, at] of notes) tone(make, { wave, freq, at, dur, gain, attack, release: dur * 0.9 });
};
// Sharp ticks of noise at these seconds
const ticks = (make, times, { freq, gain, dur = 0.025 }) => {
  for (const at of times) noise(make, { at, dur, gain, attack: 0.001, release: dur * 0.8, filter: high(freq) });
};

const spell = (recipe, more) => ({ group: 'sounds', rank: 'always', reach: 90, near: 12, recipe, ...more });
const hum = (recipe, loud) => spell(recipe, { loop: true, loud });
const loop = (recipe, loud, reach = 90) => spell(recipe, { loop: true, loud, reach });

export default {
  'spell-no': spell((make) => {
    tone(make, { wave: 'sine', freq: [330, 310], dur: 0.16, gain: 0.5, attack: 0.03, release: 0.1 });
    tone(make, { wave: 'sine', freq: [247, 220], at: 0.15, dur: 0.26, gain: 0.5, attack: 0.03, release: 0.2 });
    noise(make, { dur: 0.3, gain: 0.08, attack: 0.05, release: 0.2, filter: low(600) });
  }, { loud: 0.45 }),

  'spell-fireball-hum': hum((make) => {
    pulse(make, 11, 0.35, (m) => noise(m, { gain: 0.6, attack: 0.1, filter: low(420, 2) }));
    tone(make, { wave: 'triangle', freq: 98, gain: 0.25, attack: 0.1 });
  }, 0.4),
  'spell-fireball-cast': spell((make) => {
    noise(make, { dur: 0.6, gain: 0.8, attack: 0.07, release: 0.4, filter: low([400, 2600]) });
    tone(make, { wave: 'triangle', freq: [150, 70], dur: 0.45, gain: 0.45, attack: 0.04, release: 0.3 });
  }, { loud: 0.8 }),
  'spell-fireball-fly': loop((make) => {
    pulse(make, 14, 0.3, (m) => noise(m, { gain: 1.3, attack: 0.08, filter: band(520, 0.8) }));
    noise(make, { gain: 0.45, attack: 0.08, filter: low(220) });
  }, 0.7),
  'spell-fireball-hit': spell((make) => {
    tone(make, { wave: 'sine', freq: [95, 36], dur: 1, gain: 0.8, attack: 0.004, release: 0.7 });
    noise(make, { dur: 1.3, gain: 0.8, attack: 0.004, release: 1.1, filter: low([2200, 110]) });
    ticks(make, [0.12, 0.21, 0.34, 0.52], { freq: 1800, gain: 0.12 });
  }, { reach: 140, near: 15, loud: 0.9 }),

  'spell-lightning-hum': hum((make) => {
    pulse(make, 47, 0.5, (m) => {
      noise(m, { gain: 0.35, attack: 0.05, filter: high(4200) });
      tone(m, { wave: 'triangle', freq: 1480, gain: 0.12, attack: 0.05 });
    });
  }, 0.3),
  'spell-lightning-cast': spell((make) => {
    ticks(make, [0, 0.035, 0.062, 0.084, 0.1, 0.114], { freq: 3200, gain: 0.55, dur: 0.018 });
    tone(make, { wave: 'triangle', freq: [900, 3600], dur: 0.16, gain: 0.25, attack: 0.002, release: 0.04 });
    tone(make, { freq: [170, 55], dur: 0.2, gain: 0.3, attack: 0.002, release: 0.15 });
  }, { loud: 0.7 }),
  'spell-lightning-hit': spell((make) => {
    noise(make, { dur: 0.14, gain: 1, attack: 0.001, release: 0.12, filter: high(1800) });
    ticks(make, [0.07, 0.12, 0.2], { freq: 2600, gain: 0.6, dur: 0.05 });
    tone(make, { wave: 'sawtooth', freq: [2400, 180], dur: 0.12, gain: 0.3, attack: 0.001, release: 0.08, filter: low(5000) });
    pulse(make, 9, 0.3, (m) => noise(m, { at: 0.08, dur: 1.2, gain: 0.45, attack: 0.05, release: 1, filter: low([700, 120]) }));
  }, { reach: 200, near: 20, loud: 0.75 }),

  'spell-telekinesis-hum': hum((make) => {
    tone(make, { freq: 220, gain: 0.3, attack: 0.1 });
    tone(make, { freq: 224, gain: 0.3, attack: 0.1 });
    tone(make, { wave: 'triangle', freq: 330, gain: 0.1, attack: 0.2 });
  }, 0.3),
  'spell-telekinesis-cast': spell((make) => {
    for (const [freq, gain] of [[180, 0.45], [271, 0.3], [362, 0.2]]) {
      tone(make, { freq: [freq, freq * 2], dur: 0.55, gain, attack: 0.16, release: 0.3 });
    }
  }, { loud: 0.65 }),
  'spell-telekinesis-loop': loop((make) => {
    pulse(make, 3.5, 0.35, (m) => {
      tone(m, { freq: 277, gain: 0.3, attack: 0.3 });
      tone(m, { freq: 415, gain: 0.18, attack: 0.3 });
      tone(m, { freq: 280, gain: 0.2, attack: 0.3 });
    });
    noise(make, { gain: 0.12, attack: 0.3, filter: band(830, 6) });
  }, 0.4),
  'spell-telekinesis-hit': spell((make) => {
    tone(make, { wave: 'triangle', freq: [620, 130], dur: 0.45, gain: 0.5, attack: 0.008, release: 0.3 });
    tone(make, { freq: [930, 195], dur: 0.4, gain: 0.25, attack: 0.008, release: 0.3 });
    noise(make, { dur: 0.35, gain: 0.35, attack: 0.03, release: 0.25, filter: band([1500, 300], 1.5) });
  }, { loud: 0.7 }),

  'spell-storm-hum': hum((make) => {
    sway(make, { freq: 620, q: 9, rate: 1.3, depth: 180 }, (m) => noise(m, { gain: 2.4, attack: 0.15 }));
  }, 0.5),
  'spell-storm-cast': spell((make) => {
    sway(make, { freq: 700, q: 3, rate: 0.9, depth: 350 }, (m) => noise(m, { dur: 2, gain: 2.2, attack: 0.8, release: 0.9 }));
    noise(make, { dur: 1.8, gain: 0.8, attack: 0.6, release: 0.9, filter: low(300) });
  }, { loud: 0.8, reach: 120 }),
  'spell-storm-loop': loop((make) => {
    sway(make, { freq: 560, q: 8, rate: 0.45, depth: 230 }, (m) => noise(m, { gain: 2.1, attack: 0.6 }));
    sway(make, { freq: 880, q: 12, rate: 0.7, depth: 260 }, (m) => noise(m, { gain: 1.7, attack: 0.9 }));
    pulse(make, 0.3, 0.3, (m) => noise(m, { gain: 0.6, attack: 0.6, filter: low(350) }));
  }, 0.75, 120),

  'spell-heal-hum': hum((make) => {
    pulse(make, 5, 0.2, (m) => {
      tone(m, { freq: 523, gain: 0.2, attack: 0.15 });
      tone(m, { freq: 784, gain: 0.14, attack: 0.15 });
    });
  }, 0.4),
  'spell-heal-cast': spell((make) => {
    bells(make, [[523, 0], [659, 0.11], [784, 0.22], [1047, 0.33]], { gain: 0.28, dur: 1.1, attack: 0.02 });
  }, { loud: 0.65 }),
  'spell-heal-hit': spell((make) => {
    bells(make, [[1047, 0.4], [1319, 0.49], [1568, 0.58], [2093, 0.67], [1568, 0.8]], { gain: 0.2, dur: 0.9 });
    noise(make, { at: 0.35, dur: 0.9, gain: 0.05, attack: 0.3, release: 0.5, filter: high(6000) });
  }, { loud: 0.7 }),

  'spell-slash-hum': hum((make) => {
    tone(make, { freq: 1760, gain: 0.1, attack: 0.1, wobble: { rate: 7, depth: 0.006 } });
    tone(make, { freq: 2637, gain: 0.06, attack: 0.1 });
    noise(make, { gain: 0.3, attack: 0.1, filter: band(3400, 5) });
  }, 0.35),
  'spell-slash-cast': spell((make) => {
    noise(make, { dur: 0.22, gain: 1.8, attack: 0.05, release: 0.12, filter: band([900, 7500], 2.5) });
    bells(make, [[2349, 0.07], [3729, 0.07], [5587, 0.07]], { gain: 0.14, dur: 0.6, wave: 'triangle' });
  }, { loud: 0.7 }),
  'spell-slash-hit': spell((make) => {
    noise(make, { dur: 0.09, gain: 1, attack: 0.001, release: 0.08, filter: band(2400, 1.2) });
    tone(make, { wave: 'triangle', freq: [1500, 420], dur: 0.2, gain: 0.35, attack: 0.002, release: 0.15 });
    bells(make, [[1865, 0.02], [2960, 0.02]], { gain: 0.14, dur: 0.45 });
  }, { loud: 0.75 }),

  'spell-ice-hum': hum((make) => {
    pulse(make, 17, 0.45, (m) => {
      tone(m, { freq: 3136, gain: 0.08, attack: 0.1 });
      tone(m, { freq: 4186, gain: 0.06, attack: 0.1 });
    });
    pulse(make, 2.3, 0.45, (m) => tone(m, { freq: 2489, gain: 0.08, attack: 0.1 }));
  }, 0.45),
  'spell-ice-cast': spell((make) => {
    bells(make, [[3520, 0], [4699, 0.045], [2794, 0.08], [5274, 0.13], [3951, 0.17], [6272, 0.23]], { gain: 0.25, dur: 0.22 });
    noise(make, { dur: 0.4, gain: 0.2, attack: 0.08, release: 0.3, filter: high(5500) });
  }, { loud: 0.7 }),
  'spell-ice-fly': loop((make) => {
    pulse(make, 21, 0.45, (m) => {
      tone(m, { freq: 2793, gain: 0.14, attack: 0.05, wobble: { rate: 9, depth: 0.02 } });
      tone(m, { freq: 3729, gain: 0.1, attack: 0.05 });
    });
    noise(make, { gain: 0.6, attack: 0.05, filter: band(6000, 4) });
  }, 0.55),
  'spell-ice-hit': spell((make) => {
    ticks(make, [0, 0.03, 0.075, 0.13, 0.2, 0.29], { freq: 2200, gain: 0.5 });
    bells(make, [[4186, 0.02], [3136, 0.09], [2349, 0.17], [1865, 0.27], [1397, 0.4]], { gain: 0.22, dur: 0.5 });
    pulse(make, 26, 0.45, (m) => tone(m, { wave: 'triangle', freq: [520, 860], at: 0.1, dur: 0.8, gain: 0.18, attack: 0.1, release: 0.4 }));
  }, { loud: 0.8, reach: 120 }),

  'spell-hole-hum': hum((make) => {
    tone(make, { freq: 65, gain: 0.5, attack: 0.2 });
    tone(make, { wave: 'triangle', freq: 131, gain: 0.25, attack: 0.2 });
  }, 0.5),
  'spell-hole-cast': spell((make) => {
    // It rises and is cut short, the other way round from a blow
    tone(make, { freq: [130, 40], dur: 1.1, gain: 0.8, attack: 0.8, release: 0.15 });
    tone(make, { wave: 'triangle', freq: [260, 82], dur: 1.1, gain: 0.35, attack: 0.85, release: 0.12 });
    noise(make, { dur: 1.1, gain: 0.45, attack: 0.95, release: 0.1, filter: low([90, 900]) });
  }, { loud: 0.85, reach: 140 }),
  'spell-hole-loop': loop((make) => {
    pulse(make, 1.6, 0.3, (m) => {
      tone(m, { freq: 52, gain: 0.45, attack: 0.5 });
      tone(m, { freq: 55, gain: 0.45, attack: 0.5 });
      tone(m, { wave: 'triangle', freq: 104, gain: 0.3, attack: 0.5 });
      tone(m, { wave: 'triangle', freq: 157, gain: 0.14, attack: 0.5 });
    });
    sway(make, { type: 'lowpass', freq: 170, q: 4, rate: 0.8, depth: 90 }, (m) => noise(m, { gain: 0.6, attack: 0.5 }));
  }, 0.55, 120),
  'spell-hole-end': spell((make) => {
    noise(make, { dur: 0.35, gain: 0.5, attack: 0.3, release: 0.03, filter: low([200, 2400]) });
    tone(make, { freq: [120, 30], at: 0.34, dur: 0.8, gain: 0.9, attack: 0.005, release: 0.6 });
    tone(make, { wave: 'triangle', freq: [220, 60], at: 0.34, dur: 0.5, gain: 0.35, attack: 0.005, release: 0.4 });
  }, { loud: 0.85, reach: 140, near: 15 }),

  'spell-ball-hum': hum((make) => {
    for (const freq of [147, 148.5, 220]) tone(make, { wave: 'sawtooth', freq, gain: 0.14, attack: 0.2, filter: low(700) });
  }, 0.4),
  'spell-ball-cast': spell((make) => {
    // A chord of voices that swells for as long as the ball grows
    for (const freq of [147, 185, 220, 294]) {
      for (const [times, gain] of [[1, 0.16], [1.006, 0.14]]) {
        tone(make, { wave: 'sawtooth', freq: freq * times, dur: 1.5, gain, attack: 0.85, release: 0.5, filter: low([350, 1700]), wobble: { rate: 5.2, depth: 0.006 } });
      }
    }
  }, { loud: 0.75 }),
  'spell-ball-fly': loop((make) => {
    sway(make, { freq: 600, q: 2.5, rate: 2.2, depth: 300 }, (m) => {
      for (const freq of [98, 99.3, 147, 196.8]) tone(m, { wave: 'sawtooth', freq, gain: 0.3, attack: 0.2 });
    });
    tone(make, { freq: 73, gain: 0.3, attack: 0.2 });
  }, 0.75, 120),
  'spell-ball-hit': spell((make) => {
    tone(make, { wave: 'sawtooth', freq: [392, 98], dur: 0.35, gain: 0.45, attack: 0.02, release: 0.2, filter: low([2400, 300], 5) });
    noise(make, { dur: 0.3, gain: 0.4, attack: 0.02, release: 0.2, filter: band([1100, 250], 3) });
  }, { loud: 0.65, reach: 120 }),
  'spell-ball-end': spell((make) => {
    // A ring of light that fades: bell tones of the same chord
    for (const [freq, gain] of [[294, 0.35], [440, 0.25], [587, 0.2], [881, 0.12]]) {
      tone(make, { freq, dur: 2.2, gain, attack: 0.02, release: 2, wobble: { rate: 4, depth: 0.004 } });
    }
  }, { loud: 0.7, reach: 180, near: 30 }),

  'spell-flame-hum': hum((make) => {
    pulse(make, 26, 0.45, (m) => tone(m, { wave: 'sawtooth', freq: 62, gain: 0.45, attack: 0.15, filter: low(420, 3) }));
    noise(make, { gain: 0.12, attack: 0.2, filter: band(2600, 2) });
  }, 0.45),
  'spell-flame-cast': spell((make) => {
    // The dragon's roar: a rough throat that opens and closes
    sway(make, { type: 'lowpass', freq: 620, q: 4, rate: 0.7, depth: 260 }, (m) => {
      pulse(m, 31, 0.45, (p) => {
        tone(p, { wave: 'sawtooth', freq: [105, 68], dur: 1.5, gain: 0.9, attack: 0.18, release: 0.7 });
        tone(p, { wave: 'sawtooth', freq: [158, 101], dur: 1.4, gain: 0.5, attack: 0.22, release: 0.7 });
        tone(p, { wave: 'sawtooth', freq: [53, 36], dur: 1.5, gain: 0.7, attack: 0.18, release: 0.7 });
        noise(p, { dur: 1.4, gain: 0.15, attack: 0.15, release: 0.8 });
      });
    });
    noise(make, { dur: 1.6, gain: 0.06, attack: 0.3, release: 1, filter: high(3000) });
  }, { loud: 0.55, reach: 140 }),
  'spell-flame-fly': loop((make) => {
    pulse(make, 1.5, 0.3, (m) => {
      pulse(m, 28, 0.4, (p) => tone(p, { wave: 'sawtooth', freq: 74, gain: 0.6, attack: 0.15, filter: band(330, 1.2) }));
      noise(m, { gain: 0.4, attack: 0.15, filter: band(2200, 1) });
    });
  }, 0.75, 120),
  'spell-flame-hit': spell((make) => {
    noise(make, { dur: 0.5, gain: 0.7, attack: 0.04, release: 0.35, filter: band([350, 1400], 1) });
    pulse(make, 33, 0.45, (m) => tone(m, { wave: 'sawtooth', freq: [90, 55], dur: 0.45, gain: 0.45, attack: 0.02, release: 0.3, filter: low(500) }));
    ticks(make, [0.08, 0.17, 0.23, 0.37], { freq: 2800, gain: 0.25 });
  }, { loud: 0.65 }),
  // The black fire that is left: dry, uneven crackle over a low breath
  'spell-flame-loop': loop((make) => {
    for (const [rate, freq] of [[7.3, 2600], [11.9, 3900]]) {
      pulse(make, rate, 0.5, (m) => pulse(m, rate * 0.37, 0.5, (p) => noise(p, { gain: 1.3, attack: 0.3, filter: band(freq, 3) })));
    }
    pulse(make, 0.8, 0.35, (m) => noise(m, { gain: 0.3, attack: 0.3, filter: low(180) }));
  }, 0.55, 60),
};
