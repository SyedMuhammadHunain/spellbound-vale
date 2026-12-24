// Chooses the one line at the bottom of the screen. No graphics here, so it is easy to test.
import { SPELLS } from './gestures.js';
import { HINTS } from './words.js';

const SHOW_TIME = 4; // seconds the hint of a spell stays
const MISSING_TIME = 5; // without a hand, before the game asks for it
const ASK_TIME = 6;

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
      if (isDrawing) return HINTS.drawing[way];
      if (isHolding) return HINTS.holding[way];
      if (isGrowing) return HINTS.growing; // the purple ball
      const spellHint = now < hintUntil ? SPELLS[selected].hints[way] : '';
      if (isMouseFree && !(spellHint && seesHand)) return HINTS.mouseFree;
      if (missing > MISSING_TIME && missing < MISSING_TIME + ASK_TIME) return HINTS.noHand;
      return spellHint;
    },
  };
}
