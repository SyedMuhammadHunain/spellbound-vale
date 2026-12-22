// Webcam in, gesture and hand joints out. The video never leaves this page.
import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision';

const SECONDS_BETWEEN_LOOKS = 0.045; // about 22 looks per second is smooth enough
const NO_HAND = { gesture: null, wrist: null, joints: null };

async function loadRecognizer() {
  const files = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
  const load = (delegate) => GestureRecognizer.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/mediapipe/gesture_recognizer.task', delegate },
    runningMode: 'VIDEO',
    numHands: 1,
  });
  return load('GPU').catch(() => load('CPU'));
}

export async function startHand(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480, facingMode: 'user' },
  });
  video.srcObject = stream;
  let recognizer;
  try {
    await video.play();
    recognizer = await loadRecognizer();
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }

  let lastLook = 0;
  let lastFrame = -1;
  let hand = NO_HAND;

  return function look(now) {
    if (now - lastLook < SECONDS_BETWEEN_LOOKS || video.currentTime === lastFrame) return hand;
    lastLook = now;
    lastFrame = video.currentTime;
    const result = recognizer.recognizeForVideo(video, performance.now());
    hand = result.landmarks.length === 0 ? NO_HAND : {
      gesture: result.gestures[0]?.[0]?.categoryName ?? 'None',
      wrist: result.landmarks[0][0], // position in the picture, 0 to 1
      joints: result.worldLandmarks[0], // shape of the hand, in metres
    };
    return hand;
  };
}
