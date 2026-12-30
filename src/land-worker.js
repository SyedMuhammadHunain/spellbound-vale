// Makes some rows of the maps of the land away from the game, see land-maps.js.
// land.js waits for files of its own. It is fetched only here, because a message that comes during such a wait is lost.
self.onmessage = async ({ data: { from, until } }) => {
  try {
    const { createLandMap } = await import('./land.js');
    const maps = createLandMap(from, until);
    self.postMessage({ maps }, Object.values(maps).map(({ buffer }) => buffer));
  } catch (error) { // the page hears nothing of an error in here, and would wait for ever
    self.postMessage({ error: String(error) });
  }
};
