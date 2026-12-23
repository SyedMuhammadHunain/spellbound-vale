// The pictures of the spells, drawn as flat shapes in two or three colours. 48 by 48.

const PICTURES = {
  fireball: `
    <path fill="#ff7a1f" d="M25 6c2 7 11 11 11 21 0 8-5 14-12 14S12 35 12 27c0-5 3-8 5-12 1 3 2 5 4 6 1-5 1-10 4-15z"/>
    <path fill="#ffc53d" d="M25 19c1 4 6 6 6 12 0 5-3 8-7 8s-7-3-7-8c0-3 2-5 3-7 1 1 1 2 2 3 2-2 2-5 3-8z"/>
    <path fill="#fff6d0" d="M24 29c1 2 3 3 3 6 0 2-1 3-3 3s-3-1-3-3c0-3 2-4 3-6z"/>`,
  lightning: `
    <path fill="#4a9dff" d="M29 5 12 27h9l-4 17 19-24H26l8-15z"/>
    <path fill="#eaf6ff" d="M28 9 17 24.5h8L21 37l10-14.5H22L30 9z"/>`,
  telekinesis: `
    <path fill="none" stroke="#7d3fe0" stroke-width="2.6" stroke-linecap="round" d="M8 29c-3-6 6-10 17-10s18 5 15 10c-1 2-4 4-7 5"/>
    <path fill="#8f7bb0" d="m17 17 8-5 8 5 1 9-8 7-9-4-2-6z"/>
    <path fill="#d9c8f5" d="m17 17 8-5 8 5-8 4z"/>
    <path fill="none" stroke="#c98bff" stroke-width="2.6" stroke-linecap="round" d="M11 33c7 5 20 5 26-1M18 41c4 1.5 9 1.5 13 0"/>`,
  storm: `
    <path fill="none" stroke="#8fa3b8" stroke-width="4" stroke-linecap="round" d="M12 18c8 3 18 3 24-1M18 30c4 1.5 9 1.5 13 0"/>
    <path fill="none" stroke="#f2f7fb" stroke-width="4" stroke-linecap="round" d="M9 11c9 3.5 22 3.5 30 0M15 24c6 2.5 13 2.5 18 0M22 36c2 .8 5 .8 7 0M25 41.5h1"/>`,
  heal: `
    <path fill="none" stroke="#3f9e4d" stroke-width="3" stroke-linecap="round" d="M24 42c0-8 0-13 1-20"/>
    <path fill="#4fd267" d="M24 29C13 30 8 24 8 14c10 0 16 5 16 15z"/>
    <path fill="#a8f5a0" d="M25 24C25 13 31 7 41 7c0 11-6 17-16 17z"/>
    <path fill="none" stroke="#e8ffe0" stroke-width="1.5" stroke-linecap="round" d="M27 21c3-4 6-7 9-9M22 27c-3-4-6-7-9-9"/>`,
  slash: `
    <path fill="#e8961e" d="M5 40C16 30 30 16 43 6 34 20 20 33 5 40z"/>
    <path fill="#fff6cf" d="M9 37C19 29 30 18 40 9 31 20 20 31 9 37z"/>
    <path fill="none" stroke="#ffd24a" stroke-width="2.2" stroke-linecap="round" d="m30 30 6 5M35 26l4 2M18 17l-6-5M14 22l-4-2"/>`,
};

const svg = (inside, width = 48) => `<svg viewBox="0 0 ${width} 48" aria-hidden="true">${inside}</svg>`;

export const spellIcon = (id) => svg(PICTURES[id]);

// A hand held up, as the camera sees it. Every finger is one thick line.
export const handSign = () => svg(`
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#ffd98a" stroke-width="6" d="M17 28V13M24 27V8M31 28V11M37.5 31V18M17 33 8 26"/>
      <path fill="#ffd98a" stroke="#ffd98a" stroke-width="6" d="M17 28h20.5v5c0 6-4 9-10 9s-9-4-10.5-9z"/>
    </g>`);

// The slash step by step: pinch, pull, let go. 80 wide.
const SKIN = '#ffd98a';
const DARK = '#1a1230';
// Every finger first a little wider and dark, so that each can be told from the next
const finger = (d) => `<path d="${d}" stroke="${DARK}" stroke-width="8.5"/><path d="${d}" stroke="${SKIN}" stroke-width="5.5"/>`;
const hand = (x, y, fingers) => `
    <g transform="translate(${x} ${y})" fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${['M40 26V15', 'M33 24V8', 'M26 24V6', ...fingers].map(finger).join('')}
      <path fill="${SKIN}" d="M17 25h25.5v7c0 8-5 12-12 12-8 0-13.5-6-13.5-13z"/>
    </g>`;
const PINCHED = ['M20 27C19 15 10 10 5 19', 'M20 37C13 37 7 31 5 23'];
const OPEN = ['M19 25 15 8', 'M20 37 6 27'];
const spark = (x, y) => `
    <circle cx="${x}" cy="${y}" r="9" fill="#ffd24a" opacity=".4"/>
    <path fill="#fff6cf" d="m${x} ${y - 9} 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>`;

export const slashSteps = [
  svg(hand(20, 2, PINCHED) + spark(25, 23), 80),
  svg(`<path fill="#ffd24a" d="M1 45 38 15l2 4z"/><path fill="#fff6cf" d="M8 40 38 16l1 2z"/>${hand(35, -3, PINCHED)}${spark(40, 18)}`, 80),
  svg(`
    <path fill="#8f88a8" d="M10 27 24 21v23H10z"/>
    <g transform="translate(6 -3) rotate(14 17 20)"><path fill="#c9c4da" d="M10 14h14v5L10 25z"/><path fill="#d1493f" d="m7 14 10-10 10 10z"/></g>
    <path fill="#ffd24a" d="M0 32 38 14 2 35z"/>${hand(35, 2, OPEN)}`, 80),
];
