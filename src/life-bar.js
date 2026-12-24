// Her life: a glass tube with red potion in a gold frame, at the bottom left. It is only there when it matters.
// And the marks round the aim that say from where something is about to strike.

const [LEFT, WIDE] = [92, 292]; // of the tube, in the picture
const TOP = 40; // of the potion
const HIGH = 34;
const LAGS = 0.55; // seconds until the light rest of a hit runs out
const MARKS = 4;

const PICTURE = `
<svg viewBox="0 0 420 116" aria-hidden="true">
  <defs>
    <linearGradient id="life-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".3" stop-color="#e9b440"/><stop offset=".62" stop-color="#b9741f"/><stop offset="1" stop-color="#f0c05a"/></linearGradient>
    <linearGradient id="life-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a6a"/><stop offset=".35" stop-color="#e02a3c"/><stop offset="1" stop-color="#7d0c28"/></linearGradient>
    <linearGradient id="life-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2030"/><stop offset=".5" stop-color="#24121e"/><stop offset="1" stop-color="#4a2c3a"/></linearGradient>
    <radialGradient id="life-ball" cx=".4" cy=".32" r=".75"><stop offset="0" stop-color="#ff9a86"/><stop offset=".45" stop-color="#d9203a"/><stop offset="1" stop-color="#6b0a26"/></radialGradient>
    <clipPath id="life-tube"><path d="M70 40 H372 Q391 40 391 57 T372 74 H70 Z"/></clipPath>
  </defs>
  <g stroke="#3b2312" stroke-linejoin="round" stroke-linecap="round">
    <path d="M66 33 H374 Q400 34 400 57 T374 81 H66 Z" fill="url(#life-gold)" stroke-width="4"/>
    <path d="M70 40 H372 Q391 40 391 57 T372 74 H70 Z" fill="url(#life-glass)" stroke-width="3"/>
  </g>
  <g clip-path="url(#life-tube)">
    <path class="rest" fill="#ffd9a0"/>
    <path class="potion" fill="url(#life-red)"/>
    <path class="edge" fill="none" stroke="#ffc2ae" stroke-width="3" stroke-linecap="round"/>
    <g class="bubbles" fill="#ffd0c2"><circle r="3.2" cy="66"/><circle r="2" cy="66"/><circle r="2.6" cy="66"/><circle r="1.7" cy="66"/></g>
    <path d="M98 47 H366 Q376 47 380 51" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>
    <path d="M110 69 H340" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".16"/>
  </g>
  <g stroke="#3b2312" stroke-linejoin="round" stroke-linecap="round">
    <g fill="url(#life-gold)" stroke-width="3">
      <path d="M150 31 q7 -5 14 0 V83 q-7 5 -14 0 Z M246 31 q7 -5 14 0 V83 q-7 5 -14 0 Z M336 31 q7 -5 14 0 V83 q-7 5 -14 0 Z"/>
      <path d="M396 57 C408 39 417 45 412 51 C420 51 420 63 412 63 C417 69 408 75 396 57 Z"/>
      <circle cx="52" cy="58" r="47" stroke-width="4"/>
      <path d="M52 3 l8 9 -8 8 -8 -8 Z M52 96 l8 9 -8 8 -8 -9 Z M2 58 l9 -7 7 7 -7 7 Z"/>
    </g>
    <circle cx="52" cy="58" r="36" fill="url(#life-ball)" stroke-width="3.5"/>
  </g>
  <path d="M27 47 Q33 30 50 27" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>
  <circle cx="27" cy="59" r="3.4" fill="#fff" opacity=".7"/>
  <path class="heart" d="M52 79 C31 64 32 46 43 45 C48 45 51 49 52 53 C53 49 56 45 61 45 C72 46 73 64 52 79 Z" fill="#ffe9a6" stroke="#3b2312" stroke-width="3.5" stroke-linejoin="round"/>
</svg>`;

// element: the empty place on the page. calm(): whether nothing should shake
export function createLifeBar(element, marksElement) {
  element.innerHTML = PICTURE;
  const [potion, rest, edge] = ['potion', 'rest', 'edge'].map((name) => element.querySelector(`.${name}`));
  const bubbles = [...element.querySelectorAll('.bubbles circle')];
  marksElement.innerHTML = '<i></i>'.repeat(MARKS);
  const marks = [...marksElement.children];
  let shown = 1; // the potion, from 0 to 1
  let late = 1; // the light rest behind it
  let waits = 0;
  let swing = 0; // how much it sloshes
  let time = 0;

  const line = (share, height) => { // its surface is a little wave
    const x = LEFT + (WIDE + 6) * share;
    const bend = swing * Math.sin(time * 13) * 9 + Math.sin(time * 2.2) * 1.6;
    const [top, bottom] = [TOP - 2, TOP + HIGH + 2];
    return { front: `M${x + bend} ${top} Q${x + 6 + height} ${(top + bottom) / 2} ${x - bend} ${bottom}`, back: `L60 ${bottom} V${top} Z` };
  };

  return {
    // life: from 0 to 1. dangers: [{ angle, near }], see combat.js
    update(dt, { life, isShown, dangers = [], isCalm = false }) {
      element.classList.toggle('shown', isShown);
      element.classList.toggle('low', isShown && life < 0.3);
      marks.forEach((mark, i) => {
        const danger = dangers[i];
        mark.style.opacity = danger ? 0.35 + 0.65 * danger.near : 0;
        if (danger) mark.style.transform = `rotate(${danger.angle}rad) translateY(${-8.5 + 1.6 * danger.near}em) scale(${0.8 + 0.5 * danger.near})`;
      });
      if (!isShown) {
        shown = late = life;
        return;
      }
      time += dt;
      if (life < shown - 0.02) {
        waits = LAGS;
        swing = isCalm ? 0 : 1;
        if (!isCalm) element.animate([0, -5, 4, -3, 2, 0].map((x) => ({ translate: `${x}px ${x / 2}px` })), 320);
      }
      if (life > shown + 0.2) swing = isCalm ? 0 : 0.7; // a healing spell
      shown += (life - shown) * (1 - Math.exp(-dt * 14));
      swing *= Math.exp(-dt * 2.4);
      waits -= dt;
      if (waits <= 0) late += (shown - late) * (1 - Math.exp(-dt * 5));
      late = Math.max(late, shown);
      const now = line(shown, 0);
      const before = line(late, 0);
      potion.setAttribute('d', now.front + now.back);
      rest.setAttribute('d', before.front + before.back);
      edge.setAttribute('d', now.front);
      edge.style.opacity = shown > 0.01 ? 0.9 : 0;
      bubbles.forEach((bubble, i) => {
        const way = (time * (0.28 + i * 0.07) + i * 0.37) % 1;
        const x = LEFT + 14 + ((i * 0.27 + Math.floor(time * (0.28 + i * 0.07) + i * 0.37) * 0.31) % 1) * WIDE * 0.95;
        bubble.setAttribute('cx', x);
        bubble.setAttribute('cy', TOP + HIGH - way * (HIGH - 4));
        bubble.style.opacity = x < LEFT + WIDE * shown - 8 ? 0.75 * Math.sin(way * Math.PI) : 0;
      });
    },
  };
}
