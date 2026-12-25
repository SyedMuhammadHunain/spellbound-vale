// The drawings in the book: brown ink with a little water colour. Parts with a class move a little, see book.css.
const INK = '#3b2312';
const SKIN = '#f3cf9f';

const drawing = (width, height, inside, name = '') => `<svg class="drawing ${name}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${inside}</svg>`;

// Hands, 48 by 48. Every finger is first drawn a little wider in ink, so that each can be told from the next.
const finger = (d, width = 6) => `<path d="${d}" stroke="${INK}" stroke-width="${width + 2.6}"/><path d="${d}" stroke="${SKIN}" stroke-width="${width}"/>`;
const PALM = `<path fill="${SKIN}" stroke="${INK}" stroke-width="1.3" d="M15 26.5c5-2 17-2 22-.5 1.5 5 0 10-3.5 13.5-.7 2-.7 4-.7 6H20.500c0-3-1-4.5-2.5-6.5-2.5-3.5-4-8-3-12.5z"/>
  <path stroke="${INK}" stroke-width=".9" opacity=".6" d="M20 31c4 2 9 2 14-1M21 35c3 0 6 3 6 7"/>`;
const UP = { index: 'M18.500 25V11.500', middle: 'M24.500 25V8', ring: 'M30.300 25V10', little: 'M35.500 26V15' };
const BENT = { index: 'M18.500 27V23.500', middle: 'M24.500 27V22.500', ring: 'M30.300 27V23', little: 'M35.500 27.5V24.500' };
const THUMB = { out: 'M18 34 9 24.5', in: 'M17.500 33.5 27 30.5' };
const group = (inside, turn = '') => `<g fill="none" stroke-linecap="round" stroke-linejoin="round" ${turn}>${inside}</g>`;

function hand({ up = [], thumb = 'in', index = UP.index, middle = UP.middle }) {
  const ways = { ...UP, index, middle };
  const fingers = Object.keys(UP).map((name) => finger(up.includes(name) ? ways[name] : BENT[name], name === 'little' ? 5 : 6)).join('');
  // A thumb that is bent lies over the palm, else it comes from behind it.
  return thumb === 'out' ? finger(THUMB.out, 6) + fingers + PALM : fingers + PALM + finger(THUMB.in, 5.5);
}
const ALL = Object.keys(UP);
const OPEN = hand({ up: ALL, thumb: 'out' });
const FIST = hand({});
// A fist from the side, with the thumb up
const THUMB_UP = `${finger('M20 25C20 19 22 14 23 9', 7)}
  <path fill="${SKIN}" stroke="${INK}" stroke-width="1.3" d="M12 24c4-3 10-4 14-2h9c4 0 5 4 2.5 5.5 3 1 3 5 0 5.5 2 1.5 1.5 5-1 5.3 1.5 1.7.5 4.7-2.5 4.7H22c-4 0-7-1-10-3z"/>
  <path stroke="${INK}" stroke-width="1.1" d="M37.500 27.5H28M37.500 33H28M36.500 38.3H28M26 22c-2 1-3 2-3.5 4"/>
  <path fill="#6d4aa0" stroke="${INK}" stroke-width="1.3" d="M4 23h8.500v18H4z"/>`;
const ARROW = `<path stroke="${INK}" stroke-width="1.8" d="M0 0h11M7-4l4.500 4L7 4"/>`;
const SPARK = (x, y, size = 1) => `<path class="twinkle" fill="#f2b632" stroke="${INK}" stroke-width=".8" stroke-linejoin="round" d="m${x} ${y - 7 * size} ${1.8 * size} ${5.2 * size} ${5.2 * size} ${1.8 * size}-${5.2 * size} ${1.8 * size}-${1.8 * size} ${5.2 * size}-${1.8 * size}-${5.2 * size}-${5.2 * size}-${1.8 * size} ${5.2 * size}-${1.8 * size}z"/>`;
const PINCH = finger('M30.300 25V9') + finger('M35.500 26V13', 5) + finger('M24.500 25V11') + finger('M19 27C17 17 11 13 7.5 19', 5.6) + PALM + finger('M18.500 35C13 34 9 28 7.5 21.5', 5.6);

const SIGNS = {
  fireball: [48, OPEN],
  lightning: [48, hand({ up: ['index', 'middle'], index: 'M19 25 14 9.5', middle: 'M24.500 25 29 8' })],
  telekinesis: [108, `${FIST}<g transform="translate(48 28)">${ARROW}</g><g transform="translate(60 0)">${OPEN}</g>`],
  storm: [48, hand({ up: ['index'], index: 'M18.500 25V7' })],
  heal: [48, THUMB_UP],
  slash: [108, `${PINCH}${SPARK(7, 19)}<path stroke="#c98a1c" stroke-width="2.2" stroke-dasharray="4 4" d="M16 9C30 1 44 3 58 10"/><g transform="translate(60 0)">${OPEN}</g>`],
  ice: [48, hand({ up: ['index', 'little'], thumb: 'out' })],
  hole: [48, `<g transform="translate(0 48) scale(1 -1)">${THUMB_UP}</g>`],
  flame: [48, `${hand({ up: ['index', 'middle', 'ring'] })}<path class="bob" fill="#2a0840" stroke="#8a2be2" stroke-width="1.8" stroke-linejoin="round" d="M26.500 41c-6 0-8-5-5.500-9 0 2 1.500 3 2.500 3-2-5 1-9 4.500-12-1 4 0 6 2 8 1-1 1.500-2 1.500-3.500 3 4 3.500 7 2.500 9.500-1 3-4 4-7.500 4z"/><path fill="#e8a0ff" d="M26.500 38.500c-2.500 0-3-2.500-1-5 .5 2 2 1.500 2.500-1 2 2.500 1.500 6-1.500 6z"/>`],
  ball: [48, `${OPEN}<circle class="bob" cx="26" cy="33" r="6.5" fill="#b13fe0" stroke="${INK}" stroke-width="1.3"/><path fill="#fff" opacity=".8" d="M22.500 31c.5-2 2-3 3.5-3-1 1-2 2-3.5 3z"/>`],
};
export const handDrawing = (id) => drawing(SIGNS[id][0], 48, group(SIGNS[id][1]), 'sign');

// A line with a curl on each side
export const flourish = () => drawing(240, 20, `<g fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"><path d="M104 10C80 2 60 16 38 10 26 6 22 14 28 16s10-4 4-7M136 10c24-8 44 6 66 0 12-4 16 4 10 6s-10-4-4-7M10 10h8M222 10h8"/></g>
  <path fill="#a3322a" stroke="${INK}" stroke-width="1.1" d="m120 3 6 7-6 7-6-7z"/><circle cx="108" cy="10" r="1.8" fill="${INK}"/><circle cx="132" cy="10" r="1.8" fill="${INK}"/>`, 'flourish');

const star = (x, y, r, late = '') => `<path class="twinkle ${late}" d="M${x} ${y - r}l${r * 0.22} ${r * 0.78} ${r * 0.78} ${r * 0.22}-${r * 0.78} ${r * 0.22}-${r * 0.22} ${r * 0.78}-${r * 0.22}-${r * 0.78}-${r * 0.78}-${r * 0.22} ${r * 0.78}-${r * 0.22}z"/>`;
// A fir tree: x and y of its foot, and its height
const fir = (x, y, h) => `<path d="M${x} ${y - h}c${h * 0.05} ${h * 0.16} ${h * 0.12} ${h * 0.24} ${h * 0.2} ${h * 0.3}l-${h * 0.09}-.01c${h * 0.05} ${h * 0.12} ${h * 0.12} ${h * 0.2} ${h * 0.2} ${h * 0.26}l-${h * 0.1} 0c${h * 0.06} ${h * 0.12} ${h * 0.12} ${h * 0.2} ${h * 0.2} ${h * 0.28}H${x + h * 0.04}V${y}h-${h * 0.08}V${y - h * 0.15}H${x - h * 0.41}c${h * 0.08}-${h * 0.08} ${h * 0.14}-${h * 0.16} ${h * 0.2}-${h * 0.28}l-${h * 0.1} 0c${h * 0.08}-${h * 0.06} ${h * 0.15}-${h * 0.14} ${h * 0.2}-${h * 0.26}l-${h * 0.09} .01c${h * 0.08}-${h * 0.06} ${h * 0.15}-${h * 0.14} ${h * 0.2}-${h * 0.3}z"/>`;

// She on her broom, all in ink. About 200 by 150, the broom goes to the right.
const WITCH = `
  <g class="stream"><path fill="${INK}" d="M112 52C96 50 88 60 74 58 60 56 52 62 40 60c10 6 18 6 26 6-8 4-16 4-22 8 12 2 24 0 34-6-4 6-10 9-14 13 16-2 32-10 44-20z"/></g>
  <path fill="${INK}" d="M4 108c16-10 34-12 50-10l4 10c-16 6-34 10-52 8 8-2 14-4 20-6-8 0-16 0-22-2z"/>
  <path fill="none" stroke="#f6e6bd" stroke-width="1.1" d="M12 110c14-5 28-7 42-7M20 114c12-1 24-3 35-7"/>
  <path fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" d="M52 102C92 98 140 98 192 86"/>
  <path fill="#a3322a" stroke="${INK}" stroke-width="1.2" d="m54 95 7-1 2 14-7 1z"/>
  <g class="stream late"><path fill="#5b3a86" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" d="M112 62c-14 6-26 18-44 22 6 2 10 2 14 2-6 4-14 6-20 10 20 2 42-2 58-10z"/></g>
  <path fill="${INK}" d="M112 60c-6 12-10 24-8 38l34 0c12-1 20 2 26 10l8 12c2 3 8 4 12 2 1-3-3-6-6-7-5-12-14-24-28-28-8-2-14-3-18-6 1-8 1-15-2-22-4-4-14-4-18 1z"/>
  <path fill="none" stroke="#f6e6bd" stroke-width="1" opacity=".7" d="M114 70c-4 8-6 16-5 24M136 88c10 0 18 4 24 12"/>
  <path fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M122 66c6 10 14 16 24 24"/>
  <circle cx="147" cy="91" r="3.3" fill="${SKIN}" stroke="${INK}"/>
  <path fill="${SKIN}" stroke="${INK}" stroke-width="1.4" d="M112 47c0-8 5-13 12-13 8 0 13 6 12 13 0 8-5 13-11 13-7 0-13-5-13-13z"/>
  <path fill="${INK}" d="M111 58c-6-10-4-24 6-28 8-3 18 0 20 8-8 0-14 1-18 4-2 6-2 12-4 17z"/>
  <path fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round" d="M126.500 54c1.600 1.5 3.6 1.5 5 .3"/><ellipse cx="130" cy="47" rx="1.7" ry="2.7" fill="${INK}"/><circle cx="130.5" cy="46" r=".7" fill="#fff"/><ellipse cx="125.5" cy="51" rx="2.4" ry="1.4" fill="#e07a6c" opacity=".7"/>
  <path fill="#5b3a86" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" d="M94 41c12-4 38-10 56-6 2 3-6 6-14 7C122 43 104 46 96 45c-3-1-4-3-2-4z"/>
  <path fill="#5b3a86" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" d="M106 39c-2-12-4-20-14-28-4-3-10-4-14-2 6-9 18-9 26-2 12 8 22 18 30 27-8 5-20 6-28 5z"/>
  <path fill="#e0a52c" stroke="${INK}" stroke-width="1.1" d="M106 40c10 1 20-1 28-5l-3-4c-8 4-17 5-26 4z"/>`;

// The picture on the first page
export const frontispiece = () => drawing(420, 500, `
  <defs>
    <radialGradient id="ink-moon" cx=".42" cy=".4" r=".62"><stop offset="0" stop-color="#fdf0c0"/><stop offset=".75" stop-color="#f3cf78"/><stop offset="1" stop-color="#d79b3e"/></radialGradient>
    <radialGradient id="ink-halo"><stop offset=".55" stop-color="#ffeebb" stop-opacity=".85"/><stop offset="1" stop-color="#ffeebb" stop-opacity="0"/></radialGradient>
    <linearGradient id="ink-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f4f86"/><stop offset=".55" stop-color="#8d7fae"/><stop offset="1" stop-color="#e5a987"/></linearGradient>
    <filter id="ink-water" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="5" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="22" result="g"/><feColorMatrix in="n" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 -1.6 0 1.7" result="m"/><feComposite in="g" in2="m" operator="in"/></filter>
    <filter id="ink-rough" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="3" seed="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5"/></filter>
    <clipPath id="ink-frame"><path d="M30 34Q30 26 38 26H382Q390 26 390 34V452Q390 460 382 460H38Q30 460 30 452z"/></clipPath>
  </defs>
  <g clip-path="url(#ink-frame)">
    <g filter="url(#ink-water)" opacity=".82"><path fill="url(#ink-sky)" d="M10 6H410V480H10z"/></g>
    <circle cx="236" cy="170" r="150" fill="url(#ink-halo)"/><circle cx="236" cy="170" r="88" fill="url(#ink-moon)" stroke="${INK}" stroke-width="1.6" filter="url(#ink-rough)"/>
    <g fill="#c98f3a" opacity=".45"><ellipse cx="262" cy="130" rx="16" ry="11"/><ellipse cx="282" cy="168" rx="9" ry="7"/><ellipse cx="206" cy="222" rx="20" ry="9"/><ellipse cx="190" cy="126" rx="8" ry="6"/></g>
    <g fill="#fff3c4" stroke="${INK}" stroke-width=".6">${star(74, 70, 13)}${star(120, 116, 8, 'late')}${star(350, 66, 11, 'late')}${star(358, 214, 8)}${star(62, 190, 7, 'late')}${star(156, 54, 7)}${star(92, 262, 6)}</g>
    <g class="drift" fill="#f4dfc4" stroke="${INK}" stroke-width="1.3" opacity=".92"><path d="M250 262c-14 0-16-16-3-18 0-14 20-18 26-7 8-9 26-5 26 7 14-1 17 18 2 18z"/><path fill="none" d="M264 250c0-8 10-10 13-4M286 252c0-6 8-8 11-3"/></g>
    <g class="drift late" fill="#ecd0c0" stroke="${INK}" stroke-width="1.3" opacity=".9"><path d="M60 330c-12 0-14-14-2-16 0-12 17-16 22-6 8-8 23-4 22 7 13-1 14 15 1 15z"/><path fill="none" d="M70 319c0-7 9-9 12-3"/></g>
    <path fill="#7f83a8" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" filter="url(#ink-rough)" d="M10 372l46-52 26 22 40-62 44 58 30-28 52 54 44-46 34 30 48-52 50 60v40H10z"/>
    <path fill="none" stroke="${INK}" stroke-width="1" opacity=".7" d="M122 282l-6 28 10 16-5 20M56 322l-3 20 7 14M374 298l-6 24 9 18M292 320l-5 22"/>
    <path fill="#fbf1de" d="M122 281l-13 21 9-3 6 8 7-9 6 5zM374 297l-13 15 9-2 5 7 6-8 5 3z"/>
    <path fill="#5f7d62" stroke="${INK}" stroke-width="1.6" d="M10 392c60-34 120-30 176-6 70-34 150-34 230 2v90H10z"/>
    <g filter="url(#ink-rough)">
      <path fill="#b8a99a" stroke="${INK}" stroke-width="2" stroke-linejoin="round" d="M78 412l4-92h48l5 92z"/>
      <path fill="#7d6d6a" d="M112 412l-2-92h20l5 92z" opacity=".75"/>
      <path fill="#d0c2ae" stroke="${INK}" stroke-width="2" stroke-linejoin="round" d="M74 320v-18h9v8h9v-8h10v8h9v-8h10v8h9v-8h9v18z"/>
      <path fill="#a3322a" stroke="${INK}" stroke-width="2" stroke-linejoin="round" d="M82 302c10-18 18-36 24-58 6 22 14 40 25 58z"/><path fill="#6e1c1c" d="M106 246c6 20 14 38 25 56h-16c-4-18-8-36-9-56z"/>
      <path fill="none" stroke="${INK}" stroke-width="1.1" d="M86 338h12M104 350h12M85 364h10M112 374h14M84 390h14M106 334h10"/>
    </g>
    <path stroke="${INK}" stroke-width="1.8" d="M106 246v-24"/><path class="flag" fill="#e0a52c" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" d="M106 223c8-4 12 3 24-1-3 4-3 7 0 11-10 4-16-3-24 1z"/>
    <path class="glow" fill="#ffd85a" stroke="${INK}" stroke-width="1.5" d="M99 352v-10q6-9 12 0v10z"/><path fill="#4a2a16" stroke="${INK}" stroke-width="1.5" d="M96 412v-17q9-12 18 0v17z"/>
    <path fill="#3f6150" stroke="${INK}" stroke-width="1.8" d="M10 424c50-20 110-18 170-2 80-16 160-14 240 4v60H10z"/>
    <g fill="#27443a" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round" filter="url(#ink-rough)">${fir(52, 442, 74)}${fir(24, 452, 60)}${fir(352, 446, 104)}${fir(384, 456, 82)}${fir(314, 448, 62)}${fir(284, 454, 44)}${fir(150, 446, 40)}</g>
    <path fill="none" stroke="#e8cf9a" stroke-width="7" stroke-linecap="round" d="M104 416c8 14 40 16 60 26 16 8 20 14 18 24"/>
    <g fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" class="drift late"><path d="M318 128q6-7 10 0 5-7 11-1M338 146q5-6 8 0 4-6 9-1M300 108q4-5 7 0 4-5 8-1"/></g>
  </g>
  <g transform="translate(112 96) scale(1.08)"><g class="bob">${WITCH}</g></g>
  <g class="trail" fill="#f2b632" stroke="${INK}" stroke-width=".6">${star(104, 222, 7)}${star(80, 236, 5, 'late')}${star(58, 226, 6)}${star(44, 246, 4, 'late')}</g>
  <g fill="none" stroke="${INK}" filter="url(#ink-rough)"><path stroke-width="2.6" d="M30 34Q30 26 38 26H382Q390 26 390 34V452Q390 460 382 460H38Q30 460 30 452z"/><path stroke-width="1.1" d="M22 26Q22 18 30 18H390Q398 18 398 26V460Q398 468 390 468H30Q22 468 22 460z"/></g>
  <g fill="#a3322a" stroke="${INK}" stroke-width="1.3"><path d="m210 8 10 13-10 13-10-13zM210 451l10 13-10 13-10-13z"/></g>
  <g fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"><path d="M196 21c-14-10-26 4-40-2M224 21c14-10 26 4 40-2M196 464c-14 10-26-4-40 2M224 464c14 10 26-4 40 2"/></g>`, 'frontispiece');

// Her broom, with stars behind it
export const broomDrawing = () => drawing(300, 90, `<g class="bob"><g transform="rotate(-6 150 45)">
  <path fill="#d9a552" stroke="${INK}" stroke-width="2" stroke-linejoin="round" d="M20 46C50 20 82 22 104 34l2 20C82 68 48 72 20 46z"/>
  <path fill="none" stroke="${INK}" stroke-width="1.3" d="M30 46c24-12 48-14 74-8M34 50c24 4 46 4 70-2M46 34c18-4 38-4 58 3M46 58c20 2 40 0 58-7"/>
  <path fill="#8a5a2c" stroke="${INK}" stroke-width="1.8" d="M104 39C160 36 220 40 284 26c6 0 6 8 0 9-62 15-124 12-180 15z"/>
  <path fill="#a3322a" stroke="${INK}" stroke-width="1.6" d="M98 31c5-2 10-2 14 0l1 27c-5 2-10 2-14 0z"/></g></g>
  <g class="trail" fill="#f2b632" stroke="${INK}" stroke-width=".7">${star(14, 22, 9)}${star(30, 78, 7, 'late')}${star(8, 60, 6, 'late')}</g>`);

// Sun and moon as in an old almanac
export const almanac = () => drawing(300, 100, `
  <g class="turn" style="transform-origin:62px 50px"><path fill="#eaa93a" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" d="${rays(62, 50, 12, 44, 27)}"/></g>
  <circle cx="62" cy="50" r="24" fill="#f8d374" stroke="${INK}" stroke-width="1.8"/><path fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" d="M52 46q4-4 8 0M66 46q4-4 8 0M54 57q8 8 17 0M62.500 48v5"/><path fill="#dc7a5c" opacity=".5" d="M48 53h6v3h-6zM71 53h6v3h-6z"/>
  <path fill="#cfd3e6" stroke="${INK}" stroke-width="1.8" d="M250 12a38 38 0 1 0 14 70 32 32 0 1 1-14-70z"/><path fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" d="M221 46q4 3 8 0M224 62q6 3 9-2"/>
  <g fill="#f2b632" stroke="${INK}" stroke-width=".8">${star(262, 42, 10)}${star(280, 66, 7, 'late')}${star(276, 22, 6)}</g>
  <g class="drift" fill="#f6e8cc" stroke="${INK}" stroke-width="1.5"><path d="M130 66c-12 0-14-15-2-17 0-13 18-17 23-6 8-8 23-4 23 7 13-1 14 16 1 16z"/></g>
  <g stroke="#4d6f9a" stroke-width="2" stroke-linecap="round" class="rain"><path d="M134 74l-3 8M146 74l-3 8M158 74l-3 8M170 74l-3 8"/></g>`);
function rays(x, y, n, far, near) {
  const points = Array.from({ length: n * 2 }, (_, i) => {
    const angle = (Math.PI * i) / n;
    const r = i % 2 ? near : far;
    return `${(x + r * Math.cos(angle)).toFixed(1)} ${(y + r * Math.sin(angle)).toFixed(1)}`;
  });
  return `M${points.join('L')}z`;
}

// Potions on a board, for the settings
export const potions = () => drawing(320, 130, `
  <path fill="#8a5a2c" stroke="${INK}" stroke-width="1.8" d="M10 108h300v10H10z"/><path fill="none" stroke="${INK}" stroke-width="1" d="M30 112c40 2 70-1 110 1M190 113c40-2 60 2 100 0"/>
  <g stroke="${INK}" stroke-width="1.8" stroke-linejoin="round">
    <path fill="#efe4c6" d="M52 34h20v22c18 8 24 22 20 36-2 10-8 16-14 16H46c-6 0-12-6-14-16-4-14 2-28 20-36z"/><path fill="#5fb36a" d="M35 80c18-8 34 8 54-1 4 14-3 29-11 29H46c-8 0-13-14-11-28z"/><path fill="#b98a52" d="M54 24h16v12H54z"/>
    <path fill="#efe4c6" d="M138 40h14v18l22 42c2 5-1 8-6 8h-46c-5 0-8-3-6-8l22-42z"/><path fill="#8c55c8" d="M127 80c12 5 24-5 36 0l11 20c2 5-1 8-6 8h-46c-5 0-8-3-6-8z"/><path fill="#b98a52" d="M139 30h12v12h-12z"/>
    <path fill="#efe4c6" d="M212 62h36v40c0 4-2 6-6 6h-24c-4 0-6-2-6-6z"/><path fill="#d9573c" d="M212 78c12-5 24 5 36 0v24c0 4-2 6-6 6h-24c-4 0-6-2-6-6z"/><path fill="#b98a52" d="M216 52h28v11h-28z"/>
  </g>
  <path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7" d="M42 74c1-5 4-9 9-11M130 90l8-15M219 70v18"/>
  <g class="bubbles" fill="#fff6d8" stroke="${INK}" stroke-width="1"><circle cx="58" cy="94" r="3.5"/><circle cx="68" cy="88" r="2.5" class="late"/><circle cx="146" cy="92" r="3"/><circle cx="140" cy="100" r="2" class="late"/><circle cx="230" cy="94" r="3" class="late"/></g>
  <path fill="#f2e6c4" stroke="${INK}" stroke-width="1.8" d="M282 58c2-10 8-14 6-24 8 6 14 14 10 24z" class="flicker" style="fill:#f2a932"/><path fill="#f6ecd2" stroke="${INK}" stroke-width="1.8" d="M278 58h24v50h-24z"/><path fill="none" stroke="${INK}" d="M284 58v12M296 58v18"/>`);

// Her wand, with sparks at its tip
export const wandDrawing = () => drawing(300, 70, `<g transform="rotate(-7 150 35)">
  <path fill="#8a5a2c" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round" d="M22 30c30-4 60 3 92 1 46-3 92-3 140 2 4 1 4 5 0 5-48 4-94 5-140 3-32-2-62 4-92 0-7-2-7-9 0-11z"/>
  <path fill="none" stroke="#e0a52c" stroke-width="3" stroke-linecap="round" d="M34 28c8 4 4 12 12 14M50 28c8 4 4 12 12 14M66 29c8 4 4 11 12 13"/><path fill="none" stroke="${INK}" stroke-width="1.1" d="M104 34c40-2 80 1 130 1"/>
  <circle class="glow" cx="262" cy="35.5" r="15" fill="#ffd85a" opacity=".5"/></g>${SPARK(262, 22, 1.7)}
  <g class="trail" fill="#f2b632" stroke="${INK}" stroke-width=".7">${star(284, 6, 7, 'late')}${star(240, 4, 5)}${star(292, 34, 5)}${star(276, 48, 6, 'late')}</g>`, 'wand-drawing');

// Small signs on the two ways to play
export const handMark = () => drawing(48, 48, group(OPEN), 'mark');
export const mouseMark = () => drawing(48, 48, `<path fill="#f6e6bd" stroke="${INK}" stroke-width="2" d="M13 22c0-9 5-14 11-14s11 5 11 14v8c0 8-5 13-11 13s-11-5-11-13z"/><path fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" d="M13 23h22M24 8v15M24 8c0-4 3-3 5-6"/><path fill="#a3322a" stroke="${INK}" stroke-width="1.4" d="M22.200 13h3.600v6h-3.6z"/>`, 'mark');
