// Where the old ring of stones stands, and what has grown there since nobody comes any more.
import { chance, noise, smooth } from './noise.js';

export const PLACE = { x: 328, z: -208 }; // a glade between the forest and the mountain in the north-east
const STONES = 15.5; // metres from the middle
const [FROM, TO] = [16, 27]; // here it slowly becomes the open land

// How much a place belongs to it, from 0 to 1, with a soft and uneven rim
export function ringAt(x, z) {
  const away = Math.hypot(x - PLACE.x, z - PLACE.z);
  if (away > TO + 6) return 0;
  return smooth((TO - away + (noise(x / 6, z / 6, 81) - 0.5) * 9) / (TO - FROM));
}
// Ferns stand in the shade of the stones and in a few groups between them.
export const ringFernsAt = (x, z) => {
  const away = Math.abs(Math.hypot(x - PLACE.x, z - PLACE.z) - STONES);
  return ringAt(x, z) * Math.max(smooth(1.15 - away / 3.4) * smooth(noise(x / 4, z / 4, 82) * 3 - 0.75), 0.5 * smooth(noise(x / 7, z / 7, 83) * 4 - 2.4));
};
// A few pale daisies, one by one
export const ringDaisiesAt = (x, z) => ringAt(x, z) * (0.05 + 0.34 * smooth(noise(x / 6, z / 6, 84) * 4 - 2.1) + 0.05 * chance(Math.round(x), Math.round(z), 85));
