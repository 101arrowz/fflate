[**fflate**](../README.md)

***

# Type Alias: UnzipFilenameDecoder

> **UnzipFilenameDecoder** = (`encoded`: `Uint8Array`) => `string`

A decoder for non-UTF-8 filenames in a ZIP archive. By default, such
filenames are treated as Latin-1; a custom decoder may be used for
ZIPs using alternative character encodings.

## Parameters

### encoded

`Uint8Array`

The filename to decode

## Returns

`string`
