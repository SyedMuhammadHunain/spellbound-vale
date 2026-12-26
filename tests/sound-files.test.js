import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { SOUNDS } from '../src/sound-list.js';

const ROOT = 'public/sounds/';
const there = existsSync(ROOT) ? readdirSync(ROOT, { recursive: true }).map(String).filter((f) => statSync(ROOT + f).isFile()) : [];
const files = there.filter((f) => !f.endsWith('LICENSE.txt'));
const used = new Set(Object.values(SOUNDS).flatMap((entry) => entry.files ?? []));

// The licence stands beside the files, one line for each: "name.ogg: "work" by maker, CC0, page"
export function licenceOf(file, read = (f) => readFileSync(ROOT + f, 'utf8')) {
  const cut = file.lastIndexOf('/') + 1;
  return read(`${file.slice(0, cut)}LICENSE.txt`).split('\n').find((line) => line.startsWith(`${file.slice(cut)}: `));
}

test('every file in the list is there, and no other lies about', () => {
  for (const file of used) assert.ok(files.includes(file), `${file} is missing`);
  for (const file of files) assert.ok(used.has(file), `nobody uses ${file}`);
});

test('every file has its own line of licence, CC0, with its page', () => {
  for (const file of files) assert.match(licenceOf(file) ?? '', /by .+, CC0, https:\/\//, file);
  assert.equal(licenceOf('a/b.ogg', () => 'All\n\nc.ogg: "x" by y, CC0, https://z'), undefined);
});

test('every file is an Ogg, and all together are at most 60 MB', () => {
  let size = 0;
  for (const file of files) {
    assert.equal(readFileSync(ROOT + file).subarray(0, 4).toString(), 'OggS', file);
    size += statSync(ROOT + file).size;
  }
  assert.ok(size <= 60e6, `${(size / 1e6).toFixed(1)} MB`);
});
