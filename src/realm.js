// Another place than the land, for a while: the island of the Demon Rani. The whole land is put away (its ground,
// drawing, buildings, sleepers, weather and time), another floor comes, and afterwards all is as it was.
//
// A region reaches it as kit.realm (see region-loader.js):
//
//   realm.enter(floor, visit) → false when she is away already or a fight is on the land
//     floor: { middle: Vector3, floorAt(x, z) → height, safeNear?(x, z, out) → a place to stand,
//              radius?, bites? }          // createIsle() of isle.js is one. When radius or bites change,
//                                         // what one stands on is made again by itself.
//     visit: { standAt?,                  // where she arrives; else floor.safeNear south of the middle
//              keep?: [Object3D],         // objects of the visitor that were in the scene already, so that
//                                         // they stay seen. All that is added afterwards is seen anyway.
//              onFall?() }                // she fell FAR under the floor and was put back
//   realm.leave()                         // back to where she was, on foot
//   realm.isAway
//   realm.setPull(on, high = 16)          // the world upside down: loose things and she rise, to `high` metres
//                                         // over the floor at most. Off: all comes down, she lands softly.
//
// While she is away: world.structures holds only what was put into it here (statues, stones: push structures as
// sleepers do); they are forgotten at leave(). regions.update, hear and the key E go on; no region comes or goes.
// Time of day, weather, people, parrots, quests on the screen, plants and fields stand still and are not touched.
// Spells and the fight go on as on the land, and combat.meet() takes the floor as arena.

const FALLEN = 40; // metres under the floor; then she is put back. The fight of the Rani catches her sooner.
const CEILING = 60; // metres over the floor; so high can she fly
const PULLED_TO = 16;

// scene, world (see world.js), physics, player, forget(structure), setElsewhere (ground.js).
// kept(object): whether this object of the scene goes with her. onSwitch(): just before she goes and comes back.
export function createRealm({ scene, world, physics, player, forget, kept, setElsewhere, isFighting = () => false, onSwitch = () => {} }) {
  let away = null; // { floor, visit, place, structures, hidden, shape }

  const shapeOf = ({ radius, bites }) => `${radius}/${bites?.length}`;
  const southOf = (floor) => ({ x: floor.middle.x, z: floor.middle.z + 30 });
  const standingPlace = (floor, { x, z }) => floor.safeNear?.(x, z) ?? floor.middle.clone().set(x, floor.floorAt(x, z), z);

  // Everything she leaves behind is forgotten by spells, physics and drawing; its pieces stay as they are.
  function putAside() {
    const structures = world.structures.splice(0);
    for (const structure of [...structures, ...world.houseLife.asleep]) forget(structure);
    return structures;
  }

  function hide(visit) {
    const own = new Set(visit.keep);
    const hidden = scene.children.filter((object) => object.visible && !object.isLight && !own.has(object) && !kept(object));
    for (const object of hidden) object.visible = false;
    return hidden;
  }

  function setPull(on, high = PULLED_TO) {
    if (!away && on) return;
    const to = on ? away.floor.middle.y + high : null;
    physics.setPull(to);
    player.setPull(to);
  }

  return {
    get isAway() { return away !== null; },
    get floor() { return away?.floor ?? null; },
    setPull,

    enter(floor, visit = {}) {
      if (away || isFighting()) return false;
      onSwitch(); // she lets go of what she holds
      away = { floor, visit, place: player.feet.clone(), structures: putAside(), hidden: hide(visit), shape: shapeOf(floor) };
      world.setAway(true);
      setElsewhere({ floorAt: floor.floorAt, ceiling: floor.middle.y + CEILING });
      const to = visit.standAt ?? standingPlace(floor, southOf(floor));
      physics.reshapeLand(to);
      player.stopFlight();
      player.standAt(to);
      return true;
    },

    leave() {
      if (!away) return false;
      onSwitch();
      setPull(false);
      const { place, structures, hidden } = away;
      for (const structure of world.structures.splice(0)) forget(structure);
      away = null;
      setElsewhere(null);
      world.setAway(false);
      for (const object of hidden) object.visible = true;
      world.structures.push(...structures);
      physics.reshapeLand(place);
      player.stopFlight();
      player.standAt(place);
      return true;
    },

    // Call each picture.
    update() {
      if (!away) return;
      const { floor, visit } = away;
      const shape = shapeOf(floor);
      if (shape !== away.shape) {
        away.shape = shape;
        physics.reshapeLand(player.feet);
      }
      if (player.feet.y > floor.middle.y - FALLEN) return;
      player.stopFlight();
      player.standAt(standingPlace(floor, player.feet));
      visit.onFall?.();
    },
  };
}
