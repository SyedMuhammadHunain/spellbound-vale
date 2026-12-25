// The life of a boss: a wide golden bar at the top of the screen, with his name. Any boss can use it.

const LAGS = 0.6; // seconds until the light rest of a hit runs out

const STYLE = `
#boss-bar { position: fixed; left: 50%; top: 5.6em; width: min(38em, 62vw); translate: -50% -.8em; opacity: 0; transition: opacity .5s, translate .5s; pointer-events: none; font-size: clamp(14px, .55rem + 7px, 24px); text-align: center; z-index: 2; }
#boss-bar.shown { opacity: 1; translate: -50% 0; }
#boss-bar b { display: block; margin-bottom: .25em; font: bold 1.15em 'Palatino Linotype', 'Book Antiqua', Palatino, serif; letter-spacing: .12em; color: #ffe7a8; text-shadow: 0 0 .5em #7a2bd0, 0 .1em .15em #1a0a24, 0 0 .1em #1a0a24; }
#boss-bar .frame { position: relative; height: .95em; border: .16em solid #3b2312; border-radius: .5em; background: #24121e; box-shadow: 0 0 0 .14em #e9b440, 0 0 0 .26em #3b2312, 0 .25em .5em #0008; }
#boss-bar .frame i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: .3em; }
#boss-bar .rest { background: #fff1cc; }
#boss-bar .life { background: linear-gradient(#fff0b8, #f0b838 45%, #a9661a); }
#boss-bar .half { position: absolute; top: -.34em; bottom: -.34em; width: .24em; margin-left: -.12em; background: #e9b440; border: .08em solid #3b2312; border-radius: .2em; }
body.calm #boss-bar { transition-duration: .01s; }
@media (max-width: 1100px) { #boss-bar { top: 4.6em; width: 56vw; } }
`;

export function createBossBar(document) {
  const style = document.createElement('style');
  style.textContent = STYLE;
  const element = document.createElement('div');
  element.id = 'boss-bar';
  element.innerHTML = '<b></b><div class="frame"><i class="rest"></i><i class="life"></i></div>';
  document.head.append(style);
  document.body.append(element);
  const [name, rest, life, frame] = ['b', '.rest', '.life', '.frame'].map((s) => element.querySelector(s));
  let marks = [];
  // A mark where each further form begins
  function setMarks(shares) {
    for (const mark of marks) mark.remove();
    marks = shares.map((share) => {
      const mark = document.createElement('span');
      mark.className = 'half';
      mark.style.left = `${(share * 100).toFixed(1)}%`;
      frame.append(mark);
      return mark;
    });
  }
  let shown = 1;
  let late = 1;
  let waits = 0;
  let isShown = false;

  return {
    element,
    get isShown() { return isShown; },
    // share: of his life, from 0 to 1. forms: the shares at which he changes
    show(who, share = 1, forms = [0.5]) {
      setMarks(forms);
      name.textContent = who;
      shown = late = share;
      isShown = true;
      element.classList.toggle('shown', true);
    },
    hide() {
      isShown = false;
      element.classList.toggle('shown', false);
    },
    update(dt, share) {
      if (!isShown) return;
      if (share < shown - 0.001) waits = LAGS;
      shown = share;
      waits -= dt;
      if (waits <= 0) late += (shown - late) * (1 - Math.exp(-dt * 5));
      late = Math.max(late, shown);
      life.style.width = `${(shown * 100).toFixed(2)}%`;
      rest.style.width = `${(late * 100).toFixed(2)}%`;
    },
    remove() {
      element.remove();
      style.remove();
    },
  };
}
