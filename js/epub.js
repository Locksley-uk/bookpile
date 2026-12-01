/* Builds EPUB 3 files in the browser, with no libraries.
   An EPUB is a zip archive; this writes an uncompressed ("stored") zip,
   which every reader accepts and which keeps the `mimetype` entry first
   and uncompressed as the spec requires. */
const Epub = (() => {
  const encoder = new TextEncoder();

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /** files: [{ name, data: string | Uint8Array }] -> Blob */
  function zip(files, type) {
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [];
    const central = [];
    let offset = 0;

    for (const f of files) {
      const name = encoder.encode(f.name);
      const data = typeof f.data === 'string' ? encoder.encode(f.data) : f.data;
      const crc = crc32(data);

      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0, true);
      local.setUint16(8, 0, true); // stored
      local.setUint16(10, dosTime, true);
      local.setUint16(12, dosDate, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, name.length, true);
      local.setUint16(28, 0, true);
      parts.push(new Uint8Array(local.buffer), name, data);

      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      entry.setUint16(6, 20, true);
      entry.setUint16(8, 0, true);
      entry.setUint16(10, 0, true);
      entry.setUint16(12, dosTime, true);
      entry.setUint16(14, dosDate, true);
      entry.setUint32(16, crc, true);
      entry.setUint32(20, data.length, true);
      entry.setUint32(24, data.length, true);
      entry.setUint16(28, name.length, true);
      entry.setUint32(42, offset, true);
      central.push(new Uint8Array(entry.buffer), name);

      offset += 30 + name.length + data.length;
    }

    const centralSize = central.reduce((sum, c) => sum + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);

    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type });
  }

  const x = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

  const paragraphs = (text) =>
    String(text || '')
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${x(p).replace(/\n/g, '<br/>')}</p>`)
      .join('\n');

  const page = (title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head><meta charset="UTF-8"/><title>${x(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
${body}
</body>
</html>`;

  const css = `body{font-family:Georgia,serif;line-height:1.55;margin:1em}
h1{font-size:1.6em;margin:1.5em 0 .8em}
p{margin:0 0 .9em;text-indent:0}
.title{text-align:center;margin-top:30%}
.title h1{font-size:2em}
.title .by{font-style:italic}
.note{font-size:.85em;color:#555;margin-top:3em}`;

  /**
   * book: { id, title, author, language?, description?, subtitle? }
   * chapters: [{ title, content }]
   */
  function build(book, chapters) {
    const lang = book.language || 'en';
    const modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const items = chapters.map((c, i) => ({ id: `ch${i + 1}`, file: `chapter-${i + 1}.xhtml`, title: c.title || `Chapter ${i + 1}`, content: c.content }));

    const files = [
      { name: 'mimetype', data: 'application/epub+zip' },
      {
        name: 'META-INF/container.xml',
        data: `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`,
      },
      { name: 'OEBPS/style.css', data: css },
      {
        name: 'OEBPS/title.xhtml',
        data: page(
          book.title,
          `<section class="title" epub:type="titlepage"><h1>${x(book.title)}</h1>${book.subtitle ? `<p>${x(book.subtitle)}</p>` : ''}<p class="by">by ${x(book.author)}</p><p class="note">Downloaded from Bookpile.</p></section>`
        ),
      },
      {
        name: 'OEBPS/nav.xhtml',
        data: page(
          'Contents',
          `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${items
            .map((it) => `<li><a href="${it.file}">${x(it.title)}</a></li>`)
            .join('')}</ol></nav>`
        ),
      },
      {
        name: 'OEBPS/toc.ncx',
        data: `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
<head><meta name="dtb:uid" content="urn:bookpile:${x(book.id)}"/></head>
<docTitle><text>${x(book.title)}</text></docTitle>
<navMap>${items
          .map((it, i) => `<navPoint id="np${i + 1}" playOrder="${i + 1}"><navLabel><text>${x(it.title)}</text></navLabel><content src="${it.file}"/></navPoint>`)
          .join('')}</navMap>
</ncx>`,
      },
      ...items.map((it) => ({ name: `OEBPS/${it.file}`, data: page(it.title, `<section epub:type="chapter"><h1>${x(it.title)}</h1>\n${paragraphs(it.content)}</section>`) })),
      {
        name: 'OEBPS/content.opf',
        data: `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="${lang}">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">urn:bookpile:${x(book.id)}</dc:identifier>
<dc:title>${x(book.title)}</dc:title>
<dc:creator>${x(book.author)}</dc:creator>
<dc:language>${lang}</dc:language>
${book.description ? `<dc:description>${x(book.description)}</dc:description>` : ''}
<meta property="dcterms:modified">${modified}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="css" href="style.css" media-type="text/css"/>
<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>
${items.map((it) => `<item id="${it.id}" href="${it.file}" media-type="application/xhtml+xml"/>`).join('\n')}
</manifest>
<spine toc="ncx">
<itemref idref="title"/>
${items.map((it) => `<itemref idref="${it.id}"/>`).join('\n')}
</spine>
</package>`,
      },
    ];
    return zip(files, 'application/epub+zip');
  }

  function plainText(book, chapters) {
    const out = [`${book.title}\nby ${book.author}\n`];
    for (const c of chapters) out.push(`\n\n${c.title}\n${'-'.repeat(c.title.length)}\n\n${String(c.content || '').trim()}\n`);
    return new Blob([out.join('')], { type: 'text/plain;charset=utf-8' });
  }

  return { build, plainText, zip, crc32 };
})();

if (typeof module !== 'undefined') module.exports = Epub;
