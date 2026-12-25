// The seals of the spells: nine enchanted pieces of enamel in gold, each with a shape of its own. 64 by 64.
// What has a class moves while the spell is chosen, see style.css.
import { handMark } from './book-art.js';

const svg = (inside, width = 64, height = 64) => `<svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${inside}</svg>`;

// A soft change of colour. stops: [place, colour]...
const shade = (id, stops, isRound = false, spot = '') => {
  const kind = isRound ? 'radialGradient' : 'linearGradient';
  const places = stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('');
  return `<${kind} id="${id}" ${spot || (isRound ? '' : 'x1="0" y1="0" x2="0.6" y2="1"')}>${places}</${kind}>`;
};
const inWorldOf = (x1, y1, x2, y2) => `gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`;

// The edge of a seal: how far it is from the middle, for so many angles from the top on
const { PI, abs, cos, sin } = Math;
const curve = (count, far) => Array.from({ length: count }, (_, i) => far((2 * PI * i) / count));
const EDGES = {
  fireball: curve(96, (a) => 25 + 6 * ((a * 9) / (2 * PI) % 1) ** 1.7), // tongues of fire that go round
  lightning: curve(16, (a) => [31, 24.5, 28.5, 24.5][Math.round((a * 16) / (2 * PI)) % 4]), // a jagged star
  telekinesis: curve(8, () => 30.5), // a cut stone
  storm: curve(98, (a) => 26 + 4.5 * abs(sin(3.5 * a)) ** 0.8), // a cloud
  heal: curve(100, (a) => 24.5 + 6 * abs(cos(2.5 * a)) ** 0.7), // five petals
  slash: curve(96, (a) => 31 / (abs(cos(a)) ** 1.3 + abs(sin(a)) ** 1.3) ** (1 / 1.3)), // a blade seen from the tip
  ice: curve(12, (a) => (Math.round((a * 12) / (2 * PI)) % 2 ? 24.5 : 31)), // a star of ice
  hole: curve(72, () => 29.5), // round
  ball: curve(90, (a) => 28 + 2.8 * cos(3 * a)), // heavy, with three corners
  flame: curve(96, (a) => 26 + 5.5 * (1 - ((a * 6) / (2 * PI) + 0.3) % 1) ** 2.2), // hooked tongues that turn the other way
};
const TURNED = { telekinesis: PI / 8 };
const edgeOf = (id, shrink = 1) => EDGES[id].map((far, i, { length }) => {
  const angle = (2 * PI * i) / length + (TURNED[id] ?? 0);
  return [32 + sin(angle) * far * shrink, 32 - cos(angle) * far * shrink];
});
const path = (points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}z`;

// For the shadow of the cooldown, which has to fit
export const sealEdge = (id) => `polygon(${edgeOf(id).map(([x, y]) => `${(x / 0.64).toFixed(1)}% ${(y / 0.64).toFixed(1)}%`).join(', ')})`;

// light, dark: the enamel. behind: drawn on it, inside the rim. front: may go over the rim.
const seal = (id, name, light, dark, behind, front) => svg(`
    <defs>${shade(`${name}-gold`, [[0, '#fff4c0'], [0.3, '#f0be4e'], [0.55, '#a8661c'], [0.75, '#e6ae46'], [1, '#7c4514']])}${shade(`${name}-ground`, [[0, light], [1, dark]], true, 'cx=".45" cy=".34" r=".72"')}</defs>
    <path fill="#0d0508" opacity=".35" transform="translate(1.3 2.6)" d="${path(edgeOf(id, 1.03))}"/>
    <path fill="none" stroke="#1a0d08" stroke-width="5.5" stroke-linejoin="round" d="${path(edgeOf(id, 0.96))}"/>
    <path fill="url(#${name}-gold)" d="${path(edgeOf(id, 0.97))}"/>
    <path fill="url(#${name}-ground)" stroke="#2a1206" stroke-width="1.3" stroke-linejoin="round" d="${path(edgeOf(id, 0.81))}"/>
    ${behind}
    <path fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".35" d="M14 24q5-9 14-11.5"/>
    ${front}`);
const star = (x, y, r) => `M${x} ${y - r}l${(r * 0.25).toFixed(2)} ${(r * 0.75).toFixed(2)} ${(r * 0.75).toFixed(2)} ${(r * 0.25).toFixed(2)}-${(r * 0.75).toFixed(2)} ${(r * 0.25).toFixed(2)}-${(r * 0.25).toFixed(2)} ${(r * 0.75).toFixed(2)}-${(r * 0.25).toFixed(2)}-${(r * 0.75).toFixed(2)}-${(r * 0.75).toFixed(2)}-${(r * 0.25).toFixed(2)} ${(r * 0.75).toFixed(2)}-${(r * 0.25).toFixed(2)}z`;

const PICTURES = {
  // A burning ball that flies down to the left, its flames blow over the rim
  fireball: () => seal('fireball', 'fire', '#a5301c', '#2c0a12', `
    <circle class="pulse" cx="28" cy="36" r="20" fill="#ff7a1f" opacity=".35"/>`, `
    <defs>${shade('fire-tail', [[0, '#ffb02e'], [0.5, '#f2551c'], [1, '#c4201a']], false, inWorldOf(20, 46, 52, 6))}${shade('fire-mid', [[0, '#fff2a0'], [1, '#ffa01f']], false, inWorldOf(20, 46, 46, 14))}${shade('fire-ball', [[0, '#fffef0'], [0.3, '#ffe67a'], [0.7, '#ff9326'], [1, '#d43a14']], true, 'cx=".38" cy=".36" r=".7"')}</defs>
    <path class="flicker" fill="url(#fire-tail)" stroke="#3d0a0a" stroke-width="1.8" stroke-linejoin="round" d="M12 38C12 25 24 22 29 6c6 5 7 11 5 17 7-3 11-10 22-14-1 8-6 13-9 18 5 0 8-1 13 1-5 8-10 9-14 13-2 12-11 17-19 16C18 56 12 48 12 38z"/>
    <path class="flicker late" fill="url(#fire-mid)" d="M17 38c2-10 12-12 15-20 2 6 0 10-1 13 6-2 10-7 15-9-3 7-8 10-11 15 2 10-5 16-11 15-5-1-8-7-7-14z"/>
    <circle cx="26" cy="40" r="11" fill="url(#fire-ball)" stroke="#a8300f" stroke-width="1"/>
    <ellipse cx="22.5" cy="35.5" rx="3.8" ry="2.5" fill="#fff" opacity=".9" transform="rotate(-38 22.5 35.5)"/>
    <g class="ember" fill="#ffd75a"><circle cx="46" cy="42" r="1.8"/><circle cx="52" cy="34" r="1.3"/><circle cx="40" cy="50" r="1.4"/></g>`),
  // One heavy bolt, with a cloud above it
  lightning: () => seal('lightning', 'bolt', '#3b7fd0', '#0a1540', `
    <path class="spark" fill="none" stroke="#9fd6ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="m16 30 5 3-3 5 5 4M49 33l-5 3 3 5-5 4"/>`, `
    <defs>${shade('bolt-light', [[0, '#ffffff'], [0.45, '#fff6a8'], [1, '#ffc72e']], false, inWorldOf(34, 8, 28, 58))}${shade('bolt-cloud', [[0, '#eaf3ff'], [1, '#6f8fc4']], false, inWorldOf(0, 10, 0, 28))}</defs>
    <path fill="url(#bolt-cloud)" stroke="#0a1540" stroke-width="1.8" stroke-linejoin="round" d="M17 27c-7 0-8-9-1-10 0-8 11-10 15-4 5-5 15-2 14 5 7 0 7 9 0 9z"/>
    <g class="strike">
      <path fill="#0a1540" stroke="#0a1540" stroke-width="4" stroke-linejoin="round" d="M35 14 20 38h10l-5 21 21-28H35l8-17z"/>
      <path fill="url(#bolt-light)" d="M35 14 20 38h10l-5 21 21-28H35l8-17z"/>
      <path fill="#f08a1a" opacity=".75" d="M43 14h-3l-8 19h10L27.500 55 46 31H35z"/>
      <path fill="#fff" d="M35 16 23 35.5l3 .3L37.500 16z"/>
    </g>`),
  // A lifted stone in a ring of light
  telekinesis: () => seal('telekinesis', 'lift', '#8a52da', '#1d0d42', `
    <path class="orbit" fill="none" stroke="#c99bff" stroke-width="3.2" stroke-linecap="round" d="M11 38c-3-8 7-14 21-14s24 6 21 14"/>
    <path fill="#e9d2ff" opacity=".28" d="M22 56 27 32h10l5 24z"/>`, `
    <g class="float">
      <path fill="#7c6d9c" stroke="#1d0d42" stroke-width="2.2" stroke-linejoin="round" d="m18 22 10-11 13 1 8 11-3 14-12 8-13-4-6-9z"/>
      <path fill="#f6efff" d="m18 22 10-11 13 1-8 9z"/><path fill="#cdbdec" d="m18 22 15-1 1 13-13 7-6-9z"/>
      <path fill="#9d8cc0" d="m33 21 8-9 8 11-15 11z"/><path fill="#564877" d="m34 34 15-11-3 14-12 8z"/>
    </g>
    <path class="orbit late" fill="none" stroke="#2a1156" stroke-width="6" stroke-linecap="round" d="M11 38c3 8 11 11 21 11s18-3 21-11"/><path class="orbit late" fill="none" stroke="#f1dcff" stroke-width="3.4" stroke-linecap="round" d="M11 38c3 8 11 11 21 11s18-3 21-11"/>
    <path class="float late" fill="#d8c9f2" stroke="#1d0d42" stroke-width="1.2" d="m49 48 4-2 3 3-3 3zM10 24l3-2 3 2-2 3z"/>`),
  // A whirl of cloud, wide above and thin below
  storm: () => seal('storm', 'wind', '#5f93ad', '#12232f', `
    <path fill="none" stroke="#bfe0ee" stroke-width="1.6" stroke-linecap="round" opacity=".6" d="M12 44c4 6 10 9 17 10M52 40c-2 5-5 8-9 11"/>`, `
    <defs>${shade('wind-cloud', [[0, '#ffffff'], [0.5, '#dcebf4'], [1, '#7f9db4']], false, 'x1="0" y1="0" x2="1" y2="0"')}</defs>
    <g fill="url(#wind-cloud)" stroke="#12232f" stroke-width="1.8">
      <path class="whirl" d="M30 59c-3-2-1-6 3-6s8 3 5 5-6 2-8 1z"/>
      <path class="whirl late" d="M24 51c-2-5 4-7 11-7s11 3 9 6-6 4-11 4-7-1-9-3z"/>
      <path class="whirl" d="M17 41c-2-7 6-9 16-9s17 3 15 8-8 6-16 6-13-1-15-5z"/>
      <path class="whirl late" d="M9 27C6 18 17 13 32 13s26 5 23 12-10 8-22 8-21-1-24-6z"/>
    </g>
    <path fill="#3f5f76" stroke="#12232f" stroke-width="1.3" d="M15 22c0-4 8-6 17-6s16 2 16 5-8 5-16 5-17-1-17-4z"/>
    <path fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" d="M14 29c5 2.5 12 3 19 2.5M21 42.5c4 2 9 2 14 1.6M28 52c3 .8 5 .8 8 .4"/>
    <g class="chaff" fill="#8fd05a" stroke="#12232f" stroke-width=".9"><path d="m50 40 5-3 1 4-4 2zM11 38l4 1-1 4-4-2z"/><path fill="#c98a4a" d="m46 51 4-1 0 3-3 1z"/></g>`),
  // Two young leaves and small lights
  heal: () => seal('heal', 'leaf', '#3fae5e', '#0a2f1e', `
    <circle class="pulse" cx="32" cy="30" r="17" fill="#d6ff9a" opacity=".3"/>`, `
    <defs>${shade('leaf-dark', [[0, '#a4f58a'], [1, '#1f9a48']])}${shade('leaf-light', [[0, '#f4ffc4'], [1, '#62d65c']])}</defs>
    <path fill="none" stroke="#08301a" stroke-width="7" stroke-linecap="round" d="M32 55c-1-8-1-14 1-21"/><path fill="none" stroke="#b4f080" stroke-width="3.4" stroke-linecap="round" d="M32 55c-1-8-1-14 1-21"/>
    <g class="sway">
      <path fill="url(#leaf-dark)" stroke="#08301a" stroke-width="2.2" stroke-linejoin="round" d="M32 42C17 44 8 35 8 19c15 0 24 8 24 23z"/>
      <path fill="#117036" opacity=".55" d="M32 42C17 44 8 35 8 19z"/><path fill="none" stroke="#e4ffd2" stroke-width="1.6" stroke-linecap="round" d="M29 39C24 31 19 26 12 22M22 31l-7 1M25 34l0-8"/>
    </g>
    <g class="sway late">
      <path fill="url(#leaf-light)" stroke="#08301a" stroke-width="2.2" stroke-linejoin="round" d="M33 35C32 18 41 8 57 8c0 17-8 27-24 27z"/>
      <path fill="#2fb04f" opacity=".5" d="M33 35C49 35 57 25 57 8z"/><path fill="none" stroke="#fdfff0" stroke-width="1.6" stroke-linecap="round" d="M36 32c5-8 10-13 17-20M44 22l-1-7M41 26l8-1"/>
    </g>
    <path class="twinkle" fill="#fffbc8" stroke="#08301a" stroke-width=".8" d="${star(48, 45, 6.5)}${star(18, 50, 4.5)}"/>
    <g class="rise" fill="#f4ffb0"><circle cx="41" cy="50" r="1.5"/><circle cx="24" cy="47" r="1.2"/><circle cx="32" cy="20" r="1.3"/></g>`),
  // A golden blade of light
  slash: () => seal('slash', 'blade', '#a8389a', '#2c0a36', `
    <path fill="none" stroke="#ffa8ec" stroke-width="2.2" stroke-linecap="round" opacity=".75" d="M18 34C23 24 31 18 40 14M27 51c9-4 16-11 21-20"/>`, `
    <defs>${shade('blade-shine', [[0, '#fff8c8'], [0.5, '#ffcb3c'], [1, '#d9661a']], false, inWorldOf(58, 6, 6, 58))}</defs>
    <g class="cut">
      <path fill="url(#blade-shine)" stroke="#4a1208" stroke-width="2.2" stroke-linejoin="round" d="M4 60C11 38 31 13 60 4 55 30 32 52 4 60z"/>
      <path fill="#fffdf0" d="M12 53C20 38 35 21 53 11 45 28 30 44 12 53z"/><path fill="#ffb12e" opacity=".5" d="M12 53C28 42 42 28 53 11 47 31 31 46 12 53z"/>
    </g>
    <path class="twinkle" fill="#fff6c8" stroke="#4a1208" stroke-width=".8" d="${star(47, 45, 7)}${star(16, 19, 5)}"/>`),
  // A crown of crystals
  ice: () => seal('ice', 'ice', '#58b6dc', '#0a2a4c', `
    <path fill="none" stroke="#dff8ff" stroke-width="1.5" stroke-linecap="round" opacity=".45" d="M32 11v42M14 21.5l36 21M50 21.5l-36 21"/>`, `
    <defs>${shade('ice-light', [[0, '#ffffff'], [0.5, '#d4f8ff'], [1, '#7fd6f2']])}${shade('ice-side', [[0, '#a8ecfb'], [1, '#2f8cc6']])}</defs>
    <g stroke="#08294a" stroke-width="2.1" stroke-linejoin="round">
      <path fill="url(#ice-side)" d="M20 51 9 32l3-13 9 7 6 23zM44 51l11-19-3-13-9 7-6 23z"/>
      <path fill="url(#ice-light)" d="M32 57 20 43l2-24L32 5l10 14 2 24z"/>
    </g>
    <path fill="#3f9fd0" opacity=".85" d="m32 56 11-13.5L41 20 32 7l2 20z"/><path fill="#fff" d="M32 7 23 20l-1 18 6-15z"/><path fill="#8fdcf4" d="m28 23 6 4-2 29L22 43z" opacity=".7"/>
    <path fill="none" stroke="#f2feff" stroke-width="1.5" stroke-linecap="round" d="m13 24 4 14M51 24l-4 14"/>
    <path class="glitter" fill="#fff" stroke="#08294a" stroke-width=".8" d="${star(50, 13, 7)}"/><path class="glitter late" fill="#fff" stroke="#08294a" stroke-width=".8" d="${star(12, 45, 5.5)}${star(38, 34, 4)}"/>`),
  // A black ball that light runs into
  hole: () => seal('hole', 'hole', '#7c2a3c', '#10040c', `
    <g class="spin" fill="none" stroke-linecap="round">
      <path stroke="#ff8a5c" stroke-width="2.6" d="M32 10.5c12 0 21 9 21.5 20M32 53.5c-12 0-21-9-21.5-20"/>
      <path stroke="#ffd29a" stroke-width="1.9" d="M14 22c3-5 7-8 12-9.5M50 42c-3 5-7 8-12 9.5"/>
      <path stroke="#e23c4a" stroke-width="2" d="M46 17.5c4 4 5.5 8 5.5 13M18 46.5c-4-4-5.5-8-5.5-13"/>
    </g>`, `
    <defs>${shade('hole-ring', [[0, '#fff6dc'], [0.4, '#ffb05e'], [1, '#e0303c']], false, inWorldOf(6, 40, 58, 24))}</defs>
    <path fill="none" stroke="#1f0610" stroke-width="8.5" d="M15 40c-9-1-8-8 1-13 11-7 29-10 37-6 6 3 2 9-4 12"/><path fill="none" stroke="url(#hole-ring)" stroke-width="5" d="M15 40c-9-1-8-8 1-13 11-7 29-10 37-6 6 3 2 9-4 12"/>
    <circle cx="32" cy="32" r="14.5" fill="#050106" stroke="#ff9a5c" stroke-width="2"/><path fill="none" stroke="#fff3dc" stroke-width="1.9" stroke-linecap="round" d="M20.500 27c2-4.5 6-7.5 11-7.5"/>
    <path fill="none" stroke="#1f0610" stroke-width="8.5" stroke-linecap="round" d="M13 39.5c9 4 27 1 38-6.5"/><path class="flow" fill="none" stroke="url(#hole-ring)" stroke-width="5" stroke-linecap="round" d="M13 39.5c9 4 27 1 38-6.5"/>
    <g class="swallow" fill="#ffe0a8"><circle cx="50" cy="16" r="1.6"/><circle cx="14" cy="50" r="1.4"/><circle cx="51" cy="48" r="1.2"/></g>`),
  // A heavy purple ball with lightning round it
  ball: () => seal('ball', 'orb', '#9a34c0', '#1c0636', `
    <circle class="pulse" cx="32" cy="32" r="20" fill="#ff7af5" opacity=".4"/>`, `
    <defs>${shade('orb-ball', [[0, '#ffffff'], [0.22, '#ffc0fb'], [0.55, '#dd42f7'], [1, '#4c0a94']], true, 'cx=".36" cy=".32" r=".74"')}</defs>
    <circle cx="32" cy="32" r="16.5" fill="url(#orb-ball)" stroke="#22054a" stroke-width="2.2"/>
    <path fill="none" stroke="#7a14b8" stroke-width="2.2" stroke-linecap="round" opacity=".7" d="M24 42c6 4 14 2 18-5"/><ellipse cx="26" cy="24.5" rx="4.6" ry="3" fill="#fff" opacity=".95" transform="rotate(-36 26 24.5)"/>
    <g class="crackle" fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#22054a" stroke-width="5" d="m7 41 8-3-1 7 9-2M43 7l-2 8 7-1-3 8M38 58l1-7 7 2 2-8"/><path stroke="#ffd2ff" stroke-width="2.3" d="m7 41 8-3-1 7 9-2M43 7l-2 8 7-1-3 8M38 58l1-7 7 2 2-8"/></g>`),
  // The head of the dragon of black fire, with open jaws
  flame: () => seal('flame', 'dark', '#6d2aa8', '#0b0214', `
    <circle class="pulse" cx="33" cy="33" r="20" fill="#c04bff" opacity=".4"/>`, `
    <defs>${shade('dark-scale', [[0, '#5a2a7c'], [0.45, '#230a38'], [1, '#08020f']])}${shade('dark-fire', [[0, '#ff8ae8'], [0.5, '#a43cff'], [1, '#3c0a78']], false, inWorldOf(46, 16, 14, 56))}</defs>
    <path class="flicker" fill="url(#dark-fire)" stroke="#12021f" stroke-width="1.6" stroke-linejoin="round" d="M12 52C4 40 8 28 18 22c-3 6-2 9 0 10 0-10 6-19 17-24-3 6-2 9 0 11 5-6 12-8 22-6-8 3-10 8-11 11l-20 30c-4 4-9 3-14-2z"/>
    <path fill="url(#dark-scale)" stroke="#d98bff" stroke-width="1.5" stroke-linejoin="round" d="M17 55c-3-10 0-19 8-24 2-6 7-10 13-10 5 0 8 2 10 5l10 4c1 3-1 5-4 5l-12 1-7 5 13 0 8 4c0 4-4 6-8 6-6 0-11-1-14 1-4 3-4 7-4 10-4 0-9-3-13-7z"/>
    <path fill="#f4e6ff" stroke="#12021f" stroke-width=".7" d="m45 35 2.500 4 1.500-4.3zM52 34.500l1.500 3.500 2-4zM40 41.500l2-3.500 2 3.500zM50 42.500l2-3 2 3.300z"/>
    <path fill="#e9d2ff" stroke="#12021f" stroke-width="1.4" stroke-linejoin="round" d="M33 23C27 16 19 13 10 15c9 1 13 6 16 13zM40 21c-1-6-5-11-11-14 4 6 4 10 3 15z"/>
    <path fill="#ffd0fb" stroke="#12021f" stroke-width="1" d="m35 29 10-1.500c-2 4-7 5-10 1.500z"/><circle cx="40.500" cy="29" r="1.2" fill="#3c0a78"/>
    <path fill="none" stroke="#ff8ae8" stroke-width="1.4" stroke-linecap="round" d="M57 32c4 2 3 8-1 10M25 43c3-1 5-3 6-5M23 50c3 0 5-2 6-4"/>
    <g class="ember" fill="#ff9af0"><circle cx="50" cy="49" r="1.7"/><circle cx="55" cy="22" r="1.3"/><circle cx="42" cy="55" r="1.3"/></g>`),
};

export const spellIcon = (id) => PICTURES[id]();

// A hand held up, on a round piece of parchment. It is bright while the camera sees a hand.
export const handSign = () => handMark();

// The slash step by step: pinch, pull, let go. 80 wide.
const SKIN = '#f3cf9f';
const DARK = '#3b2312';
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
    <path fill="#fff6cf" stroke="${DARK}" stroke-width=".8" d="m${x} ${y - 9} 2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/>`;

export const slashSteps = [
  svg(hand(20, 2, PINCHED) + spark(25, 23), 80, 48),
  svg(`<path fill="#ffd24a" stroke="${DARK}" d="M1 45 38 15l2 4z"/><path fill="#fff6cf" d="M8 40 38 16l1 2z"/>${hand(35, -3, PINCHED)}${spark(40, 18)}`, 80, 48),
  svg(`
    <path fill="#9d8f86" stroke="${DARK}" d="M10 27 24 21v23H10z"/>
    <g transform="translate(6 -3) rotate(14 17 20)"><path fill="#d0c2ae" stroke="${DARK}" d="M10 14h14v5L10 25z"/><path fill="#a3322a" stroke="${DARK}" d="m7 14 10-10 10 10z"/></g>
    <path fill="#ffd24a" stroke="${DARK}" d="M0 32 38 14 2 35z"/>${hand(35, 2, OPEN)}`, 80, 48),
];
