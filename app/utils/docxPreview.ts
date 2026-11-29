export interface DocxRun {
  text: string
  bold?: boolean
  italic?: boolean
}

export type DocxBlock =
  | { type: 'heading'; level: 1 | 2 | 3; runs: DocxRun[] }
  | { type: 'list-item'; runs: DocxRun[] }
  | { type: 'paragraph'; runs: DocxRun[] }
  | { type: 'table'; rows: string[][] }

export interface DocxPreviewResult {
  blocks: DocxBlock[]
  plainText: string
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8)
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset]! |
      (bytes[offset + 1]! << 8) |
      (bytes[offset + 2]! << 16) |
      (bytes[offset + 3]! << 24)) >>>
    0
  )
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream tidak didukung di browser ini.')
  }
  const copy = new Uint8Array(compressed.byteLength)
  copy.set(compressed)
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

/**
 * Extract a file by path (e.g. `word/document.xml`) from a ZIP archive (.docx)
 * using the Central Directory so Data-Descriptor ZIPs work reliably.
 */
export async function extractZipEntryText(zipBytes: Uint8Array, targetPath: string): Promise<string | null> {
  const decoder = new TextDecoder('utf-8')
  const normalizedTarget = targetPath.toLowerCase()

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the end
  const minEocd = Math.max(0, zipBytes.length - 65557)
  let eocdOffset = -1
  for (let i = zipBytes.length - 22; i >= minEocd; i--) {
    if (
      zipBytes[i] === 0x50 &&
      zipBytes[i + 1] === 0x4b &&
      zipBytes[i + 2] === 0x05 &&
      zipBytes[i + 3] === 0x06
    ) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset < 0) return null

  const totalEntries = readUint16LE(zipBytes, eocdOffset + 10)
  const cdOffset = readUint32LE(zipBytes, eocdOffset + 16)

  let pos = cdOffset
  for (let idx = 0; idx < totalEntries; idx++) {
    if (pos + 46 > zipBytes.length) break
    // Central directory header signature 0x02014b50
    if (readUint32LE(zipBytes, pos) !== 0x02014b50) break

    const method = readUint16LE(zipBytes, pos + 10)
    const compressedSize = readUint32LE(zipBytes, pos + 20)
    const nameLen = readUint16LE(zipBytes, pos + 28)
    const extraLen = readUint16LE(zipBytes, pos + 30)
    const commentLen = readUint16LE(zipBytes, pos + 32)
    const localHeaderOffset = readUint32LE(zipBytes, pos + 42)

    const name = decoder.decode(zipBytes.subarray(pos + 46, pos + 46 + nameLen))
    pos += 46 + nameLen + extraLen + commentLen

    if (name.toLowerCase() !== normalizedTarget) continue

    // Read local header to find exact data offset
    if (localHeaderOffset + 30 > zipBytes.length) return null
    if (readUint32LE(zipBytes, localHeaderOffset) !== 0x04034b50) return null
    const localNameLen = readUint16LE(zipBytes, localHeaderOffset + 26)
    const localExtraLen = readUint16LE(zipBytes, localHeaderOffset + 28)
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen
    const rawData = zipBytes.subarray(dataStart, dataStart + compressedSize)

    if (method === 0) {
      return decoder.decode(rawData)
    }
    if (method === 8) {
      const inflated = await inflateRaw(rawData)
      return decoder.decode(inflated)
    }
    return null
  }

  return null
}

function parseRuns(paragraphXml: string): DocxRun[] {
  const runs: DocxRun[] = []
  const runRegex = /<w:r(?:\s[^>]*)?>([\s\S]*?)<\/w:r>/g
  let runMatch: RegExpExecArray | null

  while ((runMatch = runRegex.exec(paragraphXml)) !== null) {
    const inner = runMatch[1] ?? ''
    const rPrMatch = inner.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/)
    const rPr = rPrMatch?.[1] ?? ''
    const bold = /<w:b(?:\s[^>]*)?\/>|<w:b(?:\s[^>]*)?>(?!false|0)/.test(rPr) && !/<w:b\s+w:val="(?:0|false)"/.test(rPr)
    const italic = /<w:i(?:\s[^>]*)?\/>|<w:i(?:\s[^>]*)?>(?!false|0)/.test(rPr) && !/<w:i\s+w:val="(?:0|false)"/.test(rPr)

    const tokenRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br(?:\s[^>]*)?\/>/g
    let tokenMatch: RegExpExecArray | null
    let runText = ''
    while ((tokenMatch = tokenRegex.exec(inner)) !== null) {
      if (tokenMatch[1] !== undefined) {
        runText += decodeXmlEntities(tokenMatch[1])
      } else if (tokenMatch[0].startsWith('<w:tab')) {
        runText += '    '
      } else {
        runText += '\n'
      }
    }

    if (runText) {
      runs.push({ text: runText, bold, italic })
    }
  }

  return runs
}

function parseParagraphBlock(paragraphXml: string): DocxBlock | null {
  const runs = parseRuns(paragraphXml)
  const combined = runs.map((r) => r.text).join('').trim()
  if (!combined) return null

  const pPrMatch = paragraphXml.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/)
  const pPr = pPrMatch?.[1] ?? ''
  const styleMatch = pPr.match(/<w:pStyle\s+w:val="([^"]+)"/i)
  const styleVal = (styleMatch?.[1] ?? '').toLowerCase()

  if (styleVal === 'title' || styleVal === 'heading1' || styleVal === 'heading 1') {
    return { type: 'heading', level: 1, runs }
  }
  if (styleVal === 'subtitle' || styleVal === 'heading2' || styleVal === 'heading 2') {
    return { type: 'heading', level: 2, runs }
  }
  if (styleVal.startsWith('heading') && styleVal !== 'heading1' && styleVal !== 'heading2') {
    return { type: 'heading', level: 3, runs }
  }
  if (/<w:numPr>/.test(pPr) || styleVal.includes('list')) {
    return { type: 'list-item', runs }
  }
  return { type: 'paragraph', runs }
}

function parseTableBlock(tableXml: string): DocxBlock | null {
  const rows: string[][] = []
  const rowRegex = /<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g
  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowRegex.exec(tableXml)) !== null) {
    const rowInner = rowMatch[1] ?? ''
    const cells: string[] = []
    const cellRegex = /<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g
    let cellMatch: RegExpExecArray | null
    while ((cellMatch = cellRegex.exec(rowInner)) !== null) {
      const cellInner = cellMatch[1] ?? ''
      const cellParagraphs: string[] = []
      const pRegex = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g
      let pMatch: RegExpExecArray | null
      while ((pMatch = pRegex.exec(cellInner)) !== null) {
        const text = parseRuns(pMatch[1] ?? '')
          .map((r) => r.text)
          .join('')
          .trim()
        if (text) cellParagraphs.push(text)
      }
      cells.push(cellParagraphs.join('\n'))
    }
    if (cells.length) rows.push(cells)
  }
  return rows.length ? { type: 'table', rows } : null
}

/**
 * Parse OOXML `word/document.xml` into structured blocks (headings, lists, paragraphs, tables).
 */
export function parseDocumentXml(xml: string): DocxPreviewResult {
  const bodyMatch = xml.match(/<w:body(?:\s[^>]*)?>([\s\S]*?)<\/w:body>/)
  const body = bodyMatch?.[1] ?? xml

  const blocks: DocxBlock[] = []
  const plainParts: string[] = []

  // Walk top-level <w:tbl> and <w:p> in document order
  let cursor = 0
  while (cursor < body.length) {
    const nextP = body.indexOf('<w:p', cursor)
    const nextTbl = body.indexOf('<w:tbl', cursor)
    if (nextP < 0 && nextTbl < 0) break

    const useTbl = nextTbl >= 0 && (nextP < 0 || nextTbl < nextP)
    if (useTbl) {
      const endTag = body.indexOf('</w:tbl>', nextTbl)
      if (endTag < 0) break
      const tblXml = body.slice(nextTbl, endTag + 8)
      const block = parseTableBlock(tblXml)
      if (block && block.type === 'table') {
        blocks.push(block)
        plainParts.push(block.rows.map((r) => r.join(' | ')).join('\n'))
      }
      cursor = endTag + 8
    } else {
      // Ensure <w:p is actually <w:p> or <w:p ...>, not <w:pPr> or <w:pStyle>
      const afterTag = body[nextP + 4]
      if (afterTag !== '>' && afterTag !== ' ' && afterTag !== '\n' && afterTag !== '\r' && afterTag !== '\t') {
        cursor = nextP + 4
        continue
      }
      const selfClosingEnd = body.indexOf('>', nextP)
      if (selfClosingEnd < 0) break
      if (body[selfClosingEnd - 1] === '/') {
        cursor = selfClosingEnd + 1
        continue
      }
      const endTag = body.indexOf('</w:p>', selfClosingEnd)
      if (endTag < 0) break
      const pXml = body.slice(nextP, endTag + 6)
      const block = parseParagraphBlock(pXml)
      if (block && block.type !== 'table') {
        blocks.push(block)
        plainParts.push(block.runs.map((r) => r.text).join(''))
      }
      cursor = endTag + 6
    }
  }

  return {
    blocks,
    plainText: plainParts.join('\n').trim(),
  }
}

export async function parseDocxBytes(bytes: Uint8Array): Promise<DocxPreviewResult | null> {
  try {
    const xml = await extractZipEntryText(bytes, 'word/document.xml')
    if (!xml) return null
    return parseDocumentXml(xml)
  } catch {
    return null
  }
}
