import { test } from 'uvu';
import * as assert from 'uvu/assert';
import { Zip, ZipDeflate, ZipPassThrough, zipSync, unzipSync, strToU8, strFromU8 } from '../src/index';

// general purpose bit flags of each entry, from its central directory record and its local header
const entryFlags = (zip: Uint8Array) => {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const flags: { local: number, central: number }[] = [];
  for (let i = 0; i + 46 <= zip.length; ++i) {
    if (v.getUint32(i, true) == 0x2014B50) {
      const lho = v.getUint32(i + 42, true);
      flags.push({ local: v.getUint16(lho + 6, true), central: v.getUint16(i + 8, true) });
    }
  }
  return flags;
};

const streamZip = () => new Promise<Uint8Array>((res, rej) => {
  const chunks: Uint8Array[] = [];
  const zip = new Zip((err, dat, final) => {
    if (err) return rej(err);
    chunks.push(dat);
    if (final) {
      const out = new Uint8Array(chunks.reduce((a, c) => a + c.length, 0));
      let o = 0;
      for (const c of chunks) out.set(c, o), o += c.length;
      res(out);
    }
  });
  const a = new ZipDeflate('a.txt');
  zip.add(a);
  a.push(strToU8('hello'), true);
  const b = new ZipPassThrough('b.txt');
  zip.add(b);
  b.push(strToU8('world'), true);
  zip.end();
});

test('streaming Zip sets the data descriptor flag in the central directory too', async () => {
  const zip = await streamZip();
  const flags = entryFlags(zip);
  assert.is(flags.length, 2);
  for (const { local, central } of flags) {
    assert.is(local & 8, 8, 'local header should have the data descriptor flag');
    assert.is(central & 8, 8, 'central directory record should match the local header');
  }
  const files = unzipSync(zip);
  assert.is(strFromU8(files['a.txt']), 'hello');
  assert.is(strFromU8(files['b.txt']), 'world');
});

test('zipSync does not set the data descriptor flag', () => {
  const zip = zipSync({ 'a.txt': strToU8('hello') });
  for (const { local, central } of entryFlags(zip)) {
    assert.is(local & 8, 0);
    assert.is(central & 8, 0);
  }
});

test.run();
