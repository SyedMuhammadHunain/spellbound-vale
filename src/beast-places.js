// Where what stands in the southern hills. Only numbers: the region's own file hands the floors to the ground, and
// beast-buildings.js and the fights take their places from here.
import region from './region-beast-people.js';

export const BEAST_LAND = { x: 340, z: 210, r: 75 };

// The three level floors cut into the slope, each 32 m wide: the discs of the region's data.
const [camp, grove, court] = region.level;
export const FLOORS = { camp, grove, court };

export const GATE = { x: 350, z: 150 }; // the way up from the north
export const COLD_FIRE = { x: 376, z: 189 }; // by the tents; one of the secrets is found here

// Where each trial is fought, and where she stands up again after a fall. The palace takes the far side of the court.
export const ARENAS = {
  camp: { x: 368, z: 177, radius: 11, standAt: { x: 368, z: 164 } },
  grove: { x: 300, z: 200, radius: 11.5, standAt: { x: 300, z: 185 } },
  court: { x: 338, z: 232, radius: 11, standAt: { x: 338, z: 219 }, stones: [{ x: 332.5, z: 232, r: 0.8 }, { x: 343.5, z: 232, r: 0.8 }, { x: 334.5, z: 238.5, r: 0.8 }, { x: 341.5, z: 238.5, r: 0.8 }] }, // stones: its columns
};

// The palace: its doors look to -z, down into the court. The drum stands beside the doors.
export const PALACE = { x: 338, z: 248, wide: 20 };
export const DOORS = { x: 338, z: 245.5 };
export const SUN_DRUM = { x: 347.5, z: 241 };
