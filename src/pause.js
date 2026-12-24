// The book and the mouse: when it opens, when it closes, and the time of the game, which stands still meanwhile.
// No page and no graphics here, so it is easy to test.

const SAME_PRESS = 0.4; // seconds; Esc can come twice: as a key, and as the browser that frees the mouse

// clock() gives the real time in seconds.
export function createPause({ clock, open, close, freeMouse, lockMouse }) {
  let isPlaying = false;
  let isLocked = false;
  let isFreed = false; // the game itself has freed the mouse, or is about to
  let wantsMouse = false;
  let openedAt = null; // null: the book is closed
  let stood = 0; // seconds the book has been open in all

  function openBook() {
    openedAt = clock();
    wantsMouse = false;
    open();
  }
  function free() {
    isFreed = true;
    wantsMouse = false;
    freeMouse();
  }
  function lock() {
    isFreed = false;
    wantsMouse = true;
    lockMouse();
  }

  return {
    get isPlaying() { return isPlaying; },
    get isOpen() { return openedAt !== null; },
    now: () => (openedAt ?? clock()) - stood,

    start() {
      if (isPlaying) return;
      isPlaying = true;
      lock();
    },
    takeMouse: lock,
    goOn() {
      if (openedAt === null) return;
      stood += clock() - openedAt;
      openedAt = null;
      close();
      lock();
    },
    escape() {
      if (!isPlaying) return;
      if (openedAt !== null) {
        if (clock() - openedAt > SAME_PRESS) this.goOn();
        return;
      }
      openBook();
      if (isLocked) free();
    },
    // Returns whether the game has used the key.
    tab() {
      if (!isPlaying || openedAt !== null) return false;
      if (isLocked) free();
      else lock();
      return true;
    },
    // Right after Esc the browser does not give the mouse, but it does with the next key.
    anyKey() {
      if (isPlaying && openedAt === null && wantsMouse && !isLocked) lockMouse();
    },
    lockChanged(isLockedNow) {
      const wasFreed = isFreed;
      const wasLocked = isLocked;
      isLocked = isLockedNow;
      isFreed = false;
      if (isLocked) {
        wantsMouse = false;
        if (openedAt !== null) free();
      } else if (isPlaying && wasLocked && !wasFreed && openedAt === null) openBook();
    },
  };
}
