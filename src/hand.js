// Webcam in, gesture and hand joints out. The video never leaves this page.
import { isPinching, toScreen } from './slash.js';

const SECONDS_BETWEEN_LOOKS = 0.045; // about 22 looks per second is smooth enough
const NO_HAND = { gesture: null, wrist: null, fingertips: null, joints: null };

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
