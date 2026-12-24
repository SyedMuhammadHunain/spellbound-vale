// Reads a file from public/. The tests run without a browser and read it from the disk.
export async function loadFile(file) {
  const { process } = globalThis;
  if (process?.versions?.node) return Uint8Array.from(process.getBuiltinModule('node:fs').readFileSync(`public${file}`)).buffer;
  return (await fetch(file)).arrayBuffer();
}

// Files of the game's own begin with the length of a list of contents, and that list. All numbers follow after it, from start on.
export function readList(buffer) {
  const start = 4 + new DataView(buffer).getUint32(0, true);
  return { start, list: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, start - 4))) };
}
