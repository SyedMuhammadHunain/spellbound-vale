// The painted faces of the people, in the manner of anime: one strip of pictures for each, with all their expressions.
import * as THREE from 'three';

export const FACES = ['calm', 'blink', 'happy', 'talk', 'afraid', 'sad'];
const SIZE = 224; // of one picture, in pixels
const INK = '#3a2430';

// look: { skin, face: { eyes, eye, brow, brows, mouth, blush, freckles, old, lashes, stubble, lids }, hairColor }
// 0, 0 is the middle of the head, 1 is as far as its edge.
export function paintFace(context, expression, { skin, hairColor, face }) {
  const c = context;
  const { eyes = '#5a7a3a', eye = 1, brow = 1, tilt = 0, brows = hairColor, mouth = 'smile', blush = 0.35, freckles, old, lashes, stubble, lids = 0, lips } = face;
  const wide = 0.355;
  const at = -0.1; // height of the eyes; down is more
  const ellipse = (x, y, rx, ry, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); };
  const line = (width, color, ...points) => {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 4) c.quadraticCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3]);
    [c.lineWidth, c.strokeStyle, c.lineCap] = [width, color, 'round'];
    c.stroke();
  };
  const warm = new THREE.Color(skin).lerp(new THREE.Color('#d9483a'), 0.38).getStyle();
  const shade = new THREE.Color(skin).lerp(new THREE.Color('#8a4a52'), 0.42).getStyle();

  if (stubble) {
    c.globalAlpha = 0.2;
    c.fillStyle = hairColor;
    ellipse(0, 0.62, 0.42, 0.36);
    c.fill();
  }
  const pink = Math.min(1, blush + (expression === 'happy' ? 0.25 : 0));
  for (const side of [-1, 1]) {
    const glow = c.createRadialGradient(side * 0.5, 0.2, 0, side * 0.5, 0.2, 0.2);
    glow.addColorStop(0, warm);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = pink * 0.8;
    c.fillStyle = glow;
    c.fillRect(-1, -0.3, 2, 1);
  }
  c.globalAlpha = 1;
  if (freckles) {
    c.fillStyle = shade;
    for (const [x, y] of [[0.36, 0.13], [0.46, 0.18], [0.55, 0.12], [0.42, 0.24], [0.27, 0.19]]) for (const side of [-1, 1]) { ellipse(x * side, y, 0.014, 0.014); c.fill(); }
  }
  // The nose: only its shadow
  line(0.028, shade, -0.045, 0.235, 0.01, 0.275, 0.06, 0.232);
  if (old) {
    c.globalAlpha = 0.55;
    for (const side of [-1, 1]) {
      line(0.02, shade, side * 0.2, 0.2, side * 0.33, 0.3, side * 0.34, 0.46);
      line(0.018, shade, side * 0.22, at + 0.21, side * 0.36, at + 0.27, side * 0.5, at + 0.19);
      line(0.016, shade, side * 0.63, at + 0.02, side * 0.68, at - 0.02, side * 0.71, at - 0.06);
      line(0.016, shade, side * 0.63, at + 0.07, side * 0.69, at + 0.08, side * 0.73, at + 0.07);
    }
    line(0.016, shade, -0.25, -0.5, 0, -0.54, 0.25, -0.5);
    c.globalAlpha = 1;
  }

  const open = { calm: 1 - lids * 0.35, talk: 1 - lids * 0.3, afraid: 1.18, sad: 0.8, blink: 0, happy: 0 }[expression];
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * wide, at);
    c.scale(side, 1); // the outer corner of each eye is now to the right
    const [w, h] = [0.155 * eye, 0.185 * eye * open];
    if (open === 0) {
      if (expression === 'happy') line(0.042, INK, -w, 0.06, 0, -0.13, w * 1.1, 0.06);
      else line(0.04, INK, -w, 0.05, 0, 0.12, w * 1.1, 0.04);
      if (lashes) line(0.03, INK, w * 0.95, 0.05, w * 1.2, 0.06, w * 1.42, 0.01);
    } else {
      c.save();
      c.beginPath(); // the shape of the eye: flatter above when it is tired
      c.moveTo(-w, 0.02);
      c.bezierCurveTo(-w * 0.8, -h * 1.15, w * 0.7, -h * 1.25, w, -0.03);
      c.bezierCurveTo(w * 0.85, h * 0.95, -w * 0.7, h * 1.02, -w, 0.02);
      c.fillStyle = '#fffaf4';
      c.fill();
      c.clip();
      const small = expression === 'afraid' ? 0.66 : 1;
      const [rx, ry] = [0.098 * eye * small, 0.15 * eye * small];
      const iris = c.createLinearGradient(0, -ry, 0, ry);
      const color = new THREE.Color(eyes);
      iris.addColorStop(0, color.clone().multiplyScalar(0.28).getStyle());
      iris.addColorStop(0.55, color.getStyle());
      iris.addColorStop(1, color.clone().lerp(new THREE.Color('#ffffff'), 0.45).getStyle());
      c.fillStyle = iris;
      ellipse(-0.012, 0, rx, ry);
      c.fill();
      c.fillStyle = 'rgba(25,10,25,.88)';
      ellipse(-0.012, -0.005, rx * 0.42, ry * 0.46);
      c.fill();
      c.fillStyle = 'rgba(60,30,70,.28)'; // the shadow of the lid
      c.fillRect(-w, -h * 1.3, w * 2, h * 0.62);
      c.fillStyle = '#ffffff';
      ellipse(-0.012 - side * 0.04, -ry * 0.42, 0.034 * eye, 0.04 * eye);
      c.fill();
      ellipse(-0.012 + side * 0.035, ry * 0.42, 0.016 * eye, 0.018 * eye);
      c.fill();
      c.restore();
      c.beginPath();
      c.moveTo(-w * 1.02, 0.02);
      c.bezierCurveTo(-w * 0.8, -h * 1.15, w * 0.7, -h * 1.25, w * 1.04, -0.03);
      [c.lineWidth, c.strokeStyle] = [lashes ? 0.052 : 0.04, INK];
      c.stroke();
      if (lashes) { line(0.034, INK, w * 0.94, -0.045, w * 1.15, -0.07, w * 1.36, -0.12); line(0.026, INK, w * 0.7, -h * 0.62, w * 0.95, -h * 0.85, w * 1.06, -h * 1.05); }
      line(0.016, shade, -w * 0.4, h * 0.93, w * 0.1, h * 1.04, w * 0.6, h * 0.76);
    }
    // The brow
    const lift = { calm: 0, blink: 0, happy: -0.05, talk: -0.03, afraid: -0.09, sad: -0.02 }[expression];
    const inner = tilt * 0.06 + { afraid: -0.07, sad: -0.08 }[expression] || tilt * 0.06;
    const y = -0.29 - (eye - 1) * 0.12 + lift;
    line(0.045 * brow + 0.012, brows, -0.13, y + inner, 0.03, y - 0.075, 0.2, y + 0.02);
    c.restore();
  }

  // The mouth
  const y = 0.47;
  const lip = lips ?? INK;
  const hole = (w, h, tongue = true) => {
    c.beginPath();
    c.moveTo(-w, y - 0.02);
    c.quadraticCurveTo(0, y + 0.01, w, y - 0.02);
    c.quadraticCurveTo(w * 0.7, y + h, 0, y + h);
    c.quadraticCurveTo(-w * 0.7, y + h, -w, y - 0.02);
    c.fillStyle = '#7a2430';
    c.fill();
    c.save();
    c.clip();
    if (tongue) { c.fillStyle = '#e8777a'; ellipse(0, y + h, w * 0.7, h * 0.5); c.fill(); }
    c.fillStyle = '#fffaf4';
    c.fillRect(-w, y - 0.04, w * 2, 0.055);
    c.restore();
    [c.lineWidth, c.strokeStyle] = [0.024, lip];
    c.stroke();
  };
  if (expression === 'talk') hole(0.13, 0.16);
  else if (expression === 'happy') hole(0.19, 0.2);
  else if (expression === 'afraid') { c.fillStyle = '#7a2430'; ellipse(0, y + 0.05, 0.075, 0.1); c.fill(); [c.lineWidth, c.strokeStyle] = [0.024, lip]; c.stroke(); }
  else if (expression === 'sad') line(0.034, lip, -0.12, y + 0.05, 0, y - 0.05, 0.12, y + 0.05);
  else if (mouth === 'smile') line(0.034, lip, -0.15, y - 0.03, 0, y + 0.08, 0.15, y - 0.03);
  else if (mouth === 'grin') { hole(0.17, 0.1, false); }
  else if (mouth === 'crooked') line(0.034, lip, -0.12, y + 0.02, 0.03, y + 0.06, 0.16, y - 0.05);
  else line(0.034, lip, -0.1, y, 0, y + 0.015, 0.1, y); // earnest
}

// All expressions beside each other. The corner of each is white, for everything that is not a face.
export function createFacePicture(look) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [SIZE * FACES.length, SIZE];
  const context = canvas.getContext('2d');
  FACES.forEach((expression, i) => {
    context.save();
    context.beginPath();
    context.rect(i * SIZE, 0, SIZE, SIZE);
    context.clip();
    context.fillStyle = look.skin;
    context.fillRect(i * SIZE, 0, SIZE, SIZE);
    context.fillStyle = '#ffffff';
    context.fillRect(i * SIZE, SIZE * 0.9, SIZE * 0.1, SIZE * 0.1);
    context.translate((i + 0.5) * SIZE, SIZE / 2);
    context.scale(SIZE / 2.5, SIZE / 2.5);
    paintFace(context, expression, look);
    context.restore();
  });
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.repeat.x = 1 / FACES.length;
  picture.anisotropy = 4;
  return picture;
}
