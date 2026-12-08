import { test } from 'uvu';
import * as assert from 'uvu/assert';
import { Inflate, Gunzip, inflateSync, unzlibSync, gunzipSync, zlibSync, gzipSync } from '../src/index';
import { deflateRawSync } from 'zlib';

// One fixed-Huffman block: a zero byte, `runs` back-references of 258 bytes at
// distance 1 (more zeros), then `literals` literal bytes of value 1. zlib never
// writes this many literals in one block, but libdeflate (and so oxipng) can.
const block = (runs: number, literals: number) => {
  const out: number[] = [];
  let acc = 0, n = 0;
  const bit = (b: number) => { acc |= b << n++; if (n == 8) { out.push(acc); acc = n = 0; } };
  const code = (c: number, len: number) => { for (let i = len - 1; i >= 0; --i) bit((c >> i) & 1); };
  bit(1); bit(1); bit(0);
  code(0x30, 8);
  for (let i = 0; i < runs; ++i) { code(0xc5, 8); code(0, 5); }
  for (let i = 0; i < literals; ++i) code(0x31, 8);
  code(0, 7);
  if (n) out.push(acc);
  const expected = new Uint8Array(1 + runs * 258 + literals).fill(1, 1 + runs * 258);
  return { data: new Uint8Array(out), expected };
};

// a fixed-Huffman block from segments: a number is that many literals,
// 'ref' is a back-reference of 258 bytes at distance 1
const segments = (parts: (number | 'ref')[]) => {
  const out: number[] = [], expected: number[] = [];
  let acc = 0, n = 0;
  const bit = (b: number) => { acc |= b << n++; if (n == 8) { out.push(acc); acc = n = 0; } };
  const code = (c: number, len: number) => { for (let i = len - 1; i >= 0; --i) bit((c >> i) & 1); };
  bit(1); bit(1); bit(0);
  for (const part of parts) {
    if (part == 'ref') {
      code(0xc5, 8), code(0, 5);
      for (let i = 0; i < 258; ++i) expected.push(expected[expected.length - 1]);
    } else {
      for (let i = 0; i < part; ++i) {
        const v = (expected.length * 7) & 127;
        code(0x30 + v, 8), expected.push(v);
      }
    }
  }
  code(0, 7);
  if (n) out.push(acc);
  return { data: new Uint8Array(out), expected: new Uint8Array(expected) };
};

const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) out.set(p, o), o += p.length;
  return out;
};

const streamed = (data: Uint8Array, chunk = data.length) => {
  const parts: Uint8Array[] = [];
  const s = new Inflate(c => { parts.push(c); });
  for (let i = 0; i < data.length; i += chunk) s.push(data.subarray(i, i + chunk), i + chunk >= data.length);
  return concat(parts);
};

// wrap raw DEFLATE data the way zlibSync and gzipSync do, using their own headers and trailers
const rewrap = (wrapped: Uint8Array, head: number, tail: number, raw: Uint8Array) =>
  concat([wrapped.subarray(0, head), raw, wrapped.subarray(wrapped.length - tail)]);

const same = (got: Uint8Array, expected: Uint8Array) => {
  assert.is(got.length, expected.length);
  for (let i = 0; i < expected.length; ++i) {
    if (got[i] != expected[i]) assert.unreachable(`byte ${i}: got ${got[i]}, expected ${expected[i]}`);
  }
};

test('Inflate keeps literals past 2^17 bytes in one block', () => {
  const { data, expected } = block(0, 131073);
  same(streamed(data), expected);
  same(streamed(data, 1000), expected);
});

test('inflateSync keeps literals past the size estimate', () => {
  const { data, expected } = block(1060, 133073);
  same(inflateSync(data), expected);
  same(inflateSync(data, { out: new Uint8Array(expected.length) }), expected);
});

test('long literal runs between back-references', () => {
  for (const parts of [
    [100000, 'ref', 100000, 'ref', 100000, 'ref', 100000],
    [1000, 'ref', 200000, 'ref', 140000],
    [131072, 'ref', 131073, 'ref', 1, 'ref', 300000]
  ] as (number | 'ref')[][]) {
    const { data, expected } = segments(parts);
    same(inflateSync(data), expected);
    same(streamed(data), expected);
    same(streamed(data, 4096), expected);
    // more than 2^17 literals in one push, ending before the block does
    same(streamed(data, 180000), expected);
  }
});

test('unzlibSync and Gunzip keep long literal runs', () => {
  const { data, expected } = block(1060, 133073);
  same(unzlibSync(rewrap(zlibSync(expected), 2, 4, data)), expected);
  const gz = rewrap(gzipSync(expected), 10, 8, data);
  same(gunzipSync(gz), expected);
  const parts: Uint8Array[] = [];
  const s = new Gunzip(c => { parts.push(c); });
  s.push(gz, true);
  same(concat(parts), expected);
});

test('zlib output still round-trips', () => {
  const src = new Uint8Array(1 << 20);
  for (let i = 0; i < src.length; ++i) src[i] = (i * 2654435761 >>> 24) & (i & 4096 ? 255 : 3);
  same(inflateSync(new Uint8Array(deflateRawSync(src))), src);
  same(streamed(new Uint8Array(deflateRawSync(src)), 777), src);
});

test.run();
