// Webcam in, gesture and hand joints out. The video never leaves this page.
import { isPinching, toScreen } from './slash.js';

const SECONDS_BETWEEN_LOOKS = 0.045; // about 22 looks per second is smooth enough
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };
// Three fingers up is no sign of MediaPipe, so it is read from the joints. It can be one of these:
const MAYBE_THREE = ['None', 'Victory', 'Open_Palm'];
const STRAIGHT = 0.9; // from knuckle to tip, compared with the finger's bones laid in a line
const OUT = 1.25; // a straight finger's tip is this much farther from the wrist than its middle joint
const CURLED = 1.1; // and a curled one not farther than this
const THUMB_HOME = 0.6; // the thumb's tip lies this near the ring or little finger, compared with the palm
const RING_AND_LITTLE = [13, 14, 17, 18, 19, 20];

const distance = (joints, a, b) => Math.hypot(joints[a].x - joints[b].x, joints[a].y - joints[b].y, joints[a].z - joints[b].z);

// Index, middle and ring finger straight up, the little finger curled and held by the thumb.
export function isThreeUp(joints) {
  const far = (a, b) => distance(joints, a, b);
  const isUp = (knuckle) => far(knuckle, knuckle + 3) > STRAIGHT * (far(knuckle, knuckle + 1) + far(knuckle + 1, knuckle + 2) + far(knuckle + 2, knuckle + 3))
    && far(0, knuckle + 3) > OUT * far(0, knuckle + 1);
  return isUp(5) && isUp(9) && isUp(13) && far(0, 20) < CURLED * far(0, 18)
    && Math.min(...RING_AND_LITTLE.map((i) => far(4, i))) < THUMB_HOME * far(0, 9);
}

async function startWorker() {
  const { default: url } = await import('./hand-worker.js?worker&url');
  // Started from a blob, the worker keeps the rule in index.html that nothing is sent
  // to other computers. Started from its own address, it would not.
  const code = `import ${JSON.stringify(new URL(url, location.href).href)}`;
  const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' });
  await new Promise((done, fail) => {
    worker.onmessage = ({ data }) => (data.isReady ? done() : fail(new Error(data.error)));
    worker.onerror = () => fail(new Error('The hand worker could not start'));
  });
  return worker;
}

function readHand({ landmarks, worldLandmarks, gestures }, wasPinching) {
  if (landmarks.length === 0) return NO_HAND;
  const gesture = gestures[0]?.[0]?.categoryName || 'None';
  const isPinch = isPinching(worldLandmarks[0], gesture, wasPinching);
  const [thumb, index] = [landmarks[0][4], landmarks[0][8]];
  return {
    gesture: isPinch ? 'Pinch' : gesture,
    isThreeUp: !isPinch && MAYBE_THREE.includes(gesture) && isThreeUp(worldLandmarks[0]),
    wrist: landmarks[0][0], // position in the picture, 0 to 1
    fingertips: toScreen({ x: (thumb.x + index.x) / 2, y: (thumb.y + index.y) / 2 }),
    joints: worldLandmarks[0], // shape of the hand, in metres
  };
}

// Returns look(now): the newest known hand, at once. A new picture is only sent
// when the last one is done, so the hand never lags behind a queue.
export function createHandReader(video, worker, takePicture = (source) => createImageBitmap(source)) {
  let lastLook = 0;
  let lastFrame = -1;
  let isBusy = false;
  let hand = NO_HAND;

  worker.onmessage = ({ data }) => {
    isBusy = false;
    if (data.result) hand = readHand(data.result, hand.gesture === 'Pinch');
    else console.warn('The hand could not be read:', data.error);
  };

  async function send() {
    try {
      const picture = await takePicture(video);
      worker.postMessage({ picture, time: performance.now() }, [picture]);
    } catch {
      isBusy = false; // the camera had no picture yet
    }
  }

  return function look(now) {
    if (!isBusy && now - lastLook >= SECONDS_BETWEEN_LOOKS && video.currentTime !== lastFrame) {
      lastLook = now;
      lastFrame = video.currentTime;
      isBusy = true;
      send();
    }
    return hand;
  };
}

// Returns { look, stop }. After stop the camera is off.
export async function startHand(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480, facingMode: 'user' },
  });
  video.srcObject = stream;
  try {
    await video.play();
    const worker = await startWorker();
    return {
      look: createHandReader(video, worker),
      stop() {
        worker.terminate();
        stream.getTracks().forEach((track) => track.stop());
        video.srcObject = null;
      },
    };
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }
}
