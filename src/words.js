// Every word on the screen, in one place.

const CLICK = 'Click or press Space';

export const SPELL_WORDS = {
  fireball: { name: 'Fireball', sign: 'Open hand', about: 'Flies, bursts and burns.',
    hints: { camera: 'Show your open hand', keys: CLICK } },
  lightning: { name: 'Lightning', sign: 'Victory sign', about: 'Falls from the sky where you look.',
    hints: { camera: 'Make a victory sign', keys: CLICK } },
  telekinesis: { name: 'Telekinesis', sign: 'Fist, then open', about: 'Lifts a thing. Let go to throw it.',
    hints: { camera: 'Make a fist, then open it', keys: 'Hold the button, then let go' } },
  storm: { name: 'Storm', sign: 'One finger up', about: 'A whirlwind that takes all with it.',
    hints: { camera: 'Point one finger up', keys: CLICK } },
  heal: { name: 'Heal', sign: 'Thumb up', about: 'Mends what is broken, or grows a tree.',
    hints: { camera: 'Hold your thumb up', keys: CLICK } },
  slash: { name: 'Slash', sign: 'Pinch, pull, let go', about: 'Cuts all that is on your line.',
    hints: { camera: 'Pinch, pull a line, then let go', keys: 'Hold, draw a line, then let go' } },
  ice: { name: 'Ice', sign: 'Thumb and two fingers', about: 'Freezes all. The next hit breaks it.',
    hints: { camera: 'Hold up thumb, first and little finger', keys: CLICK } },
  hole: { name: 'Black Hole', sign: 'Thumb down', about: 'Pulls all in, and lets nothing out.',
    hints: { camera: 'Hold your thumb down', keys: CLICK } },
  ball: { name: 'Purple Ball', sign: 'After 9: open hand', about: 'Grows, then flies through everything.',
    hints: { camera: 'Show your open hand', keys: CLICK } },
  flame: { name: 'Black Flame', sign: 'Three fingers up', about: 'A dragon of fire that no water ends.',
    hints: { camera: 'Hold up first, middle and ring finger', keys: CLICK } },
};

export const REWARD = 'The black flame is yours now. Press 0.';

export const HINTS = {
  drawing: { camera: 'Pull your hand, then open your fingers', keys: 'Pull, then let go' },
  holding: { camera: 'Open your hand to throw it', keys: 'Aim, then let go' },
  growing: 'Aim, the ball is about to fly',
  mouseFree: 'The mouse is free. Click to play.',
  noHand: 'Bring your hand in front of the camera',
  soundOff: 'Sound off. M: on again',
  soundOn: 'Sound on',
  slow: 'Slow walk. C: back',
  normal: 'Easy run',
  cameraStarts: 'The camera is starting...',
  cameraReady: 'Ready! Show your open hand to the camera.',
  cameraDenied: 'The camera is not allowed. Use click or Space for magic.',
  cameraFailed: 'The camera did not start. Use click or Space for magic.',
};

export const FIGHT = {
  wake: 'E: lay your hand on the stone',
  wakes: 'The old ring wakes!',
  won: 'Quiet again. The stone waits for you.',
  wonAll: 'You have beaten all that slept here!',
  left: 'They go back to sleep.',
  busy: 'Not now. First come out of this fight.',
  fallen: 'You stand up again in a moment',
  noFly: 'You cannot fly in here.',
};

export const RAJA = {
  name: 'The Demon Raja',
  lines: ['You have walked a long way to kneel.', 'My night has no morning, little witch.'],
  again: 'Again? Good. I was not tired.',
  laughs: 'Ha ha ha! Good! Then see me without my walls.',
  falls: 'The morning... so it found me.',
};

// What the line says after the keys for time and weather
export const SKY_NAMES = {
  morning: 'Morning', day: 'Day', evening: 'Evening', night: 'Night',
  clear: 'Clear sky', rain: 'Rain', storm: 'Thunderstorm', snow: 'Snow', fog: 'Fog',
};

export const BOOK = {
  title: 'Spellbound Vale',
  lead: 'Your hand, your magic.',
  pages: { play: 'Play', quests: 'Quests', spells: 'Spells', controls: 'Controls', settings: 'Settings' },
  withCamera: 'Play with camera',
  withoutCamera: 'Play with mouse and keyboard',
  goOn: 'Continue',
  waits: 'The world stands still and waits for you.',
  private: 'The camera picture never leaves your computer.',
  handOrKeys: 'Show the sign to the camera. Or choose a spell with its key, then click or press Space.',
  slashSteps: ['1. Pinch', '2. Pull', '3. Let go'],
  // [title, [keys, text]...]
  controls: {
    ground: ['On foot', [
      ['W A S D', 'Run'], ['Shift', 'Run fast; hold it for more'], ['C', 'Slow walk, and back'], ['Q', 'Leap out of the way'],
    ]],
    air: ['In the air', [
      ['F', 'Fly, then the broom, then land'], ['W', 'Go where you look'], ['Shift', 'Faster'],
    ]],
    magic: ['Magic', [
      ['1 – 9 0', 'Choose a spell, or turn the mouse wheel'], ['Click Space', 'Cast it'], ['Tab', 'Free the mouse to pick a spell'],
    ]],
    world: ['The world', [
      ['E', 'Talk, or touch what is near you'], ['V', 'See through her eyes, or from behind'], ['T', 'Next time of day'], ['G', 'Next weather'], ['Esc', 'Open and close this book'], ['M', 'All sound off and on'],
    ]],
  },
  settings: {
    graphics: { name: 'Graphics', choices: { low: 'Low', medium: 'Medium', high: 'High' }, about: 'Low and Medium are for slower computers.' },
    mouse: { name: 'Mouse speed', least: 'Slow', most: 'Fast' },
    camera: { name: 'Camera', choices: { on: 'On', off: 'Off' }, about: 'Cast spells with your hand.' },
    view: { name: 'View', choices: { eyes: 'Her eyes', behind: 'From behind' }, about: 'V changes it for a moment.' },
    calm: { name: 'Less movement', choices: { on: 'On', off: 'Off' }, about: 'Calm pages, icons and camera.' },
    guide: { name: 'Golden light', choices: { on: 'On', off: 'Off' }, about: 'It stands where the story goes on.' },
    sound: { name: 'Sound on', choices: { on: 'On', off: 'Off' }, about: 'M turns it off and on.', music: 'Music', sounds: 'Sounds', voices: 'Voices' },
    reset: 'Set all back',
  },
};
