// Recognises the hand on its own thread, so the game never has to wait for it.
import { FilesetResolver, GestureRecognizer } from '@mediapipe/tasks-vision';

const SURE_ENOUGH = 0.3; // lower than usual, because a fast hand is blurred
const HOME = self.location.origin;

async function loadRecognizer() {
  const files = await FilesetResolver.forVisionTasks(`${HOME}/mediapipe/wasm`, true);
  // As a blob, because Vite's own server does not let code be imported from public/.
  const code = await (await fetch(files.wasmLoaderPath)).blob();
  files.wasmLoaderPath = URL.createObjectURL(code);
  const load = (delegate) => GestureRecognizer.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${HOME}/mediapipe/gesture_recognizer.task`, delegate },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: SURE_ENOUGH,
    minHandPresenceConfidence: SURE_ENOUGH,
    minTrackingConfidence: SURE_ENOUGH,
  });
  return load('GPU').catch(() => load('CPU'));
}

const loading = loadRecognizer();
loading.then(() => postMessage({ isReady: true }), (error) => postMessage({ error: String(error) }));

self.onmessage = async ({ data: { picture, time } }) => {
  try {
    const { landmarks, worldLandmarks, gestures } = (await loading).recognizeForVideo(picture, time);
    postMessage({ result: { landmarks, worldLandmarks, gestures } });
  } catch (error) {
    postMessage({ error: String(error) });
  }
  picture.close();
};
