[**fflate**](../README.md)

***

# Class: Unzip

A ZIP archive decompression stream that emits files as they are discovered.

Note that streaming unzip is not officially supported by the PKZIP standard
and will therefore not always work. In particular, streaming unzip is only
guaranteed to work for ZIPs created by standard compression programs without
streaming. ZIPs created with streaming may fail to decompress properly,
particularly if they contain nested ZIPs, because streaming unzip relies on
scanning the compressed archive for magic numbers denoting the end of each
archived file in this case.

The streaming unzip API does not require or validate ZIP footers, and thus
can be used to process corrupted/truncated ZIP files. However, this also
means it may not report any error on some corrupted archives.

## Constructors

### Constructor

> **new Unzip**(`cb?`: [`UnzipFileHandler`](../type-aliases/UnzipFileHandler.md)): `Unzip`

Creates a ZIP decompression stream

#### Parameters

##### cb?

[`UnzipFileHandler`](../type-aliases/UnzipFileHandler.md)

The callback to call whenever a file in the ZIP archive is found

#### Returns

`Unzip`

## Properties

### filenameDecoder?

> `optional` **filenameDecoder?**: [`UnzipFilenameDecoder`](../type-aliases/UnzipFilenameDecoder.md)

A decoder for non-UTF-8 filenames found in this archive. This can usually
be left unset; it is usually only useful to decode older archives with
filenames outside the Latin alphabet.

***

### onfile

> **onfile**: [`UnzipFileHandler`](../type-aliases/UnzipFileHandler.md)

The handler to call whenever a file is discovered

***

### unicodePath?

> `optional` **unicodePath?**: `boolean`

Prefer validated Info-ZIP Unicode Path extra fields for non-UTF-8 names.
Defaults to false. Streaming extraction reads the local header's field.
Invalid fields fall back to filenameDecoder or the default decoder.

## Methods

### push()

> **push**(`chunk`: `Uint8Array`, `final?`: `boolean`): `void`

Pushes a chunk to be unzipped

#### Parameters

##### chunk

`Uint8Array`

The chunk to push

##### final?

`boolean`

Whether this is the last chunk

#### Returns

`void`

***

### register()

> **register**(`decoder`: [`UnzipDecoderConstructor`](../interfaces/UnzipDecoderConstructor.md)): `void`

Registers a decoder with the stream, allowing for files compressed with
the compression type provided to be expanded correctly

#### Parameters

##### decoder

[`UnzipDecoderConstructor`](../interfaces/UnzipDecoderConstructor.md)

The decoder constructor

#### Returns

`void`
