// beast.bin, made by tools/make-beast.mjs: the bones of one body and its movements. No shape is in it.
// How long the head is, the head as JSON, then numbers.
export function readBeast(buffer) {
  const long = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long)));
  const array = (name, Type) => {
    const [at, count] = head.places[name];
    return new Type(buffer.slice(4 + long + at, 4 + long + at + count * Type.BYTES_PER_ELEMENT));
  };
  return {
    bones: head.bones, parents: head.parents, joints: head.joints, jointsFemale: head.jointsFemale,
    clips: Object.fromEntries(head.clips.map((clip) => [clip.name, clip])),
    turns: array('turns', Int16Array), hips: array('hips', Int16Array),
  };
}
export async function loadBeast(url = '/models/beast.bin') {
  const answer = await fetch(url);
  return readBeast(await answer.arrayBuffer());
}
