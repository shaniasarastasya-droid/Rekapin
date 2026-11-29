import { describe, expect, it } from 'vitest'
import { parseDocxBytes, parseDocumentXml } from '../app/utils/docxPreview'

/** Build a minimal valid ZIP archive containing a single DEFLATE-compressed entry. */
async function buildTestZip(entryName: string, content: string): Promise<Uint8Array> {
  const encoder = new TextEncoder()
  const nameBytes = encoder.encode(entryName)
  const rawBytes = encoder.encode(content)
  const compressedBuf = await new Response(
    new Blob([rawBytes]).stream().pipeThrough(new CompressionStream('deflate-raw')),
  ).arrayBuffer()
  const compBytes = new Uint8Array(compressedBuf)

  const localHeader = new Uint8Array(30 + nameBytes.length)
  const lv = new DataView(localHeader.buffer)
  lv.setUint32(0, 0x04034b50, true)
  lv.setUint16(4, 20, true)
  lv.setUint16(8, 8, true) // DEFLATE
  lv.setUint32(18, compBytes.length, true)
  lv.setUint32(22, rawBytes.length, true)
  lv.setUint16(26, nameBytes.length, true)
  localHeader.set(nameBytes, 30)

  const cdOffset = localHeader.length + compBytes.length
  const cdHeader = new Uint8Array(46 + nameBytes.length)
  const cv = new DataView(cdHeader.buffer)
  cv.setUint32(0, 0x02014b50, true)
  cv.setUint16(4, 20, true)
  cv.setUint16(6, 20, true)
  cv.setUint16(10, 8, true)
  cv.setUint32(20, compBytes.length, true)
  cv.setUint32(24, rawBytes.length, true)
  cv.setUint16(28, nameBytes.length, true)
  cv.setUint32(42, 0, true)
  cdHeader.set(nameBytes, 46)

  const eocd = new Uint8Array(22)
  const ev = new DataView(eocd.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, 1, true)
  ev.setUint16(10, 1, true)
  ev.setUint32(12, cdHeader.length, true)
  ev.setUint32(16, cdOffset, true)

  const total = new Uint8Array(localHeader.length + compBytes.length + cdHeader.length + eocd.length)
  let off = 0
  for (const part of [localHeader, compBytes, cdHeader, eocd]) {
    total.set(part, off)
    off += part.length
  }
  return total
}

describe('pratinjau dokumen Word (.docx)', () => {
  it('mem-parsing judul, daftar poin, paragraf, dan tabel dari word/document.xml', () => {
    const xml = `
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Poin Presentasi</w:t></w:r></w:p>
          <w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t>Klasifikasi Risiko</w:t></w:r></w:p>
          <w:p><w:r><w:t>Ringkasan &amp; evaluasi data.</w:t></w:r></w:p>
          <w:tbl>
            <w:tr><w:tc><w:p><w:r><w:t>Kolom A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Kolom B</w:t></w:r></w:p></w:tc></w:tr>
            <w:tr><w:tc><w:p><w:r><w:t>Nilai 1</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Nilai 2</w:t></w:r></w:p></w:tc></w:tr>
          </w:tbl>
        </w:body>
      </w:document>
    `
    const parsed = parseDocumentXml(xml)
    expect(parsed.blocks).toHaveLength(4)
    expect(parsed.blocks[0]?.type).toBe('heading')
    expect(parsed.blocks[1]?.type).toBe('list-item')
    expect(parsed.blocks[2]?.type).toBe('paragraph')
    expect(parsed.blocks[3]?.type).toBe('table')
    expect(parsed.plainText).toContain('Poin Presentasi')
    expect(parsed.plainText).toContain('Ringkasan & evaluasi data.')
    expect(parsed.plainText).toContain('Kolom A | Kolom B')
  })

  it('mengekstrak dan merender arsip .docx terkompresi DEFLATE secara penuh', async () => {
    const xml = `<w:document><w:body><w:p><w:r><w:t>Surat Keterangan Magang</w:t></w:r></w:p></w:body></w:document>`
    const zipBytes = await buildTestZip('word/document.xml', xml)
    const parsed = await parseDocxBytes(zipBytes)
    expect(parsed).not.toBeNull()
    expect(parsed?.plainText).toBe('Surat Keterangan Magang')
  })
})
