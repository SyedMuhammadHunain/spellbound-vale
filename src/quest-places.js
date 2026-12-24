// Places of the story that belong to other parts of the world. Each is one value, to be set here only.
import { PLACE } from './far-shape.js';
import { PLACE as OLD_RING } from './ring-place.js';

export const RING = { ...OLD_RING, r: 14 }; // the old ring of stones, where the creatures wake
export const FOREST = { x: 196, z: -246, r: 16 }; // where the great forest begins
// Where the one behind the mountains stands, seen from everywhere: a direction, and how far up
export const BEHIND = { x: PLACE.way.x, y: 0.2, z: PLACE.way.z };
