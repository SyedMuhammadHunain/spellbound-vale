// Reads the real model in Node. Pictures are left out, because Node cannot open them.
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

globalThis.self ??= globalThis;

export async function loadGirl() {
  const file = readFileSync(new URL('../public/models/girl.glb', import.meta.url));
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength));
  delete json.images;
  delete json.textures;
  for (const material of json.materials) delete material.pbrMetallicRoughness.baseColorTexture;
  // The same file again, with the shorter list of contents
  let text = JSON.stringify(json);
  text += ' '.repeat(-text.length & 3);
  const rest = file.subarray(20 + jsonLength);
  const head = Buffer.alloc(20);
  file.copy(head, 0, 0, 20);
  head.writeUInt32LE(20 + text.length + rest.length, 8);
  head.writeUInt32LE(text.length, 12);
  const whole = Uint8Array.from(Buffer.concat([head, Buffer.from(text), rest]));
  return new GLTFLoader().parseAsync(whole.buffer, '');
}
