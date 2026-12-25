// The places of the story in the great forest where no tree or stone may stand, so that they can be seen and walked.
import { FLAMES, GLADE, HOLLOW, WAY } from './dark-places.js';
import { DEER_PATH } from './white-deer.js';

// [x, z, how far around]
const ROUND = [[HOLLOW.x, HOLLOW.z, HOLLOW.r + 4], ...Object.values(FLAMES).map(({ x, z }) => [x, z, 5]), [GLADE.x, GLADE.z, GLADE.r * 0.7]];
// Lines that are walked: the points of each, and how far to each side. The first one is Rolf's, out of his tree.
const WALKED = [[[HOLLOW, ...WAY.slice(1)], 1.8], [WAY, 1.8], [DEER_PATH, 1.2]]; // the last one is the white deer’s

function besideLine(x, z, a, b) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const share = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(a.x + dx * share - x, a.z + dz * share - z);
}

// room: how much the thing needs around it
export const isKeptClear = (x, z, room = 0) => ROUND.some(([px, pz, far]) => Math.hypot(px - x, pz - z) < far + room)
  || WALKED.some(([points, wide]) => points.slice(1).some((b, i) => besideLine(x, z, points[i], b) < wide + room));
