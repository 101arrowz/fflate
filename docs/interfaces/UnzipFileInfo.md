[**fflate**](../README.md)

***

# Interface: UnzipFileInfo

Information about a file to be extracted from a ZIP archive

## Properties

### attrs

> **attrs**: `number`

The file's attributes. The top 16 bits are conventionally Unix `st_mode`;
the bottom 16 bits are Windows attributes. Here is a representation of
what this is, bit by bit:

`TTTTugtrwxrwxrwx0000000000ADVSHR`

TTTT = file type (4 = directory, 8 = regular file)

u = setuid, g = setgid, t = sticky

rwx = user permissions, rwx = group permissions, rwx = other permissions

0000000000 = unused

A = archive, D = directory, V = volume label, S = system file, H = hidden, R = read-only

***

### compression

> **compression**: `number`

The compression format for the data stream. This number is determined by
the spec in PKZIP's APPNOTE.txt, section 4.4.5. For example, 0 = no
compression, 8 = deflate, 14 = LZMA. If the filter function returns true
but this value is not 8, the unzip function will throw.

***

### mtime

> **mtime**: `Date`

The last modification time of the file

***

### name

> **name**: `string`

The name of the file

***

### originalSize

> **originalSize**: `number`

The original size of the file

***

### size

> **size**: `number`

The compressed size of the file
