// The pictures of the spells, painted with light and shadow. 48 by 48.
// What has a class moves while the spell is chosen, see style.css.

// A soft change of colour. stops: [place, colour]...
const shade = (id, stops, isRound = false, spot = '') => {
  const kind = isRound ? 'radialGradient' : 'linearGradient';
  const places = stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('');
  return `<${kind} id="${id}" ${spot || (isRound ? '' : 'x1="0" y1="0" x2="0.6" y2="1"')}>${places}</${kind}>`;
};
// The coloured ground behind each picture, lit from above
const ground = (id, light, dark) => `
    <defs>${shade(`${id}-ground`, [[0, light], [1, dark]], true, 'cx=".5" cy=".3" r=".75"')}</defs>
    <circle cx="24" cy="24" r="24" fill="url(#${id}-ground)"/>`;

const PICTURES = {
  // A ball that flies down to the left, with its flames behind it
  fireball: `${ground('fire', '#8e2a1c', '#2a0b12')}
    <defs>${shade('fire-tail', [[0, '#d8301a'], [1, '#ff9a2e']])}${shade('fire-ball', [[0, '#fffbe0'], [0.35, '#ffd95a'], [0.75, '#ff8a24'], [1, '#d23a16']], true, 'cx=".4" cy=".4" r=".65"')}</defs>
    <path class="flicker" fill="url(#fire-tail)" stroke="#4a0d0d" stroke-width="1.2" stroke-linejoin="round" d="M9 27C10 17 21 15 24 5c4 4 4 7 3 10 5-2 9-6 14-7-1 5-5 9-8 13 4 0 6-1 9 0-3 5-7 6-10 9-1 8-8 12-14 11C12 40 8 34 9 27z"/>
    <path class="flicker late" fill="#ffc845" d="M13 27c2-7 9-8 12-14 1 4 0 6-1 8 4-1 7-4 10-5-2 5-6 7-8 11 1 7-4 11-9 10-3-1-5-5-4-10z"/>
    <circle cx="19" cy="30" r="8.2" fill="url(#fire-ball)"/>
    <ellipse cx="16.4" cy="27" rx="2.6" ry="1.8" fill="#fff" opacity=".85" transform="rotate(-35 16.4 27)"/>`,
  // A heavy bolt with a light and a dark side
  lightning: `${ground('bolt', '#2a5fa8', '#0b1638')}
    <defs>${shade('bolt-light', [[0, '#ffffff'], [0.5, '#bfe6ff'], [1, '#54acff']])}</defs>
    <path fill="none" stroke="#7cc4ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity=".9" d="m9 14 4 3-2 4 4 3M39 25l-4 3 3 4-4 4"/>
    <g class="strike">
      <path fill="#12306e" stroke="#0a1d4a" stroke-width="2.4" stroke-linejoin="round" d="M30 4 13 26h9l-5 18 20-25h-9l7-15z"/>
      <path fill="url(#bolt-light)" d="M30 4 13 26h9l-5 18 20-25h-9l7-15z"/>
      <path fill="#2f7fe0" d="M35 4h-3l-8 17h8L17 44l20-25h-9z"/>
      <path fill="#fff" d="M29.5 6.500 17 23.500l2.500.2L31 6z"/>
    </g>`,
  // A lifted stone inside two rings of light
  telekinesis: `${ground('lift', '#6a3bb0', '#1c0f3d')}
    <path class="orbit" fill="none" stroke="#a66bff" stroke-width="3" stroke-linecap="round" d="M8 28c-3-6 5-11 16-11s19 5 16 11"/>
    <g class="float">
      <path fill="#7a6c94" stroke="#251640" stroke-width="1.8" stroke-linejoin="round" d="m14 18 7-8 10 1 5 8-2 10-9 6-9-3-4-7z"/>
      <path fill="#efe6ff" d="m14 18 7-8 10 1-6 6z"/>
      <path fill="#b9a8d8" d="m14 18 11-1 1 9-10 6-4-7z"/>
      <path fill="#574a72" d="m26 26 8 3-9 6-9-3z"/>
      <path fill="#d2c4ec" d="m36 40 3-2 2 2-2 3zM8 38l2.500-1.500 2 2-2 2z"/>
    </g>
    <path class="orbit late" fill="none" stroke="#e3c4ff" stroke-width="3" stroke-linecap="round" d="M8 28c2 5 9 8 16 8s14-3 16-8"/>`,
  // A whirl of cloud, wide above and thin below
  storm: `${ground('wind', '#5b7f96', '#152230')}
    <defs>${shade('wind-cloud', [[0, '#ffffff'], [0.55, '#dbe8f2'], [1, '#8aa2b8']], false, 'x1="0" y1="0" x2="1" y2="0"')}</defs>
    <g fill="url(#wind-cloud)" stroke="#22384c" stroke-width="1.3">
      <path class="whirl" d="M22 44c-2-2 0-4 3-4s6 2 4 3-5 2-7 1z"/>
      <path class="whirl late" d="M17 37c-1-4 4-5 9-5s8 2 7 4-5 3-9 3-6-1-7-2z"/>
      <path class="whirl" d="M12 29c-1-5 5-7 13-7s13 2 12 6-7 5-13 5-11-1-12-4z"/>
      <path class="whirl late" d="M7 19C5 13 13 10 24 10s19 3 17 8-8 6-17 6S9 23 7 19z"/>
    </g>
    <path fill="#4c667c" d="M12 16.500c0-3 6-4 12-4s12 1 12 3.500-6 3.500-12 3.500-12-1-12-3z"/>
    <path fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" d="M11 21.500c4 1.500 9 2 14 1.500M15 30.500c3 1.200 6 1.500 10 1.200M20 37.500c2 .6 4 .7 6 .4"/>`,
  // Two young leaves and small lights
  heal: `${ground('leaf', '#2f8a4c', '#0a2a1c')}
    <defs>${shade('leaf-dark', [[0, '#7fe87a'], [1, '#1f9a48']])}${shade('leaf-light', [[0, '#e6ffb8'], [1, '#5fd45f']])}</defs>
    <path fill="none" stroke="#0c3a20" stroke-width="5.4" stroke-linecap="round" d="M24 42c-1-7 0-12 1-17"/>
    <path fill="none" stroke="#a4e878" stroke-width="2.800" stroke-linecap="round" d="M24 42c-1-7 0-12 1-17"/>
    <g class="sway">
      <path fill="url(#leaf-dark)" stroke="#0c3a20" stroke-width="1.6" stroke-linejoin="round" d="M24 31C12 32 6 25 6 14c11 0 18 6 18 17z"/>
      <path fill="#157a3a" opacity=".55" d="M24 31C12 32 6 25 6 14z"/>
      <path fill="none" stroke="#d8ffc8" stroke-width="1.400" stroke-linecap="round" d="M22 29C18 23 14 19 9 16"/>
    </g>
    <g class="sway late">
      <path fill="url(#leaf-light)" stroke="#0c3a20" stroke-width="1.6" stroke-linejoin="round" d="M25 26C24 13 31 6 43 6c0 13-6 20-18 20z"/>
      <path fill="#35b352" opacity=".5" d="M25 26C37 26 43 19 43 6z"/>
      <path fill="none" stroke="#fbffe8" stroke-width="1.400" stroke-linecap="round" d="M27 24c4-6 8-10 13-15"/>
    </g>
    <path class="twinkle" fill="#fffbd0" d="m36 31 1.300 3.700L41 36l-3.700 1.300L36 41l-1.300-3.700L31 36l3.700-1.300zM13 35l.8 2.200L16 38l-2.200.8L13 41l-.8-2.200L10 38l2.200-.8z"/>`,
  // A golden blade of light
  slash: `${ground('blade', '#7c2a78', '#240a2c')}
    <defs>${shade('blade-gold', [[0, '#fff3b0'], [0.5, '#ffc93c'], [1, '#d9701a']], false, 'x1="1" y1="0" x2="0" y2="1"')}</defs>
    <path fill="none" stroke="#e88ad8" stroke-width="1.800" stroke-linecap="round" opacity=".8" d="M10 26C15 18 22 12 30 9M20 42c8-3 15-9 20-17"/>
    <g class="cut">
      <path fill="url(#blade-gold)" stroke="#5a1f0c" stroke-width="1.500" stroke-linejoin="round" d="M4 43C9 27 24 10 45 4 41 23 24 39 4 43z"/>
      <path fill="#fffbe6" d="M10 38C16 27 27 15 40 9 34 21 23 32 10 38z"/>
    </g>
    <path class="twinkle" fill="#fff6c8" d="m36 32 1.200 3.300 3.300 1.200-3.300 1.200L36 41l-1.200-3.300-3.300-1.200 3.300-1.200zM12 9l1 2.700 2.700 1-2.700 1L12 16.400l-1-2.700-2.700-1 2.700-1z"/>`,
  // Sharp crystals of ice
  ice: `${ground('ice', '#3d8fb8', '#0b2440')}
    <defs>${shade('ice-light', [[0, '#ffffff'], [0.5, '#c9f6ff'], [1, '#74cfee']])}${shade('ice-side', [[0, '#8fe0f7'], [1, '#2f8fc4']])}</defs>
    <g stroke="#0d3a5c" stroke-width="1.5" stroke-linejoin="round">
      <path fill="url(#ice-side)" d="M15 40 6 24l3-8 6 5 6 17zM33 40l9-14-1-9-7 5-6 16z"/>
      <path fill="url(#ice-light)" d="M24 43 15 32l1-17 8-11 8 11 1 17z"/>
    </g>
    <path fill="#4fb4de" d="m24 43 9-11-1-17-8-11 2 14z"/>
    <path fill="#fff" d="m24 5-7 10.500-.8 13L20.500 17z"/>
    <path fill="none" stroke="#e9fdff" stroke-width="1.500" stroke-linecap="round" d="m9 20 3 9M39 21l-3 8M12 43h24"/>
    <path class="twinkle" fill="#fff" d="m37 6 1.200 3.300 3.300 1.200-3.300 1.200L37 15l-1.200-3.300-3.300-1.200 3.300-1.200zM8 33l.8 2.200L11 36l-2.200.8L8 39l-.8-2.200L5 36l2.200-.8z"/>`,
  // A black ball in a glowing, tilted ring
  hole: `${ground('hole', '#5a2338', '#12060f')}
    <defs>${shade('hole-ring', [[0, '#fff0d0'], [0.45, '#ff9a6a'], [1, '#d8303a']])}</defs>
    <g class="whirl" fill="none" stroke-linecap="round">
      <path stroke="#ff8a70" stroke-width="1.700" opacity=".8" d="M7 13C11 7 18 4 26 5M41 35c-4 6-11 9-19 8"/>
      <path stroke="#ffd0b0" stroke-width="1.300" opacity=".8" d="M12 16c3-4 7-6 12-6M36 32c-3 4-7 6-12 6"/>
    </g>
    <path fill="none" stroke="url(#hole-ring)" stroke-width="4" d="M10 30c-6-1-5-5 1-9 8-5 22-7 28-4 4 2 1 6-3 9"/>
    <circle cx="24" cy="24" r="11" fill="#050208" stroke="#ff7a5c" stroke-width="1.600"/>
    <path fill="none" stroke="#fff3dc" stroke-width="1.500" stroke-linecap="round" d="M15.500 19c1.500-3 4.500-5 8-5"/>
    <path class="orbit" fill="none" stroke="url(#hole-ring)" stroke-width="4" stroke-linecap="round" d="M9 29c7 3 20 1 29-5"/>`,
  // A heavy purple ball with dark lightning
  ball: `${ground('orb', '#7a2a9c', '#1a0630')}
    <defs>${shade('orb-ball', [[0, '#ffffff'], [0.25, '#ffb0fa'], [0.6, '#d53cf5'], [1, '#5a0fa0']], true, 'cx=".38" cy=".34" r=".7"')}</defs>
    <path fill="none" stroke="#ff9af5" stroke-width="1.600" stroke-linecap="round" opacity=".7" d="M5 20C8 11 15 5 24 5M43 28c-3 9-10 15-19 15"/>
    <g class="float"><circle cx="24" cy="24" r="13" fill="url(#orb-ball)" stroke="#2a0650" stroke-width="1.600"/>
    <ellipse cx="19.500" cy="18.500" rx="3.200" ry="2.200" fill="#fff" opacity=".9" transform="rotate(-35 19.500 18.500)"/></g>
    <path class="flicker" fill="none" stroke="#1c0436" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round" d="m8 30 6-2-1 5 7-1M31 8l-1 6 5-1-2 6 6 1M28 41l1-5 5 1 1-6"/>`,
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
