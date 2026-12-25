// The drawings that the twelve secrets leave in her book. Brown ink with a little water colour, 100 by 80.
const INK = '#3b2312';
const line = (d, width = 1.8) => `<path fill="none" stroke="${INK}" stroke-width="${width}" d="${d}"/>`;
const shape = (fill, d, width = 1.8) => `<path fill="${fill}" stroke="${INK}" stroke-width="${width}" d="${d}"/>`;
const dot = (x, y, r = 1.6, fill = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const wash = (color, d) => `<path fill="${color}" opacity=".45" d="${d}"/>`;

const DRAWINGS = {
  pond: wash('#7fb6c4', 'M6 62c14-10 74-12 88 0-10 14-76 14-88 0z') + line('M10 66c20 7 58 8 80 0M20 60c6-2 10-2 14 0', 1.2)
    + shape('#7fae5a', 'M28 60c-4-14 6-24 22-24s26 10 22 24c-6 6-38 6-44 0z') + shape('#8fbe68', 'M33 40c-4-8 6-14 10-7M67 40c4-8-6-14-10-7')
    + dot(39, 37, 2.2) + dot(61, 37, 2.2) + line('M38 49c7 6 17 6 24 0') + shape('#f0b93a', 'M40 28l-2-13 7 6 5-9 5 9 7-6-2 13z') + line('M24 62l-6 4M76 62l6 4'),
  waterfall: wash('#8a7a68', 'M8 8c24-6 64-4 84 2 4 24 2 44-4 64-26 4-56 4-78-2-4-20-4-44-2-64z') + line('M14 6c-6 22-4 48 0 68M86 6c6 24 4 46-2 68M22 4c-3 24-2 50 1 72', 1.3)
    + shape('#b8483a', 'M38 66c-4-8-8-14-11-20 0-4 5-4 7 0l4 6-4-26c0-4 6-5 7 0l4 20 1-26c0-4 7-4 7 0l1 26 5-22c1-4 7-3 6 1l-4 26 5-7c3-3 7 0 5 4-4 8-8 14-13 20-5 3-15 3-20-2z'),
  mountain: wash('#8fa6c8', 'M4 74L36 34l10 8 12-22 38 54z') + shape('#e9edf0', 'M58 18L44 42l7-3 5 6 6-7 6 5 5-3z') + line('M4 74l32-40 9 8 13-24 38 56M30 60l8-10M66 60l-5-12M74 70l-8-12')
    + line('M58 18V2') + shape('#c0392b', 'M58 3c8-3 10 3 19 0-2 3-2 5 0 9-9 3-11-3-19 0z'),
  lake: wash('#5f9fb4', 'M6 10h88v60H6z') + shape('#e9c9b0', 'M20 58c2-18 16-28 30-28s28 10 30 28c-14 8-46 8-60 0z') + line('M50 30v32M36 34l-6 26M64 34l6 26M27 42l-4 14M73 42l4 14', 1.2)
    + `<circle cx="50" cy="52" r="10" fill="#fdeef4" stroke="${INK}" stroke-width="1.8"/>` + line('M45 48c1-3 3-4 6-4', 1.4) + shape('#e08a4a', 'M12 22c6-7 14-6 19 0-5 6-13 7-19 0l-7-5v10z', 1.4) + dot(25, 21, 1.2) + line('M80 24c2-2 2-4 0-6M86 16c2-2 2-4 0-6', 1.1),
  ice: wash('#9fd4ea', 'M20 74L14 34l16-24 24-6 24 10 10 30-10 30z') + line('M20 74L14 34l16-24 24-6 24 10 10 30-10 30zM14 34l22 6M30 10l6 30M54 4l-4 20M78 14L64 40M88 44L64 40', 1.2)
    + line('M50 70V44') + shape('#5f9f5a', 'M50 60c-9 0-12-5-13-9 8 0 12 3 13 9zM50 64c8-1 11-5 12-9-7 0-11 4-12 9z', 1.4) + shape('#d8475c', 'M50 46c-9 0-13-6-11-15 3 1 4 2 5 4 1-5 3-8 6-10 3 2 5 5 6 10 1-2 2-3 5-4 2 9-2 15-11 15z') + line('M46 37c2 4 6 4 8 0', 1.2),
  bridge: wash('#a59a86', 'M6 14h88v54H6z') + line('M6 14h88M6 32h88M6 50h88M6 68h88M30 14v18M66 14v18M18 32v18M82 32v18M36 50v18M70 50v18', 1.1)
    + shape('#c9473c', 'M37 56C22 45 20 35 27 31c5-2 9 1 10 5 2-4 6-7 10-5 7 4 5 14-10 25z') + shape('#e0a34a', 'M64 56C49 45 47 35 54 31c5-2 9 1 10 5 2-4 6-7 10-5 7 4 5 14-10 25z') + line('M58 38c4 3 8 3 12 0M58 43c4 3 8 3 12 0', 1.1),
  bell: wash('#d9b45a', 'M20 60c10-6 10-34 18-46h24c8 12 8 40 18 46z') + shape('#e2b04a', 'M22 58c9-6 8-30 16-40 7-7 17-7 24 0 8 10 7 34 16 40z') + line('M22 58h56M50 14V5M42 5h16M34 30c10 3 22 3 32 0')
    + shape('#9a8878', 'M26 73c0-8 8-11 14-8 5-3 9 0 9 4l-3 4zM58 73c0-7 7-10 12-7 5-2 8 0 8 4l-2 3z', 1.5) + dot(45, 68, 1.1) + dot(75, 69, 1.1) + line('M26 73c-8 1-12-2-14-6M58 73c-4 1-6 0-8-1', 1.3),
  scarecrow: wash('#e6c56a', 'M4 58c20-6 70-6 92 0v18H4z') + line('M10 74v-14M18 76V58M82 76V58M90 74V60M26 76V62M74 76V62', 1.2) + line('M50 78V34M16 40h68', 3)
    + shape('#4f7fae', 'M30 34h40l-4 28H34z') + shape('#efdcae', 'M40 24c0-9 20-9 20 0s-20 11-20 0z') + shape('#a8743c', 'M30 18c10-3 30-3 40 0-8 3-32 3-40 0zM40 16l4-12h12l4 12z') + dot(46, 23, 1.2) + dot(54, 23, 1.2) + line('M45 27c3 2 7 2 10 0', 1.2)
    + shape('#fff6e0', 'M52 44h16v11H52z', 1.4) + line('M52 44l8 6 8-6', 1.2) + shape('#2f2a33', 'M78 38c0-6 6-8 10-5l5 1-4 3c0 5-7 6-11 1z', 1.2),
  ruin: wash('#9aa79a', 'M8 66h84v8H8z') + shape('#b7bcc4', 'M28 66V38c0-16 10-24 22-24s22 8 22 24v28z') + line('M50 14v52M28 42h44') + shape('#2f2a33', 'M33 42h14v6H33zM53 42h14v6H53z', 1.2) + line('M36 54v6M42 54v6M58 54v6M64 54v6', 1.4)
    + shape('#c79a5a', 'M32 16c6 6 30 6 36 0-2 8-8 11-18 11s-16-3-18-11z') + shape('#dfeef0', 'M40 15c0-7 8-7 8 0zM48 14c0-8 8-8 8 0zM56 15c0-7 7-7 7 0z', 1.4) + line('M30 18c8 5 32 5 40 0M28 14l8 4M72 14l-8 4', 1.2),
  chapel: wash('#b9ad98', 'M6 60c20-5 68-5 88 0v12H6z') + line('M6 62h88M24 62v10M46 62v10M70 62v10', 1.2) + shape('#d98a45', 'M20 58c-2-16 14-26 34-24 18 1 28 10 26 22-14 7-46 7-60 2z') + shape('#e39a55', 'M60 54c-3-8 1-17 8-19l2-7 6 5h5l6-5 1 8c4 5 3 13-3 17-8 5-20 5-25 1z')
    + line('M70 45c2 2 4 2 5 0M80 45c2 2 4 2 5 0M77 49l1 1 1-1M20 58c10 6 28 6 38 1M32 36l2 7M41 34l1 7M50 34v6', 1.3) + line('M44 22c5 0 0 7 6 7M34 12c7 0 0 9 8 9', 1.3),
  glade: wash('#9fb8d8', 'M4 62c22-12 70-12 92 0v14H4z') + shape('#f4f6ff', 'M24 46c0-9 14-10 26-8l8-2 4-18 10-3 9 7-2 5-9-1-4 14c0 8-6 12-12 12H40c-10 0-16-2-16-6z')
    + line('M34 52l-3 21M42 52l2 21M52 52l-2 21M58 50l5 23', 2.2) + shape('#e8ecfb', 'M24 45c-6-2-7 4-4 7z') + line('M66 16c-2-6-7-8-10-7M62 9V3M72 15c0-7 5-9 9-9M76 8l-1-6', 1.5) + dot(73, 19, 1.3)
    + dot(12, 68, 2.4, '#f6d04a') + dot(22, 73, 2, '#e88aa0') + dot(80, 70, 2.4, '#c79bff') + dot(90, 66, 2, '#f6d04a') + line('M14 24l2 2 2-2-2-2zM36 14l2 2 2-2-2-2z', 1),
  tower: wash('#8f7ab0', 'M6 8h88v62H6z') + shape('#4a4458', 'M30 72V30l6 4 5-12 7 9 6-5 4 10 8-6v42z') + shape('#2f2a33', 'M45 72V58c0-8 10-8 10 0v14z', 1.2) + shape('#f0c95a', 'M38 40h7v9h-7z', 1.2)
    + line('M30 46h36M30 60h15M55 60h11M42 30v10M58 46v14', 1) + shape('#5a5468', 'M70 72l4-9 8 2 3 7zM16 72l3-6 8 1v5z', 1.4) + shape('#a24bff', 'M76 30c-6-6 0-10 0-18 5 6 9 12 4 18-1 2-3 2-4 0z', 1.3) + line('M18 20c3-3 5-3 7 0 2-3 4-3 7 0', 1.3),
};

// own: the drawing of a page of a region; without one, a star
const STAR = '<path d="M50 12l8 22 23 1-18 15 6 23-19-13-19 13 6-23-18-15 23-1z"/>';
export const secretDrawing = (id, own = STAR) => `<svg class="secret" viewBox="0 0 100 80" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${DRAWINGS[id] ?? own}</svg>`;
