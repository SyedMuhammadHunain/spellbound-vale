// Her old book: it opens over the world, its pages bend when they turn, and it goes away for the game.
import { PAGES, pageHtml } from './book-pages.js';
import { BOOK } from './words.js';

export const STRIPS = 12; // a page that turns is made of so many upright strips
const TURN_TIME = 560; // milliseconds
const COVER_TIME = 900;
const MOMENTS = 14; // of one turn; between them the browser moves the strips by itself
const LEADS = 0.42; // so much earlier than the spine the outer edge of a page starts

const ease = (x) => x * x * (3 - 2 * x);

// How far a strip has turned, in degrees. time: from 0 to 1. strip: 0 is at the spine.
export function bend(time, strip) {
  const late = LEADS * (1 - strip / (STRIPS - 1));
  return 180 * ease(Math.min(1, Math.max(0, (time - late) / (1 - LEADS))));
}

const times = Array.from({ length: MOMENTS + 1 }, (_, i) => i / MOMENTS);
const element = (name, inside = '') => {
  const made = document.createElement('div');
  made.className = name;
  made.innerHTML = inside;
  return made;
};

// A page in the air: front is seen on the right side, back on the left side.
function makeLeaf(front, back, isForward) {
  const leaf = element('leaf');
  const play = (part, frames) => part.animate(isForward ? frames : frames.reverse(), { duration: TURN_TIME, fill: 'both' });
  const copy = (side) => {
    const page = side.cloneNode(true);
    page.hidden = false;
    for (const part of [page, ...page.querySelectorAll('[id]')]) if (!part.closest('defs')) part.removeAttribute('id');
    for (const input of page.querySelectorAll('[name]')) input.removeAttribute('name'); // or the real choices would lose theirs
    return page;
  };
  let parent = leaf;
  let last = null;
  for (let i = 0; i < STRIPS; i++) {
    const strip = element('strip');
    for (const [name, side] of [['front', front], ['back', back]]) {
      const face = element(`face ${name}`);
      const pane = element('pane');
      pane.style.setProperty('--at', name === 'front' ? i : STRIPS - 1 - i);
      pane.append(copy(side));
      const dark = element('dark');
      face.append(pane, dark);
      strip.append(face);
      const light = name === 'front' ? (angle) => Math.min(1, angle / 95) * 0.45 : (angle) => Math.min(1, (180 - angle) / 95) * 0.42;
      play(dark, times.map((time) => ({ opacity: light(bend(time, i)) })));
    }
    last = play(strip, times.map((time) => ({ transform: `rotateY(${(i ? bend(time, i - 1) : 0) - bend(time, i)}deg)` })));
    parent.append(strip);
    parent = strip;
  }
  return { leaf, done: last.finished };
}

// element: #start, which has the closed book in it from the beginning, see index.html.
// play(name): the sounds of the book itself; those of its buttons are in sound-menu.js
export function createBook(root, { settings, play = () => {} }) {
  const book = root.querySelector('.book');
  const cover = book.querySelector('.cover');
  const sides = {};
  for (const name of PAGES) {
    sides[name] = pageHtml(name).map((html, i) => {
      const page = element(`page ${i ? 'right' : 'left'} ${name}`, html);
      page.hidden = true;
      return page;
    });
  }
  const empty = [element('page left'), element('page right')];
  const shade = element('shade');
  const ribbons = document.createElement('nav');
  book.prepend(element('board left'), element('stack left'));
  book.insertBefore(shade, cover);
  for (const name of PAGES) book.insertBefore(sides[name][0], shade), book.insertBefore(sides[name][1], shade);
  book.insertBefore(element('corners'), cover);

  let shown = 'play';
  let turning = null; // the page in the air
  const isCalm = () => settings.get('calm');

  for (const name of PAGES) {
    const ribbon = document.createElement('button');
    ribbon.className = `ribbon ${name}`;
    ribbon.textContent = BOOK.pages[name];
    ribbon.addEventListener('click', () => show(name));
    ribbons.append(ribbon);
  }
  ribbons.ariaLabel = BOOK.title;
  book.prepend(ribbons);

  function mark() {
    PAGES.forEach((name, i) => {
      if (name === shown) ribbons.children[i].setAttribute('aria-current', 'page');
      else ribbons.children[i].removeAttribute('aria-current');
    });
  }
  function lay() {
    for (const name of PAGES) for (const side of sides[name]) side.hidden = name !== shown;
  }
  function land() {
    turning?.leaf.remove();
    turning = null;
    lay();
  }

  // Lets a page go over from one spread to another. Either can be empty paper.
  function turn(from, to, isForward) {
    const { leaf, done } = isForward ? makeLeaf(from[1], to[0], true) : makeLeaf(to[1], from[0], false);
    turning = { leaf };
    book.append(leaf);
    // Under it, the new page is seen on the side it leaves, and the old one on the side it goes to.
    for (const name of PAGES) sides[name].forEach((side, i) => { side.hidden = side !== (i === (isForward ? 1 : 0) ? to[i] : from[i]); });
    shade.animate([{ opacity: 0 }, { opacity: 0.5, offset: 0.45 }, { opacity: 0 }], TURN_TIME);
    const mine = turning;
    done.then(() => { if (turning === mine) land(); }, () => {});
  }

  function show(name) {
    if (name === shown) return;
    land();
    const [from, to] = [sides[shown], sides[name]];
    const isForward = PAGES.indexOf(name) > PAGES.indexOf(shown);
    shown = name;
    mark();
    play('ui-page');
    if (isCalm()) lay();
    else turn(from, to, isForward);
  }
  const next = (step) => show(PAGES[Math.min(PAGES.length - 1, Math.max(0, PAGES.indexOf(shown) + step))]);

  addEventListener('keydown', (event) => {
    if (root.classList.contains('hidden')) return;
    const step = { PageDown: 1, ArrowRight: 1, PageUp: -1, ArrowLeft: -1 }[event.code];
    const isTaken = event.target.matches('input') && event.code.startsWith('Arrow'); // the arrows change a setting
    if (!step || isTaken) return;
    event.preventDefault();
    next(step);
  });

  // The settings on their page
  const isOn = { on: true, off: false };
  function showSetting(name, value) {
    for (const input of root.querySelectorAll(`.page.settings [name="${name}"]`)) {
      if (input.type === 'range') input.value = value;
      else input.checked = (isOn[input.value] ?? input.value) === value;
    }
  }
  for (const input of root.querySelectorAll('.page.settings input')) {
    input.addEventListener('input', () => settings.set(input.name, input.type === 'range' ? Number(input.value) : isOn[input.value] ?? input.value));
    showSetting(input.name, settings.get(input.name));
  }
  settings.listen(showSetting);
  root.querySelector('#reset').addEventListener('click', () => settings.reset());

  root.tabIndex = -1;
  mark();

  return {
    get page() { return shown; },
    show,

    // The cover goes over, and one page after it. Returns when the book lies open.
    async unfold() {
      if (!book.classList.contains('closed')) return;
      book.classList.remove('closed');
      if (isCalm()) return lay();
      book.classList.add('unfolding');
      sides[shown][1].hidden = false;
      const swing = cover.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], { duration: COVER_TIME, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' });
      setTimeout(() => { if (!turning && book.classList.contains('unfolding')) turn(empty, sides[shown], true); }, COVER_TIME * 0.55);
      await swing.finished;
      book.classList.remove('unfolding');
    },

    // Over the game, at the first page
    open() {
      land();
      shown = 'play';
      mark();
      lay();
      book.classList.remove('closed', 'unfolding');
      root.classList.add('playing');
      root.classList.remove('hidden');
      root.focus({ preventScroll: true });
      play('ui-open');
    },
    close() {
      if (!root.classList.contains('hidden')) play('ui-close');
      book.classList.remove('closed', 'unfolding');
      root.classList.add('hidden');
      document.activeElement?.blur();
    },

    // Writes a page anew. now: see pageHtml
    write(name, now) { pageHtml(name, now).forEach((html, i) => { sides[name][i].innerHTML = html; }); },

    // A line on the page of the settings, about the camera
    say(text) { root.querySelector('.news').textContent = text; },
  };
}
