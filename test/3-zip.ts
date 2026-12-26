import { suite } from 'uvu';
import * as assert from 'uvu/assert';
import { crc32 } from 'node:zlib';
import { zipSync, unzipSync, unzip, Unzip, UnzipInflate, strToU8, UnzipOptions } from '../src/index';

const test = suite('Unicode Path extra fields');
const fallback = 'geraet.txt', unicode = 'gerät.txt', payload = strToU8('hello');
const field = (name: Uint8Array = strToU8(unicode), version = 1, checksum = crc32(fallback)) => {
  const data = new Uint8Array(5 + name.length);
  data[0] = version;
  new DataView(data.buffer).setUint32(1, checksum, true);
  data.set(name, 5);
  return data;
};
const archive = (extra = field(), name = fallback, level: 0 | 6 = 0, data = payload) => zipSync({
  [name]: [data, { level, extra: { 0x7075: extra } }]
});
const asyncRead = (data: Uint8Array, opts: UnzipOptions) => new Promise<Record<string, Uint8Array>>((resolve, reject) => {
  unzip(data, opts, (err, files) => err ? reject(err) : resolve(files));
});
const streamRead = (data: Uint8Array, enabled = true, step = data.length) => {
  const files: Record<string, Uint8Array> = Object.create(null);
  const stream = new Unzip(file => {
    const chunks: Uint8Array[] = [];
    file.ondata = (err, chunk, final) => {
      if (err) throw err;
      chunks.push(chunk);
      if (final) {
        const result = new Uint8Array(chunks.reduce((sum, part) => sum + part.length, 0));
        let offset = 0;
        for (const part of chunks) result.set(part, offset), offset += part.length;
        files[file.name] = result;
      }
    };
    file.start();
  });
  stream.unicodePath = enabled;
  stream.register(UnzipInflate);
  for (let offset = 0; offset < data.length; offset += step)
    stream.push(data.subarray(offset, offset + step), offset + step >= data.length);
  return files;
};

test('reads validated names in synchronous, asynchronous and streaming APIs', async () => {
  for (const level of [0, 6] as const) {
    const data = archive(field(), fallback, level);
    for (const files of [unzipSync(data, { unicodePath: true }), await asyncRead(data, { unicodePath: true }), streamRead(data)]) {
      assert.equal(Object.keys(files), [unicode]);
      assert.equal(files[unicode], payload);
    }
  }
});

test('preserves defaults and custom decoders unless explicitly enabled', async () => {
  const data = archive();
  assert.equal(Object.keys(unzipSync(data)), [fallback]);
  assert.equal(Object.keys(unzipSync(data, { unicodePath: false })), [fallback]);
  assert.equal(Object.keys(await asyncRead(data, {})), [fallback]);
  assert.equal(Object.keys(streamRead(data, false)), [fallback]);
  const filenameDecoder = () => 'custom.txt';
  assert.equal(Object.keys(unzipSync(data, { filenameDecoder })), ['custom.txt']);
  assert.equal(Object.keys(unzipSync(data, { unicodePath: true, filenameDecoder: () => { throw Error('not a fallback'); } })), [unicode]);
});

test('falls back for unknown versions, wrong CRCs and short fields', () => {
  for (const extra of [field(undefined, 2), field(undefined, 1, 0), field().subarray(0, 4)]) {
    const data = archive(extra);
    assert.equal(Object.keys(unzipSync(data, { unicodePath: true })), [fallback]);
    assert.equal(Object.keys(unzipSync(data, { unicodePath: true, filenameDecoder: () => 'custom.txt' })), ['custom.txt']);
  }
});

test('rejects malformed UTF-8 instead of returning replacement characters', () => {
  for (const bytes of [[0x80], [0xc0, 0x80], [0xe0, 0x80, 0x80], [0xed, 0xa0, 0x80],
    [0xf0, 0x80, 0x80, 0x80], [0xf4, 0x90, 0x80, 0x80], [0xf5, 0x80, 0x80, 0x80],
    [0xe2, 0x82], [0xe2, 0x28, 0xa1]]) {
    assert.equal(Object.keys(unzipSync(archive(field(new Uint8Array(bytes))), { unicodePath: true })), [fallback]);
  }
});

test('keeps the UTF-8 flag authoritative', async () => {
  const actual = '本来.txt', data = archive(field(undefined, 1, crc32(strToU8(actual))), actual);
  for (const files of [unzipSync(data, { unicodePath: true }), await asyncRead(data, { unicodePath: true }), streamRead(data)])
    assert.equal(Object.keys(files), [actual]);
});

test('handles extra fields across every streaming header boundary', () => {
  const data = archive(field(strToU8('日本/😀.txt')), fallback, 6);
  for (const step of [1, 7, 30, 40, 64]) {
    const files = streamRead(data, true, step);
    assert.equal(Object.keys(files), ['日本/😀.txt']);
    assert.equal(files['日本/😀.txt'], payload);
  }
});

test('uses the resolved name in filters and asynchronous worker output', async () => {
  const large = new Uint8Array(600000), data = archive(field(), fallback, 6, large);
  const names: string[] = [];
  const files = await asyncRead(data, { unicodePath: true, filter: file => (names.push(file.name), true) });
  assert.equal(names, [unicode]);
  assert.equal(files[unicode], large);
});


test('accepts valid UTF-8 boundary code points and skips unrelated fields', () => {
  const name = '\u007f\u0080\u07ff\u0800\ud7ff\ue000\uffff\u{10000}\u{10ffff}.txt';
  const data = zipSync({ [fallback]: [payload, { extra: { 0x1234: new Uint8Array(0), 0x7075: field(strToU8(name)) } }] });
  assert.equal(Object.keys(unzipSync(data, { unicodePath: true })), [name]);
});

test('ignores extra records whose declared length exceeds their header', () => {
  const data = archive();
  const view = new DataView(data.buffer);
  for (let i = 0; i + 4 <= data.length; ++i) {
    const signature = view.getUint32(i, true);
    if (signature == 0x04034b50) view.setUint16(i + 30 + fallback.length + 2, 65535, true);
    if (signature == 0x02014b50) view.setUint16(i + 46 + fallback.length + 2, 65535, true);
  }
  assert.equal(Object.keys(unzipSync(data, { unicodePath: true })), [fallback]);
  assert.equal(Object.keys(streamRead(data)), [fallback]);
});


test('checks the CRC against original non-UTF-8 filename bytes', () => {
  const name = new Uint8Array([0xe9, 0x61, 0x77, 0x2e, 0x74, 0x78, 0x74]);
  const data = archive(field(undefined, 1, crc32(name)), 'raw.txt');
  const view = new DataView(data.buffer);
  for (let i = 0; i + 4 <= data.length; ++i) {
    const signature = view.getUint32(i, true);
    if (signature == 0x04034b50) data[i + 30] = name[0];
    if (signature == 0x02014b50) data[i + 46] = name[0];
  }
  assert.equal(Object.keys(unzipSync(data)), ['éaw.txt']);
  assert.equal(Object.keys(unzipSync(data, { unicodePath: true })), [unicode]);
});

test.run();
