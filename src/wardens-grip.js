// Warden's Grip, what Orrud leaves her: with telekinesis (3) she lifts great stones and boulders whole.
const GREAT = 8; // metres: stones smaller than this come up in one piece

export default function gift(kit) {
  kit.spells.grip = GREAT;
  return {};
}
