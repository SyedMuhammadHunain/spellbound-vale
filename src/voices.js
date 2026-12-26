// Who is heard when: the babble along the letters of the shown words, and the small sounds without words.
// How each voice sounds is in sounds/people.js. No graphics here.
import { HINT } from './demon-rani-words.js';
import { speakerOf, VOICES } from './sounds/people.js';

const AHEAD = 0.12; // seconds: what comes so soon is handed to the sound
const RESTS = { ',': 0.18, ';': 0.2, ':': 0.2, '—': 0.2, '–': 0.2, '.': 0.32, '!': 0.32, '?': 0.32, '…': 0.45 };
const MOODS = {
  glad: { pitch: 1.07, pace: 1.08, swing: 1.4, loud: 1, shake: 0 },
  sad: { pitch: 0.92, pace: 0.82, swing: 0.5, loud: 0.75, shake: 0 },
  afraid: { pitch: 1.14, pace: 1.22, swing: 1, loud: 0.9, shake: 0.06 },
  calm: { pitch: 1, pace: 1, swing: 1, loud: 1, shake: 0 },
};
const FEELS = { happy: 'glad', sad: 'sad', afraid: 'afraid' };
const STARTS = { glad: ['laugh', 0.6], sad: ['sigh', 0.8], calm: ['hm', 0.4] }; // before the first words of a talk
// Lines of a fight that tell the player something and are not said by anybody
const TOLD = [HINT.diamonds, HINT.cut, 'From every hill the wolves howl'];
const FAST = 18; // metres a second: from there flying is fun
const AGAIN = { hm: 12, sigh: 9, scream: 0.7, cheer: 4, hurt: 0.8, dance: 6, flight: 30 }; // seconds

// The syllables of a text: [{ t, vowel, pitch, loud }], t in seconds from its beginning
export function babble(text, voice, mood = 'calm') {
  const { pitch, pace, swing, loud, shake } = MOODS[mood] ?? MOODS.calm;
  const speed = voice.pace * pace;
  const plan = [];
  let sentence = [];
  let t = 0;
  const end = (stop) => {
    const last = sentence.length - 1;
    sentence.forEach((one, i) => {
      // Downwards through a sentence, and each word begins a little higher
      let tune = 1.07 - (0.13 * i) / (last || 1) + (one.isFirst ? 0.04 : -0.02);
      if (stop === '?' && i >= last - 1) tune = i === last ? 1.36 : 1.16;
      else if (stop === '!') tune = tune * 1.1 + (i === last ? 0.12 : 0);
      else if (stop === '.' && i === last) tune *= 0.93;
      const shaken = shake && (plan.length % 2 ? -shake : shake);
      plan.push({ t: one.t, vowel: one.vowel, pitch: pitch * (1 + (tune - 1) * swing + shaken), loud: loud * (stop === '!' ? 1.25 : 1) });
    });
    sentence = [];
  };
  for (const [all, word] of text.matchAll(/(\p{L}[\p{L}’']*)|\.{3}|[.!?…,;:—–]/gu)) {
    if (word) {
      const groups = [...word.toLowerCase().matchAll(/[aeiouy]+/g)];
      if (groups.length > 1 && /[^aeiouy]e$/i.test(word)) groups.pop(); // a silent e
      if (groups.length === 0) groups.push(['u', 'u']);
      groups.forEach((group, i) => {
        const at = (group.index ?? 0) / speed;
        sentence.push({ t: t + at, vowel: group[0][0] === 'y' ? 'i' : group[0][0], isFirst: i === 0 });
      });
      t += (word.length + 1) / speed;
    } else {
      const stop = all === '...' ? '…' : all;
      t += RESTS[stop] * Math.min(1.6, 18 / voice.pace);
      if ('.!?…'.includes(stop)) end(stop);
    }
  }
  end('');
  return plan;
}

// shown(): { id, text } of the parchment or null. people: see people.js. girl(): see girl.js. player: see player.js
export function createVoices({ sound, shown = () => null, people = { list: [], by: {} }, girl = () => null, player = null, random = Math.random }) {
  let line = null; // { kind: 'talk' or 'line', id, plan, next, start, at, handles }
  let heardKey = null; // of the parchment
  const seen = new WeakMap(); // what each did when last looked
  const watched = new Map();
  const last = {};
  let casts = 3; // since her last sound at a spell, this one counted
  let reaction = null;
  let wasFast = false;

  const may = (what) => {
    if (sound.now - (last[what] ?? -Infinity) < AGAIN[what]) return false;
    last[what] = sound.now;
    return true;
  };

  function quiet() {
    for (const handle of line?.handles ?? []) handle.stop(0.03);
    line = null;
  }
  // seconds: how long the words stand; the babble is hurried to fit
  function say(kind, id, text, { mood, at = null, seconds = Infinity, after = 0 } = {}) {
    quiet();
    const plan = babble(text, VOICES[id], mood);
    const hurry = Math.min(1, (seconds + 0.4) / ((plan.at(-1)?.t ?? 0) + 0.2));
    for (const one of plan) one.t *= hurry;
    line = { kind, id, plan, next: 0, start: sound.now + after, at, handles: [] };
  }
  function speakOn() {
    if (!line) return;
    const { id, plan, at, start } = line;
    while (line.next < plan.length && start + plan[line.next].t <= sound.now + AHEAD) {
      const { t, vowel, pitch, loud } = plan[line.next++];
      const delay = start + t - sound.now;
      if (delay < -0.3) continue; // too late, as after a hidden page
      const handle = sound.play(`voice-${id}-${vowel}`, { at, pitch, loud: Math.min(1, loud * 0.8), delay: Math.max(0, delay), merge: false });
      if (handle) line.handles.push(handle);
    }
    line.handles = line.handles.filter((handle) => handle.isOn);
  }

  const headOf = (person) => ({ x: person.x, y: (person.y ?? 0) + 1.5, z: person.z });

  // The parchment: new words are babbled, gone words are quiet
  function follow() {
    const words = shown();
    const key = words?.id ? `${words.id}|${words.text}` : null;
    if (key === heardKey) return;
    const isNew = !heardKey?.startsWith(`${words?.id}|`);
    heardKey = key;
    if (line?.kind === 'talk') quiet();
    const id = key && speakerOf(words.id);
    if (!VOICES[id]) return;
    const person = people.by[words.id];
    const mood = FEELS[person?.feels] ?? 'calm';
    const at = person ? headOf(person) : null;
    const [small, seconds] = isNew ? STARTS[mood] ?? STARTS.calm : [null, 0];
    if (small) sound.play(`voice-${id}-${small}`, { at });
    say('talk', id, words.text, { mood, at, after: seconds });
  }

  // Who newly does something: now is what it does, at where it is
  function changed(thing, now) {
    const before = seen.get(thing);
    seen.set(thing, now);
    return before !== undefined && before !== now ? now : null;
  }

  function watchPeople() {
    const cheering = [];
    for (const person of people.list) {
      const now = changed(person, !person.isNear || person.isInside ? '' : person.mode === 'flee' ? 'flee' : person.gesture ?? '');
      if (!now || person.mode === 'talk') continue;
      const id = VOICES[person.id] ? person.id : null;
      if (now === 'cheer') cheering.push({ person, id });
      else if (!id) continue;
      else if (now === 'flee' && may('scream')) sound.play(`voice-${id}-scream`, { at: headOf(person), loud: 0.7 });
      else if (now === 'think') {
        const what = person.mood === 'sad' ? 'sigh' : 'hm';
        if (may(what)) sound.play(`voice-${id}-${what}`, { at: headOf(person), loud: 0.7 });
      }
    }
    cheer(cheering.map(({ person, id }) => ({ at: headOf(person), id })));
  }

  function cheer(those) {
    if (those.length === 0 || !may('cheer')) return;
    const [{ at, id }] = those;
    if (those.length > 2) sound.play('crowd-cheer', { at });
    else if (id) sound.play(`voice-${id}-cheer`, { at });
  }

  function watchGoblins() {
    for (const goblins of watched.values()) {
      const cheering = [];
      for (const goblin of goblins) {
        const now = changed(goblin, goblin.state);
        if (now === 'cheering') cheering.push({ at: goblin.at, id: 'goblin' });
        else if ((now === 'scatter' || now === 'hiding') && may('scream')) sound.play('voice-goblin-scream', { at: goblin.at, pitch: 0.9 + random() * 0.25 });
      }
      cheer(cheering);
    }
  }

  function watchGirl() {
    const now = girl()?.reactions.now.name ?? null;
    if (now !== reaction && (now === 'dance' || now === 'kneel') && may('dance')) sound.play('girl-laugh', { delay: now === 'kneel' ? 1.7 : 0.2 });
    reaction = now;
    const isFast = Boolean(player) && player.flightMode !== 'walk' && player.velocity.length() > (wasFast ? FAST - 4 : FAST);
    if (isFast && !wasFast && may('flight')) sound.play('girl-laugh', { delay: 0.6 });
    wasFast = isFast;
  }

  return {
    get speaking() { return Boolean(line) && (line.next < line.plan.length || line.handles.length > 0); },

    // A line of a great fight, in the words at the bottom. No text: it has been skipped, or the fight is over.
    speak(boss, text, seconds) {
      if (!text) {
        if (line?.kind === 'line') quiet();
        return;
      }
      const id = speakerOf(boss);
      if (!VOICES[id] || VOICES[id].silent || TOLD.some((told) => text.startsWith(told))) return;
      const mood = /\p{Lu}{3}/u.test(text) ? 'afraid' : /\.\.\./.test(text) ? 'sad' : 'calm';
      say('line', id, text, { mood, seconds });
    },

    // Every other line at the bottom; only a few of them are somebody's words
    heard(text, seconds) {
      const id = text.startsWith('Snib: ') ? 'goblin-king-snib' : Object.keys(VOICES).find((one) => VOICES[one].says?.includes(text));
      if (id) say('line', id, text.replace(/^Snib: /, ''), { seconds, mood: /\p{Lu}{3}/u.test(text) ? 'afraid' : 'calm' });
    },

    quiet,

    // She casts: a small sound, at most at every third time
    cast() {
      casts++;
      if (casts < 3 || random() > 0.75) return;
      if (sound.play(random() < 0.65 ? 'girl-ha' : 'girl-breath')) casts = 0;
    },
    hurt() {
      if (may('hurt')) sound.play('girl-hurt');
    },

    // Others who can be heard, such as the goblins: a list of { state, at }
    watch(name, list) { watched.set(name, list); },

    // Once for each picture. isOpen: the book is open
    update({ isOpen = false } = {}) {
      if (isOpen) return quiet();
      follow();
      watchPeople();
      watchGoblins();
      watchGirl();
      speakOn();
    },
  };
}
