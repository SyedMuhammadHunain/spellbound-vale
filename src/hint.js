// Chooses the one line at the bottom of the screen. No graphics here, so it is easy to test.
import { SPELLS } from './gestures.js';

const SHOW_TIME = 4; // seconds the hint of a spell stays
const MISSING_TIME = 5; // without a hand, before the game asks for it
const ASK_TIME = 6;

const DRAWING = { camera: 'Haath kheencho, phir ungliyan kholo', keys: 'Kheencho, phir chhoro' };
const HOLDING = { camera: 'Haath kholo to cheez phenki jayegi', keys: 'Nishana lagao, phir chhoro' };
const GROWING = 'Nishana lagao, gola chhootne wala hai';
const MOUSE_FREE = 'Mouse azad hai. Khelne ke liye click karo.';
const NO_HAND = 'Haath camera ke saamne lao';

// What the line says after the keys for time and weather
export const SKY_NAMES = {
  morning: 'Subah', day: 'Din', evening: 'Shaam', night: 'Raat',
  clear: 'Saaf mausam', rain: 'Baarish', storm: 'Toofani baarish', snow: 'Barf', fog: 'Dhund',
};

export function createHint() {
  let message = null; // what the game has to say: { text, seconds, until }
  let shownFor = null; // the spell and the way of playing the hint was last shown for
  let hintUntil = 0;
  let handSeenAt = null; // null: not asked for yet since the camera started

  return {
    // The time runs from the next picture on.
    say(text, seconds) { message = { text, seconds, until: null }; },

    // Returns the line to show now, or ''.
    at({ now, selected, isHolding, isDrawing, isGrowing = false, isMouseFree, hasCamera, seesHand }) {
      const way = hasCamera ? 'camera' : 'keys';
      if (shownFor !== selected + way) {
        shownFor = selected + way;
        hintUntil = now + SHOW_TIME;
      }
      if (!hasCamera || seesHand) handSeenAt = now;
      const missing = now - (handSeenAt ??= now);

      if (message) {
        message.until ??= now + message.seconds;
        if (now < message.until) return message.text;
        message = null;
      }
      if (isDrawing) return DRAWING[way];
      if (isHolding) return HOLDING[way];
      if (isGrowing) return GROWING; // the purple ball
      const spellHint = now < hintUntil ? SPELLS[selected].hints[way] : '';
      if (isMouseFree && !(spellHint && seesHand)) return MOUSE_FREE;
      if (missing > MISSING_TIME && missing < MISSING_TIME + ASK_TIME) return NO_HAND;
      return spellHint;
    },
  };
}
