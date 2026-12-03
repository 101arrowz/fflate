import { suite } from 'uvu';
import * as assert from 'uvu/assert';
import JSZip = require('jszip');
import {
  zipSync, zip, Zip, ZipPassThrough, strToU8, unzipSync,
  FlateErrorCode, FlateError, Zippable
} from '../src/index';

const comments = suite('ZIP file comments');
const first = strToU8('alpha'), second = strToU8('beta');
const tree = (comment: string): Zippable => ({
  'first.txt': [first, { comment }],
  'second.txt': second
});

const checkArchive = async (data: Uint8Array, comment: string) => {
  const decoded = unzipSync(data);
  assert.equal(decoded['first.txt'], first);
  assert.equal(decoded['second.txt'], second);

  // Check the central directory and comment with an independent reader.
  const archive = await JSZip.loadAsync(data);
  assert.is(archive.file('first.txt').comment || '', comment);
  assert.is(await archive.file('first.txt').async('string'), 'alpha');
  assert.is(await archive.file('second.txt').async('string'), 'beta');
};

const zipAsync = (comment: string) => new Promise<Uint8Array>((resolve, reject) => {
  zip(tree(comment), { level: 0 }, (error, data) => {
    if (error) reject(error);
    else resolve(data);
  });
});

const zipStream = (comment: string) => new Promise<Uint8Array>((resolve, reject) => {
  const chunks: Uint8Array[] = [];
  let failed = false;
  const archive = new Zip((error, data, final) => {
    if (error) {
      failed = true;
      reject(error);
      return;
    }
    chunks.push(data);
    if (final) {
      const out = new Uint8Array(chunks.reduce((length, chunk) => length + chunk.length, 0));
      let offset = 0;
      for (const chunk of chunks) out.set(chunk, offset), offset += chunk.length;
      resolve(out);
    }
  });
  const file = new ZipPassThrough('first.txt');
  file.comment = comment;
  archive.add(file);
  if (failed) return;
  file.push(first, true);
  const next = new ZipPassThrough('second.txt');
  archive.add(next);
  next.push(second, true);
  archive.end();
});

const valid: [string, string][] = [
  ['empty', ''],
  ['ASCII at the byte limit', 'x'.repeat(65535)],
  ['UTF-8 at the byte limit', '写'.repeat(21845)]
];
const invalid: [string, string][] = [
  ['ASCII over the byte limit', 'x'.repeat(65536)],
  ['UTF-8 over the byte limit', '写'.repeat(21846)]
];

for (const [name, comment] of valid) {
  comments('zipSync preserves ' + name, async () => {
    await checkArchive(zipSync(tree(comment), { level: 0 }), comment);
  });
  comments('zip preserves ' + name, async () => {
    await checkArchive(await zipAsync(comment), comment);
  });
  comments('Zip preserves ' + name, async () => {
    await checkArchive(await zipStream(comment), comment);
  });
}

const checkError = (error: FlateError) => {
  assert.ok(error);
  assert.is(error.code, FlateErrorCode.CommentTooLong);
  assert.is(error.message, 'comment too long');
};

for (const [name, comment] of invalid) {
  comments('zipSync rejects ' + name, () => {
    let error: FlateError;
    try {
      zipSync(tree(comment), { level: 0 });
    } catch (caught) {
      error = caught as FlateError;
    }
    checkError(error);
  });

  comments('zip rejects ' + name + ' through one callback', async () => {
    const calls: [FlateError, Uint8Array][] = [];
    await new Promise<void>(resolve => {
      zip({
        'before.txt': first,
        ...tree(comment),
        'after.txt': second
      }, { level: 0 }, (error, data) => {
        calls.push([error, data]);
        setTimeout(resolve, 0);
      });
    });
    assert.is(calls.length, 1);
    checkError(calls[0][0]);
    assert.is(calls[0][1], null);
  });

  comments('Zip rejects ' + name + ' before accepting the file', () => {
    const calls: [FlateError, Uint8Array, boolean][] = [];
    const archive = new Zip((error, data, final) => calls.push([error, data, final]));
    const file = new ZipPassThrough('first.txt');
    file.comment = comment;
    archive.add(file);
    assert.is(calls.length, 1);
    checkError(calls[0][0]);
    assert.is(calls[0][1], null);
    assert.is(calls[0][2], false);
    assert.is(file.ondata, undefined);
  });
}

comments.run();
