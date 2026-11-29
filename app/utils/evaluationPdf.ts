import {
  EVALUATION_CRITERIA,
  formatDateID,
  type InternProfile,
  type PerformanceEvaluation,
} from '#shared/types/internship'
import {
  decodeJpegDataUrl,
  sanitizePdfText,
  type PdfJpegImage,
} from './logbookPdf'

export interface EvaluationPdfInput {
  mode: 'blank' | 'filled'
  evaluation: PerformanceEvaluation | null
  profile: InternProfile
  generatedDate: string
}

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN_X = 40
const CONTENT_W = PAGE_W - MARGIN_X * 2

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString()
}

function escapePdfString(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function wrapText(text: string, maxWidthPt: number, fontSize: number, bold = false): string[] {
  const safe = sanitizePdfText(text)
  if (!safe) return []
  const avgCharW = fontSize * (bold ? 0.59 : 0.53)
  const maxChars = Math.max(14, Math.floor(maxWidthPt / avgCharW))
  const lines: string[] = []

  for (const paragraph of safe.split('\n')) {
    const trimmed = paragraph.trim()
    if (!trimmed) {
      lines.push('')
      continue
    }
    const words = trimmed.split(/\s+/)
    let current = ''
    for (const word of words) {
      if (word.length > maxChars) {
        if (current) {
          lines.push(current)
          current = ''
        }
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars))
        }
        continue
      }
      const candidate = current ? `${current} ${word}` : word
      if (candidate.length <= maxChars) {
        current = candidate
      } else {
        if (current) lines.push(current)
        current = word
      }
    }
    if (current) lines.push(current)
  }

  return lines
}

function truncateText(text: string, maxChars: number): string {
  const safe = sanitizePdfText(text)
  if (safe.length <= maxChars) return safe
  return `${safe.slice(0, Math.max(4, maxChars - 3))}...`
}

function assembleSinglePagePdf(
  cmds: string[],
  images: Array<{ name: string; data: PdfJpegImage }> = [],
): Uint8Array {
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  let byteOffset = 0
  const offsets: number[] = [0]

  function pushRaw(str: string) {
    const bytes = encoder.encode(str)
    chunks.push(bytes)
    byteOffset += bytes.length
  }

  function pushBytes(bytes: Uint8Array) {
    chunks.push(bytes)
    byteOffset += bytes.length
  }

  // PDF 1.4 binary header
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))

  const pageId = 5
  const contentId = 6
  let nextObjId = 7
  const imageObjIds = images.map((img) => ({ ...img, objId: nextObjId++ }))

  function writeObj(id: number, body: string) {
    offsets[id] = byteOffset
    pushRaw(`${id} 0 obj\n${body}\nendobj\n`)
  }

  writeObj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  writeObj(2, `<< /Type /Pages /Kids [${pageId} 0 R] /Count 1 >>`)
  writeObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  writeObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')

  const xObjectEntries = imageObjIds.map((img) => `/${img.name} ${img.objId} 0 R`).join(' ')
  const xObjectDict = xObjectEntries ? ` /XObject << ${xObjectEntries} >>` : ''

  writeObj(
    pageId,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(PAGE_W)} ${fmt(PAGE_H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xObjectDict} >> /Contents ${contentId} 0 R >>`,
  )

  const streamBytes = encoder.encode(cmds.join('\n'))
  offsets[contentId] = byteOffset
  pushRaw(`${contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`)
  pushBytes(streamBytes)
  pushRaw('\nendstream\nendobj\n')

  for (const img of imageObjIds) {
    const { bytes, width, height, colorSpace } = img.data
    offsets[img.objId] = byteOffset
    pushRaw(
      `${img.objId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace ${colorSpace} /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`,
    )
    pushBytes(bytes)
    pushRaw('\nendstream\nendobj\n')
  }

  const totalObjects = nextObjId
  const xrefOffset = byteOffset
  pushRaw(`xref\n0 ${totalObjects}\n`)
  pushRaw('0000000000 65535 f \n')
  for (let id = 1; id < totalObjects; id++) {
    const off = String(offsets[id] ?? 0).padStart(10, '0')
    pushRaw(`${off} 00000 n \n`)
  }
  pushRaw(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`)

  const result = new Uint8Array(byteOffset)
  let pos = 0
  for (const chunk of chunks) {
    result.set(chunk, pos)
    pos += chunk.length
  }
  return result
}

/**
 * Generate a crisp single-page A4 PDF for Lembar Penilaian Kinerja Magang
 * (either blank manual template or pre-filled evaluation report).
 * Top-right corner is intentionally kept completely blank with zero URL/localhost text.
 */
export function buildEvaluationPdf(input: EvaluationPdfInput): Uint8Array {
  const { mode, evaluation, profile, generatedDate } = input
  const isFilled = mode === 'filled' && !!evaluation
  const cmds: string[] = []

  function fillRect(x: number, bottomY: number, w: number, h: number, r: number, g: number, b: number) {
    cmds.push(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg ${fmt(x)} ${fmt(bottomY)} ${fmt(w)} ${fmt(h)} re f`)
  }

  function strokeRect(x: number, bottomY: number, w: number, h: number, r: number, g: number, b: number, lw = 0.8) {
    cmds.push(`${fmt(lw)} w ${fmt(r)} ${fmt(g)} ${fmt(b)} RG ${fmt(x)} ${fmt(bottomY)} ${fmt(w)} ${fmt(h)} re S`)
  }

  function drawLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    r: number,
    g: number,
    b: number,
    lw = 0.7,
    dashed = false,
  ) {
    const dashCmd = dashed ? '[3 2] 0 d ' : '[] 0 d '
    cmds.push(`${dashCmd}${fmt(lw)} w ${fmt(r)} ${fmt(g)} ${fmt(b)} RG ${fmt(x1)} ${fmt(y1)} m ${fmt(x2)} ${fmt(y2)} l S [] 0 d`)
  }

  function drawText(
    text: string,
    x: number,
    baselineY: number,
    size: number,
    opts?: { bold?: boolean; color?: [number, number, number] },
  ) {
    const font = opts?.bold ? 'F2' : 'F1'
    const [r, g, b] = opts?.color ?? [0.118, 0.106, 0.094]
    const safe = escapePdfString(sanitizePdfText(text))
    cmds.push(`BT /${font} ${fmt(size)} Tf ${fmt(r)} ${fmt(g)} ${fmt(b)} rg 1 0 0 1 ${fmt(x)} ${fmt(baselineY)} Tm (${safe}) Tj ET`)
  }

  function drawCenteredText(
    text: string,
    boxX: number,
    boxW: number,
    baselineY: number,
    size: number,
    opts?: { bold?: boolean; color?: [number, number, number] },
  ) {
    const safe = sanitizePdfText(text)
    const approxW = safe.length * size * (opts?.bold ? 0.56 : 0.51)
    const x = boxX + Math.max(4, (boxW - approxW) / 2)
    drawText(safe, x, baselineY, size, opts)
  }

  let y = PAGE_H - 36

  // --- 1. Header Banner (Top-right corner intentionally blank) ---
  const bannerH = 58
  fillRect(MARGIN_X, y - bannerH, CONTENT_W, bannerH, 0.953, 0.925, 0.894)
  strokeRect(MARGIN_X, y - bannerH, CONTENT_W, bannerH, 0.875, 0.82, 0.761, 1.1)

  fillRect(MARGIN_X + 14, y - 44, 30, 30, 0.118, 0.106, 0.094)
  drawText('R!', MARGIN_X + 21.5, y - 34, 13, { bold: true, color: [0.98, 0.969, 0.949] })

  drawText('LEMBAR PENILAIAN KINERJA MAGANG', MARGIN_X + 54, y - 24, 14, { bold: true })
  const subtitle = isFilled
    ? `Hasil Penilaian Kinerja Resmi - Lampiran Laporan Akhir | Dicetak: ${formatDateID(generatedDate, true)}`
    : `Template Kosong (Pengisian Manual) | Dicetak: ${formatDateID(generatedDate, true)}`
  drawText(subtitle, MARGIN_X + 54, y - 41, 8.6, { color: [0.361, 0.325, 0.29] })
  y -= bannerH + 12

  // --- 2. Identitas Mahasiswa & Tempat Magang ---
  const idBoxH = 88
  fillRect(MARGIN_X, y - idBoxH, CONTENT_W, idBoxH, 0.98, 0.969, 0.949)
  strokeRect(MARGIN_X, y - idBoxH, CONTENT_W, idBoxH, 0.875, 0.82, 0.761, 0.9)
  drawText('IDENTITAS MAHASISWA & TEMPAT MAGANG', MARGIN_X + 12, y - 16, 8.5, {
    bold: true,
    color: [0.431, 0.384, 0.341],
  })

  const leftFields: [string, string][] = [
    ['Nama Mahasiswa', isFilled ? evaluation.internName : ''],
    ['Perusahaan / Instansi', isFilled ? evaluation.companyName : ''],
    ['Divisi / Posisi', isFilled ? profile.divisiPosisi : ''],
  ]
  const rightFields: [string, string][] = [
    ['NIM / ID', isFilled ? evaluation.internNim || '-' : ''],
    ['Periode Evaluasi', isFilled ? evaluation.periodLabel : ''],
    ['Pembimbing / PIC', isFilled ? profile.namaPembimbing : ''],
  ]

  const colGap = 16
  const colW = (CONTENT_W - 24 - colGap) / 2
  const leftX = MARGIN_X + 12
  const rightX = leftX + colW + colGap

  for (let i = 0; i < 3; i++) {
    const rowY = y - 36 - i * 20
    const [lLabel, lVal] = leftFields[i]!
    const [rLabel, rVal] = rightFields[i]!

    drawText(`${lLabel}:`, leftX, rowY, 8.2, { bold: true, color: [0.29, 0.263, 0.235] })
    if (lVal) {
      drawText(truncateText(lVal, 28), leftX + 94, rowY, 8.4)
    } else {
      drawLine(leftX + 94, rowY - 2, leftX + colW - 4, rowY - 2, 0.541, 0.435, 0.341, 0.7, true)
    }

    drawText(`${rLabel}:`, rightX, rowY, 8.2, { bold: true, color: [0.29, 0.263, 0.235] })
    if (rVal) {
      drawText(truncateText(rVal, 28), rightX + 84, rowY, 8.4)
    } else {
      drawLine(rightX + 84, rowY - 2, rightX + colW - 4, rowY - 2, 0.541, 0.435, 0.341, 0.7, true)
    }
  }
  y -= idBoxH + 12

  // --- 3. Rubrik Penilaian Kinerja Table ---
  drawText('RUBRIK PENILAIAN KINERJA (SKALA 0 - 100)', MARGIN_X, y - 4, 8.6, {
    bold: true,
    color: [0.431, 0.384, 0.341],
  })
  y -= 14

  const colNoW = 34
  const colSkalaW = 66
  const colNilaiW = 86
  const colAspekW = CONTENT_W - colNoW - colSkalaW - colNilaiW

  const c0 = MARGIN_X
  const c1 = c0 + colNoW
  const c2 = c1 + colAspekW
  const c3 = c2 + colSkalaW

  const headH = 22
  fillRect(MARGIN_X, y - headH, CONTENT_W, headH, 0.953, 0.925, 0.894)
  strokeRect(MARGIN_X, y - headH, CONTENT_W, headH, 0.875, 0.82, 0.761, 0.8)
  drawLine(c1, y, c1, y - headH, 0.875, 0.82, 0.761, 0.8)
  drawLine(c2, y, c2, y - headH, 0.875, 0.82, 0.761, 0.8)
  drawLine(c3, y, c3, y - headH, 0.875, 0.82, 0.761, 0.8)

  drawCenteredText('No', c0, colNoW, y - 14.5, 8.5, { bold: true })
  drawText('Aspek Penilaian', c1 + 8, y - 14.5, 8.5, { bold: true })
  drawCenteredText('Skala', c2, colSkalaW, y - 14.5, 8.5, { bold: true })
  drawCenteredText('Nilai', c3, colNilaiW, y - 14.5, 8.5, { bold: true })
  y -= headH

  const critRowH = 34
  EVALUATION_CRITERIA.forEach((item, idx) => {
    fillRect(MARGIN_X, y - critRowH, CONTENT_W, critRowH, 1, 1, 1)
    strokeRect(MARGIN_X, y - critRowH, CONTENT_W, critRowH, 0.875, 0.82, 0.761, 0.75)
    drawLine(c1, y, c1, y - critRowH, 0.875, 0.82, 0.761, 0.75)
    drawLine(c2, y, c2, y - critRowH, 0.875, 0.82, 0.761, 0.75)
    drawLine(c3, y, c3, y - critRowH, 0.875, 0.82, 0.761, 0.75)

    drawCenteredText(String(idx + 1), c0, colNoW, y - 20, 8.8, { bold: true })
    drawText(item.label, c1 + 8, y - 14, 8.8, { bold: true })
    drawText(truncateText(item.hint, 72), c1 + 8, y - 26, 7.3, { color: [0.361, 0.325, 0.29] })
    drawCenteredText('0 - 100', c2, colSkalaW, y - 20, 8.2, { color: [0.361, 0.325, 0.29] })

    if (isFilled) {
      drawCenteredText(String(evaluation.scores[item.key]), c3, colNilaiW, y - 20, 10, { bold: true })
    }
    y -= critRowH
  })

  // Summary Row: Nilai Akhir
  const sumRowH = 24
  fillRect(MARGIN_X, y - sumRowH, CONTENT_W, sumRowH, 0.98, 0.969, 0.949)
  strokeRect(MARGIN_X, y - sumRowH, CONTENT_W, sumRowH, 0.875, 0.82, 0.761, 0.8)
  drawLine(c3, y, c3, y - sumRowH, 0.875, 0.82, 0.761, 0.8)
  drawText('Nilai Akhir (Rata-rata)', c3 - 114, y - 15.5, 8.8, { bold: true })
  if (isFilled) {
    drawCenteredText(evaluation.finalScore.toFixed(1), c3, colNilaiW, y - 15.5, 10.5, { bold: true })
  }
  y -= sumRowH

  // Summary Row: Predikat
  fillRect(MARGIN_X, y - sumRowH, CONTENT_W, sumRowH, 0.953, 0.925, 0.894)
  strokeRect(MARGIN_X, y - sumRowH, CONTENT_W, sumRowH, 0.875, 0.82, 0.761, 0.8)
  drawLine(c3, y, c3, y - sumRowH, 0.875, 0.82, 0.761, 0.8)
  drawText('Predikat Kinerja', c3 - 86, y - 15.5, 8.8, { bold: true })
  if (isFilled) {
    drawCenteredText(truncateText(evaluation.predicate, 18), c3, colNilaiW, y - 15.5, 8.4, { bold: true })
  }
  y -= sumRowH + 12

  drawText(
    'Acuan Predikat: A / Sangat Baik (85-100) | B / Baik (75-84,9) | C / Cukup (65-74,9) | D / Perlu Pembinaan (< 65)',
    MARGIN_X,
    y,
    7.4,
    { color: [0.361, 0.325, 0.29] },
  )
  y -= 14

  // --- 4. Catatan & Rekomendasi Akhir ---
  const notesBoxH = 108
  fillRect(MARGIN_X, y - notesBoxH, CONTENT_W, notesBoxH, 1, 1, 1)
  strokeRect(MARGIN_X, y - notesBoxH, CONTENT_W, notesBoxH, 0.875, 0.82, 0.761, 0.9)
  drawText('CATATAN & REKOMENDASI AKHIR', MARGIN_X + 12, y - 16, 8.5, {
    bold: true,
    color: [0.431, 0.384, 0.341],
  })

  if (isFilled && evaluation.notes.trim()) {
    const noteLines = wrapText(evaluation.notes, CONTENT_W - 24, 8.6).slice(0, 6)
    let ny = y - 34
    for (const ln of noteLines) {
      drawText(ln, MARGIN_X + 12, ny, 8.6)
      ny -= 12.5
    }
  } else {
    for (let i = 0; i < 4; i++) {
      const ly = y - 38 - i * 19
      drawLine(MARGIN_X + 12, ly, MARGIN_X + CONTENT_W - 12, ly, 0.812, 0.753, 0.682, 0.7, true)
    }
  }
  y -= notesBoxH + 12

  // --- 5. Pengesahan & Stempel Instansi ---
  const signH = 152
  fillRect(MARGIN_X, y - signH, CONTENT_W, signH, 0.98, 0.969, 0.949)
  strokeRect(MARGIN_X, y - signH, CONTENT_W, signH, 0.875, 0.82, 0.761, 0.9)

  drawText('PENGESAHAN & STEMPEL INSTANSI', MARGIN_X + 14, y - 18, 8.5, {
    bold: true,
    color: [0.431, 0.384, 0.341],
  })
  const dateLabel = `Tanggal: ${isFilled ? formatDateID(generatedDate, true) : '____ / ____ / 202__'}`
  drawText(dateLabel, MARGIN_X + CONTENT_W - 172, y - 18, 8.3, { color: [0.29, 0.263, 0.235] })

  const sigLeftX = MARGIN_X + 20
  const sigRightX = MARGIN_X + CONTENT_W / 2 + 16
  const sigLineW = 204

  drawText('Mengetahui, Mahasiswa Magang', sigLeftX, y - 40, 8.8, { bold: true })
  drawText('Pembimbing / PIC Tempat Magang', sigRightX, y - 40, 8.8, { bold: true })

  // Subtle stamp placeholder box on right signature area
  const stampW = 92
  const stampH = 34
  const stampX = sigRightX + sigLineW - stampW - 4
  const stampY = y - 96
  cmds.push(`[3 2] 0 d 0.7 w 0.541 0.435 0.341 RG ${fmt(stampX)} ${fmt(stampY)} ${fmt(stampW)} ${fmt(stampH)} re S [] 0 d`)
  drawCenteredText('Tanda Tangan &', stampX, stampW, stampY + 20, 7.1, { bold: true, color: [0.431, 0.384, 0.341] })
  drawCenteredText('Stempel Instansi', stampX, stampW, stampY + 10, 7.1, { bold: true, color: [0.431, 0.384, 0.341] })

  // Signature lines
  drawLine(sigLeftX, y - 108, sigLeftX + sigLineW, y - 108, 0.541, 0.435, 0.341, 0.85)
  drawLine(sigRightX, y - 108, sigRightX + sigLineW, y - 108, 0.541, 0.435, 0.341, 0.85)

  drawText(
    isFilled ? truncateText(evaluation.internName, 34) : '( ___________________________ )',
    sigLeftX,
    y - 123,
    8.8,
    { bold: true },
  )
  drawText(
    isFilled ? truncateText(evaluation.internNim || 'Mahasiswa Magang', 38) : 'NIM / ID Mahasiswa',
    sigLeftX,
    y - 136,
    7.6,
    { color: [0.431, 0.384, 0.341] },
  )

  drawText(
    isFilled ? truncateText(profile.namaPembimbing, 34) : '( ___________________________ )',
    sigRightX,
    y - 123,
    8.8,
    { bold: true },
  )
  drawText(
    isFilled ? truncateText(evaluation.companyName, 38) : 'Nama Perusahaan / Instansi',
    sigRightX,
    y - 136,
    7.6,
    { color: [0.431, 0.384, 0.341] },
  )

  // Clean page bottom footer (left only, zero URL/localhost)
  drawLine(MARGIN_X, 36, MARGIN_X + CONTENT_W, 36, 0.875, 0.82, 0.761, 0.6)
  drawText('Rekapin! - Lembar Penilaian Kinerja Magang', MARGIN_X, 24, 7.8, {
    color: [0.431, 0.384, 0.341],
  })

  return assembleSinglePagePdf(cmds)
}

/**
 * Wrap a JPEG image cleanly onto a single A4 PDF page with clean margins
 * and zero browser URL/localhost headers or footers.
 */
export function buildSingleImagePdf(jpeg: PdfJpegImage): Uint8Array {
  const margin = 34 // ~12mm
  const boxW = PAGE_W - margin * 2
  const boxH = PAGE_H - margin * 2
  const scale = Math.min(boxW / jpeg.width, boxH / jpeg.height)
  const drawW = jpeg.width * scale
  const drawH = jpeg.height * scale
  const drawX = margin + (boxW - drawW) / 2
  const drawY = PAGE_H - margin - drawH

  const cmds = [`q ${fmt(drawW)} 0 0 ${fmt(drawH)} ${fmt(drawX)} ${fmt(drawY)} cm /Im1 Do Q`]
  return assembleSinglePagePdf(cmds, [{ name: 'Im1', data: jpeg }])
}

/**
 * Browser helper: load an image URL and rasterize it into a PdfJpegImage suitable for buildSingleImagePdf.
 */
export async function rasterizeImageUrlToJpeg(url: string, maxDim = 1800): Promise<PdfJpegImage | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 1200
        const h = img.naturalHeight || img.height || 1600
        const scale = Math.min(1, maxDim / Math.max(w, h))
        const cw = Math.max(1, Math.round(w * scale))
        const ch = Math.max(1, Math.round(h * scale))
        const canvas = document.createElement('canvas')
        canvas.width = cw
        canvas.height = ch
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, cw, ch)
        ctx.drawImage(img, 0, 0, cw, ch)
        const jpegUrl = canvas.toDataURL('image/jpeg', 0.92)
        resolve(decodeJpegDataUrl(jpegUrl))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}
