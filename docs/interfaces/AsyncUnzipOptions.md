[**fflate**](../README.md)

***

# Interface: AsyncUnzipOptions

Options for asynchronously expanding a ZIP archive

## Extends

- [`UnzipOptions`](UnzipOptions.md)

## Properties

### filenameDecoder?

> `optional` **filenameDecoder?**: [`UnzipFilenameDecoder`](../type-aliases/UnzipFilenameDecoder.md)

A decoder for non-UTF-8 filenames found in this archive. This can usually
be left unset; it is usually only useful to decode older archives with
filenames outside the Latin alphabet.

#### Inherited from

[`UnzipOptions`](UnzipOptions.md).[`filenameDecoder`](UnzipOptions.md#filenamedecoder)

***

### filter?

> `optional` **filter?**: [`UnzipFileFilter`](../type-aliases/UnzipFileFilter.md)

A filter function to extract only certain files from a ZIP archive

#### Inherited from

[`UnzipOptions`](UnzipOptions.md).[`filter`](UnzipOptions.md#filter)

***

### unicodePath?

> `optional` **unicodePath?**: `boolean`

Prefer validated Info-ZIP Unicode Path extra fields for non-UTF-8 names.
Defaults to false. Streaming extraction reads the local header's field.
Invalid fields fall back to filenameDecoder or the default decoder.

#### Inherited from

[`UnzipOptions`](UnzipOptions.md).[`unicodePath`](UnzipOptions.md#unicodepath)
