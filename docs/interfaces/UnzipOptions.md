[**fflate**](../README.md)

***

# Interface: UnzipOptions

Options for expanding a ZIP archive

## Extended by

- [`AsyncUnzipOptions`](AsyncUnzipOptions.md)

## Properties

### filenameDecoder?

> `optional` **filenameDecoder?**: [`UnzipFilenameDecoder`](../type-aliases/UnzipFilenameDecoder.md)

A decoder for non-UTF-8 filenames found in this archive. This can usually
be left unset; it is usually only useful to decode older archives with
filenames outside the Latin alphabet.

***

### filter?

> `optional` **filter?**: [`UnzipFileFilter`](../type-aliases/UnzipFileFilter.md)

A filter function to extract only certain files from a ZIP archive
