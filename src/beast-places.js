// Where what stands in the southern hills. Only numbers: the region's own file hands the floors to the ground, and
// beast-buildings.js and the fights take their places from here.
export const BEAST_LAND = { x: 340, z: 210, r: 75 };

// The three level floors that are cut into the slope, each 32 m wide. edge: metres in which it runs out into the hill.
export const FLOORS = {
  camp: { x: 370, z: 180, r: 16, edge: 10 },
  grove: { x: 300, z: 200, r: 16, edge: 10 },
  court: { x: 322, z: 237, r: 16, edge: 10 },
};

export const GATE = { x: 350, z: 150 }; // the way up from the north
export const COLD_FIRE = { x: 376, z: 189 }; // by the tents; one of the secrets is found here

// Where each trial is fought, and where she stands up again after a fall. The palace takes the far side of the court.
export const ARENAS = {
  camp: { x: 368, z: 177, radius: 11, standAt: { x: 368, z: 164 } },
  grove: { x: 300, z: 200, radius: 11.5, standAt: { x: 300, z: 185 } },
  court: { x: 322, z: 232, radius: 11, standAt: { x: 322, z: 219 } },
};

// The palace: its doors look to -z, down into the court. The drum stands beside the doors.
export const PALACE = { x: 322, z: 248, wide: 20 };
export const DOORS = { x: 322, z: 245.5 };
export const SUN_DRUM = { x: 331, z: 243 };
