import {
  MONTH_INFO,
  formatDateID,
  type DailyLog,
  type InternProfile,
} from '#shared/types/internship'

export interface PdfJpegImage {
  bytes: Uint8Array
  width: number
  height: number
  colorSpace: '/DeviceRGB' | '/DeviceGray' | '/DeviceCMYK'
}

export interface FinalLogbookPdfInput {
  profile: InternProfile
  logs: DailyLog[]
  scopeLabel: string
  generatedDate: string
  /** Optional pre-rasterized JPEG map keyed by attachment ID (used for SVG/PNG/WEBP in browser). */
  imageMap?: Record<string, PdfJpegImage>
}

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN_X = 42
const MARGIN_TOP = 44
const MARGIN_BOTTOM = 52
const CONTENT_W = PAGE_W - MARGIN_X * 2

/**
 * Normalize Indonesian/Unicode text into safe WinAnsi ASCII/Latin-1 PDF literal string content.
 */
export function sanitizePdfText(input: string): string {
  const normalized = (input || '')
    .replace(/\r\n/g, '\n')
    .replace(/[—–]/g, '-')
    .replace(/[•·]/g, '-')
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/✓|☑/g, '[v]')
    .replace(/☐/g, '[ ]')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')

  let out = ''
  for (const ch of normalized) {
    const code = ch.charCodeAt(0)
    if (ch === '\n' || (code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
      out += ch
    }
  }
  return out.replace(/[ \t]+/g, ' ').trim()
}

function escapePdfString(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function wrapText(text: string, maxWidthPt: number, fontSize: number, bold = false): string[] {
  const safe = sanitizePdfText(text)
  if (!safe) return ['-']
  const avgCharW = fontSize * (bold ? 0.59 : 0.53)
  const maxChars = Math.max(12, Math.floor(maxWidthPt / avgCharW))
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

  return lines.length ? lines : ['-']
}

function truncateText(text: string, maxChars: number): string {
  const safe = sanitizePdfText(text)
  if (safe.length <= maxChars) return safe
  return `${safe.slice(0, Math.max(4, maxChars - 3))}...`
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString()
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = globalThis.atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * Parse raw JPEG bytes to extract width, height, and color space from SOF0/SOF1/SOF2 markers.
 */
export function parseJpegInfo(bytes: Uint8Array): PdfJpegImage | null {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let offset = 2
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++
      continue
    }
    while (offset < bytes.length && bytes[offset] === 0xff) offset++
    if (offset >= bytes.length) break
    const marker = bytes[offset]!
    offset++

    // Standalone markers without length
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue
    }
    if (offset + 2 > bytes.length) break
    const segmentLen = (bytes[offset]! << 8) | bytes[offset + 1]!
    if (segmentLen < 2 || offset + segmentLen > bytes.length) break

    // SOF0 (0xC0), SOF1 (0xC1), SOF2 (0xC2)
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (offset + 8 > bytes.length) break
      const height = (bytes[offset + 3]! << 8) | bytes[offset + 4]!
      const width = (bytes[offset + 5]! << 8) | bytes[offset + 6]!
      const components = bytes[offset + 7]!
      if (width > 0 && height > 0) {
        const colorSpace: PdfJpegImage['colorSpace'] =
          components === 1 ? '/DeviceGray' : components === 4 ? '/DeviceCMYK' : '/DeviceRGB'
        return { bytes, width, height, colorSpace }
      }
      return null
    }
    offset += segmentLen
  }
  return null
}

/**
 * Decode a `data:image/jpeg;base64,...` data URL directly into a PdfJpegImage.
 */
export function decodeJpegDataUrl(dataUrl: string): PdfJpegImage | null {
  const match = dataUrl.match(/^data:image\/jpe?g;base64,([A-Za-z0-9+/=\s]+)$/i)
  if (!match?.[1]) return null
  try {
    const bytes = base64ToBytes(match[1].replace(/\s+/g, ''))
    return parseJpegInfo(bytes)
  } catch {
    return null
  }
}

/**
 * Browser helper: rasterize any image attachment (JPEG, PNG, WEBP, SVG) into JPEG bytes for PDF embedding.
 */
async function rasterizeDataUrlToJpeg(dataUrl: string, maxDim = 480): Promise<PdfJpegImage | null> {
  const direct = decodeJpegDataUrl(dataUrl)
  if (direct) return direct
  if (typeof window === 'undefined' || typeof document === 'undefined') return null

  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 480
        const h = img.naturalHeight || img.height || 300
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
        ctx.fillStyle = '#FAF7F2'
        ctx.fillRect(0, 0, cw, ch)
        ctx.drawImage(img, 0, 0, cw, ch)
        const jpegUrl = canvas.toDataURL('image/jpeg', 0.85)
        resolve(decodeJpegDataUrl(jpegUrl))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = dataUrl
  })
}

export async function prepareLogbookPdfImages(logs: DailyLog[]): Promise<Record<string, PdfJpegImage>> {
  const map: Record<string, PdfJpegImage> = {}
  for (const log of logs) {
    for (const att of log.attachments) {
      if (!att.dataUrl) continue
      const isImage = att.mime.startsWith('image/') || att.dataUrl.startsWith('data:image/')
      if (!isImage) continue
      const img = await rasterizeDataUrlToJpeg(att.dataUrl)
      if (img) map[att.id] = img
    }
  }
  return map
}

export function buildFinalLogbookPdf(input: FinalLogbookPdfInput): Uint8Array {
  const { profile, logs, scopeLabel, generatedDate, imageMap = {} } = input
  const sortedLogs = [...logs].sort((a, b) => a.date.localeCompare(b.date))

  interface PageRecord {
    cmds: string[]
    imageNames: Set<string>
  }

  interface RegisteredImage {
    name: string
    data: PdfJpegImage
  }

  const registeredImages: RegisteredImage[] = []
  const pages: PageRecord[] = []
  let currentPage: PageRecord | null = null
  let y = PAGE_H - MARGIN_TOP

  function newPage() {
    currentPage = { cmds: [], imageNames: new Set() }
    pages.push(currentPage)
    y = PAGE_H - MARGIN_TOP
  }

  function ensureSpace(heightNeeded: number) {
    if (y - heightNeeded < MARGIN_BOTTOM) {
      newPage()
    }
  }

  function pushCmd(cmd: string) {
    currentPage!.cmds.push(cmd)
  }

  function registerImage(img: PdfJpegImage): string {
    const name = `Im${registeredImages.length + 1}`
    registeredImages.push({ name, data: img })
    return name
  }

  function resolveAttachmentImage(attId: string, dataUrl: string): PdfJpegImage | null {
    if (imageMap[attId]) return imageMap[attId]!
    if (dataUrl) return decodeJpegDataUrl(dataUrl)
    return null
  }

  function fillRect(x: number, bottomY: number, w: number, h: number, r: number, g: number, b: number) {
    pushCmd(`${fmt(r)} ${fmt(g)} ${fmt(b)} rg ${fmt(x)} ${fmt(bottomY)} ${fmt(w)} ${fmt(h)} re f`)
  }

  function strokeRect(x: number, bottomY: number, w: number, h: number, r: number, g: number, b: number, lw = 0.8) {
    pushCmd(`${fmt(lw)} w ${fmt(r)} ${fmt(g)} ${fmt(b)} RG ${fmt(x)} ${fmt(bottomY)} ${fmt(w)} ${fmt(h)} re S`)
  }

  function drawLine(x1: number, y1: number, x2: number, y2: number, r: number, g: number, b: number, lw = 0.7) {
    pushCmd(`${fmt(lw)} w ${fmt(r)} ${fmt(g)} ${fmt(b)} RG ${fmt(x1)} ${fmt(y1)} m ${fmt(x2)} ${fmt(y2)} l S`)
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
    pushCmd(`BT /${font} ${fmt(size)} Tf ${fmt(r)} ${fmt(g)} ${fmt(b)} rg 1 0 0 1 ${fmt(x)} ${fmt(baselineY)} Tm (${safe}) Tj ET`)
  }

  function drawImageContained(imgName: string, img: PdfJpegImage, boxX: number, boxBottomY: number, boxW: number, boxH: number) {
    const scale = Math.min(boxW / img.width, boxH / img.height)
    const drawW = img.width * scale
    const drawH = img.height * scale
    const drawX = boxX + (boxW - drawW) / 2
    const drawY = boxBottomY + (boxH - drawH) / 2
    currentPage!.imageNames.add(imgName)
    pushCmd(`q ${fmt(drawW)} 0 0 ${fmt(drawH)} ${fmt(drawX)} ${fmt(drawY)} cm /${imgName} Do Q`)
  }

  // Start first page
  newPage()

  // --- Header Banner ---
  const bannerH = 66
  fillRect(MARGIN_X, y - bannerH, CONTENT_W, bannerH, 0.953, 0.925, 0.894)
  strokeRect(MARGIN_X, y - bannerH, CONTENT_W, bannerH, 0.875, 0.82, 0.761, 1.1)

  fillRect(MARGIN_X + 14, y - 47, 32, 32, 0.118, 0.106, 0.094)
  drawText('R!', MARGIN_X + 22, y - 36, 14, { bold: true, color: [0.98, 0.969, 0.949] })

  drawText('REKAPIN! - LOGBOOK HARIAN FINAL MAGANG', MARGIN_X + 58, y - 26, 14, { bold: true })
  drawText(
    `Cakupan: ${scopeLabel} | Dicetak: ${formatDateID(generatedDate, true)}`,
    MARGIN_X + 58,
    y - 43,
    9,
    { color: [0.361, 0.325, 0.29] },
  )
  y -= bannerH + 14

  // --- Identitas Magang Box ---
  const idRows: [string, string][] = [
    ['Nama Mahasiswa', profile.namaLengkap],
    ['NIM / Instansi', profile.nimInstansi],
    ['Divisi / Posisi', profile.divisiPosisi],
    ['Pembimbing', profile.namaPembimbing],
    ['Kontak', profile.whatsapp],
    ['Periode Magang', `${formatDateID(profile.startDate, true)} s.d. ${formatDateID(profile.endDate, true)}`],
  ]
  const idBoxH = 22 + idRows.length * 14 + 8
  fillRect(MARGIN_X, y - idBoxH, CONTENT_W, idBoxH, 0.98, 0.969, 0.949)
  strokeRect(MARGIN_X, y - idBoxH, CONTENT_W, idBoxH, 0.875, 0.82, 0.761, 0.9)
  drawText('IDENTITAS MAHASISWA MAGANG', MARGIN_X + 12, y - 16, 9, { bold: true, color: [0.361, 0.325, 0.29] })

  let rowY = y - 32
  for (const [label, value] of idRows) {
    drawText(label, MARGIN_X + 12, rowY, 9, { bold: true, color: [0.361, 0.325, 0.29] })
    drawText(`: ${value}`, MARGIN_X + 125, rowY, 9)
    rowY -= 14
  }
  y -= idBoxH + 12

  // --- Ringkasan Statistik ---
  const approved = sortedLogs.filter((l) => l.status === 'Disetujui').length
  const review = sortedLogs.filter((l) => l.status === 'Menunggu Review').length
  const revisi = sortedLogs.filter((l) => l.status === 'Perlu Revisi').length
  const draft = sortedLogs.filter((l) => l.status === 'Draft').length
  const totalBukti = sortedLogs.reduce((sum, l) => sum + l.attachments.filter((a) => a.kind === 'bukti').length, 0)
  const totalPendukung = sortedLogs.reduce((sum, l) => sum + l.attachments.filter((a) => a.kind === 'pendukung').length, 0)

  const stats: [string, string][] = [
    ['Total Catatan', `${sortedLogs.length} hari`],
    ['Disetujui', `${approved}`],
    ['Review / Revisi', `${review} / ${revisi}`],
    ['Draft', `${draft}`],
    ['Bukti / Dokumen', `${totalBukti} / ${totalPendukung}`],
  ]

  const statW = CONTENT_W / stats.length
  const statH = 38
  stats.forEach(([label, val], idx) => {
    const sx = MARGIN_X + idx * statW
    fillRect(sx, y - statH, statW - (idx < stats.length - 1 ? 6 : 0), statH, 0.929, 0.89, 0.847)
    strokeRect(sx, y - statH, statW - (idx < stats.length - 1 ? 6 : 0), statH, 0.875, 0.82, 0.761, 0.7)
    drawText(label, sx + 8, y - 14, 7.5, { bold: true, color: [0.361, 0.325, 0.29] })
    drawText(val, sx + 8, y - 29, 10.5, { bold: true })
  })
  y -= statH + 16

  // --- Section Title ---
  drawText('RINCIAN LOGBOOK HARIAN', MARGIN_X, y - 4, 10.5, { bold: true })
  drawLine(MARGIN_X, y - 9, MARGIN_X + CONTENT_W, y - 9, 0.541, 0.435, 0.341, 1.2)
  y -= 20

  if (!sortedLogs.length) {
    ensureSpace(36)
    fillRect(MARGIN_X, y - 30, CONTENT_W, 30, 0.98, 0.969, 0.949)
    strokeRect(MARGIN_X, y - 30, CONTENT_W, 30, 0.875, 0.82, 0.761, 0.8)
    drawText('Tidak ada catatan logbook pada cakupan filter yang dipilih.', MARGIN_X + 12, y - 19, 9.5, {
      color: [0.361, 0.325, 0.29],
    })
    y -= 42
  }

  // --- Render each daily log entry ---
  const THUMB_COLS = 4
  const THUMB_GAP = 8
  const THUMB_W = (CONTENT_W - 20 - THUMB_GAP * (THUMB_COLS - 1)) / THUMB_COLS
  const THUMB_H = 74
  const THUMB_ROW_H = THUMB_H + 18

  for (let i = 0; i < sortedLogs.length; i++) {
    const log = sortedLogs[i]!
    const aktLines = wrapText(log.aktivitas || 'Belum ada aktivitas tercatat.', CONTENT_W - 110, 8.8)
    const hasilLines = wrapText(log.hasil || '-', CONTENT_W - 110, 8.8)
    const kendalaLines = wrapText(log.kendalaSolusi || '-', CONTENT_W - 110, 8.8)
    const feedbackLines = log.feedback ? wrapText(log.feedback, CONTENT_W - 110, 8.5) : []

    const buktiList = log.attachments.filter((a) => a.kind === 'bukti')
    const pendukungList = log.attachments.filter((a) => a.kind === 'pendukung')
    const lampiranText = [
      `Bukti kegiatan: ${buktiList.length} gambar`,
      pendukungList.length ? `Dokumen pendukung: ${pendukungList.map((a) => a.name).join(', ')}` : 'Dokumen pendukung: -',
    ].join(' | ')
    const lampiranLines = wrapText(lampiranText, CONTENT_W - 110, 8.3)

    // Collect embeddable image previews (prioritize bukti kegiatan, then image-based dokumen pendukung)
    const previewItems: { name: string; label: string; img: PdfJpegImage }[] = []
    for (const att of [...buktiList, ...pendukungList]) {
      const resolved = resolveAttachmentImage(att.id, att.dataUrl)
      if (resolved) {
        previewItems.push({
          name: att.name,
          label: att.kind === 'bukti' ? 'Bukti' : 'Dokumen',
          img: resolved,
        })
      }
    }

    const previewRows = previewItems.length ? Math.ceil(previewItems.length / THUMB_COLS) : 0
    const previewSectionH = previewRows ? 16 + previewRows * THUMB_ROW_H : 0

    const lineH = 12
    const headerH = 22
    const bodyLinesCount =
      aktLines.length + hasilLines.length + kendalaLines.length + lampiranLines.length + feedbackLines.length
    const fieldGaps = (feedbackLines.length ? 5 : 4) * 4
    const cardH = headerH + 10 + bodyLinesCount * lineH + fieldGaps + previewSectionH + 8

    ensureSpace(Math.min(cardH, PAGE_H - MARGIN_TOP - MARGIN_BOTTOM - 10))

    // Card frame & header bar
    fillRect(MARGIN_X, y - headerH, CONTENT_W, headerH, 0.953, 0.925, 0.894)
    strokeRect(MARGIN_X, y - cardH, CONTENT_W, cardH, 0.875, 0.82, 0.761, 0.8)
    drawLine(MARGIN_X, y - headerH, MARGIN_X + CONTENT_W, y - headerH, 0.875, 0.82, 0.761, 0.7)

    const monthLabel = MONTH_INFO[log.month]?.label ?? `Bulan ${log.month}`
    const titleLeft = `${i + 1}. ${formatDateID(log.date, true)}  (${monthLabel} - Minggu ${log.week})`
    drawText(titleLeft, MARGIN_X + 10, y - 14.5, 9.2, { bold: true })

    const metaRight = `${log.jamKerja || 'Jam: -'}  |  [${log.status}]`
    const approxRightW = sanitizePdfText(metaRight).length * 4.9
    drawText(metaRight, Math.max(MARGIN_X + 270, MARGIN_X + CONTENT_W - approxRightW - 10), y - 14.5, 8.4, {
      bold: true,
      color: log.status === 'Disetujui' ? [0.118, 0.106, 0.094] : [0.431, 0.353, 0.282],
    })

    let cursorY = y - headerH - 13
    const fields: [string, string[], boolean][] = [
      ['Aktivitas', aktLines, false],
      ['Hasil / Output', hasilLines, false],
      ['Kendala & Solusi', kendalaLines, false],
      ['Lampiran', lampiranLines, false],
    ]
    if (feedbackLines.length) {
      fields.push(['Catatan Pembimbing', feedbackLines, true])
    }

    for (const [label, lines, highlight] of fields) {
      drawText(`${label}:`, MARGIN_X + 10, cursorY, 8.4, {
        bold: true,
        color: highlight ? [0.118, 0.106, 0.094] : [0.361, 0.325, 0.29],
      })
      for (const ln of lines) {
        drawText(ln, MARGIN_X + 104, cursorY, 8.6, {
          color: highlight ? [0.165, 0.149, 0.137] : [0.118, 0.106, 0.094],
        })
        cursorY -= lineH
      }
      cursorY -= 4
    }

    // Embedded image preview thumbnails inside the card
    if (previewItems.length) {
      drawText('Preview Bukti Gambar:', MARGIN_X + 10, cursorY - 2, 8.2, {
        bold: true,
        color: [0.361, 0.325, 0.29],
      })
      cursorY -= 14

      for (let idx = 0; idx < previewItems.length; idx++) {
        const item = previewItems[idx]!
        const col = idx % THUMB_COLS
        const row = Math.floor(idx / THUMB_COLS)
        const boxX = MARGIN_X + 10 + col * (THUMB_W + THUMB_GAP)
        const boxTopY = cursorY - row * THUMB_ROW_H
        const boxBottomY = boxTopY - THUMB_H

        // Thumbnail frame
        fillRect(boxX, boxBottomY, THUMB_W, THUMB_H, 0.98, 0.969, 0.949)
        strokeRect(boxX, boxBottomY, THUMB_W, THUMB_H, 0.875, 0.82, 0.761, 0.7)

        const imgName = registerImage(item.img)
        drawImageContained(imgName, item.img, boxX + 2, boxBottomY + 2, THUMB_W - 4, THUMB_H - 4)

        // Caption underneath thumbnail
        drawText(truncateText(`${item.label}: ${item.name}`, 21), boxX + 2, boxBottomY - 10, 6.8, {
          color: [0.361, 0.325, 0.29],
        })
      }
    }

    y -= cardH + 10
  }

  // --- Lembar Pengesahan / Tanda Tangan ---
  const signH = 112
  ensureSpace(signH + 10)
  fillRect(MARGIN_X, y - signH, CONTENT_W, signH, 0.98, 0.969, 0.949)
  strokeRect(MARGIN_X, y - signH, CONTENT_W, signH, 0.875, 0.82, 0.761, 0.9)

  drawText('PENGESAHAN LOGBOOK FINAL', MARGIN_X + 12, y - 16, 9, { bold: true, color: [0.361, 0.325, 0.29] })
  drawText(`Tanggal cetak: ${formatDateID(generatedDate, true)}`, MARGIN_X + CONTENT_W - 175, y - 16, 8.5, {
    color: [0.361, 0.325, 0.29],
  })

  const leftColX = MARGIN_X + 24
  const rightColX = MARGIN_X + CONTENT_W / 2 + 24
  drawText('Mahasiswa Magang,', leftColX, y - 34, 9, { bold: true })
  drawText('Pembimbing,', rightColX, y - 34, 9, { bold: true })

  drawLine(leftColX, y - 82, leftColX + 190, y - 82, 0.541, 0.435, 0.341, 0.8)
  drawLine(rightColX, y - 82, rightColX + 190, y - 82, 0.541, 0.435, 0.341, 0.8)

  drawText(profile.namaLengkap, leftColX, y - 95, 9, { bold: true })
  drawText(profile.nimInstansi, leftColX, y - 106, 7.8, { color: [0.361, 0.325, 0.29] })

  drawText(profile.namaPembimbing, rightColX, y - 95, 9, { bold: true })
  drawText('Pembimbing Lapangan / Dosen', rightColX, y - 106, 7.8, { color: [0.361, 0.325, 0.29] })

  // Add footer to every page
  const totalPages = pages.length
  for (let p = 0; p < totalPages; p++) {
    const pageRec = pages[p]!
    const footerLine = `0.6 w 0.875 0.82 0.761 RG ${fmt(MARGIN_X)} 34 m ${fmt(MARGIN_X + CONTENT_W)} 34 l S`
    const leftFooter = `BT /F1 8 Tf 0.431 0.384 0.341 rg 1 0 0 1 ${fmt(MARGIN_X)} 22 Tm (${escapePdfString('Rekapin! - Dokumen Final Logbook Magang 3 Bulan')}) Tj ET`
    const rightText = `Halaman ${p + 1} dari ${totalPages}`
    const rightFooter = `BT /F2 8 Tf 0.431 0.384 0.341 rg 1 0 0 1 ${fmt(MARGIN_X + CONTENT_W - rightText.length * 4.6)} 22 Tm (${escapePdfString(rightText)}) Tj ET`
    pageRec.cmds.push(footerLine, leftFooter, rightFooter)
  }

  // Assemble PDF binary with exact byte offsets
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

  // Header
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))

  const pageObjIds: number[] = []
  const contentObjIds: number[] = []
  const imageObjIdByName = new Map<string, number>()

  let nextObjId = 5
  for (let i = 0; i < totalPages; i++) {
    pageObjIds.push(nextObjId++)
    contentObjIds.push(nextObjId++)
  }
  for (const reg of registeredImages) {
    imageObjIdByName.set(reg.name, nextObjId++)
  }

  function writeObj(id: number, body: string) {
    offsets[id] = byteOffset
    pushRaw(`${id} 0 obj\n${body}\nendobj\n`)
  }

  // 1: Catalog
  writeObj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  // 2: Pages
  writeObj(2, `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>`)
  // 3: Helvetica Regular
  writeObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  // 4: Helvetica Bold
  writeObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')

  // Pages & Content Streams
  for (let i = 0; i < totalPages; i++) {
    const pageId = pageObjIds[i]!
    const contentId = contentObjIds[i]!
    const pageRec = pages[i]!
    const xObjectEntries = [...pageRec.imageNames]
      .map((name) => `/${name} ${imageObjIdByName.get(name)} 0 R`)
      .join(' ')
    const xObjectDict = xObjectEntries ? ` /XObject << ${xObjectEntries} >>` : ''

    writeObj(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(PAGE_W)} ${fmt(PAGE_H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xObjectDict} >> /Contents ${contentId} 0 R >>`,
    )
    const streamStr = pageRec.cmds.join('\n')
    const streamBytes = encoder.encode(streamStr)
    offsets[contentId] = byteOffset
    pushRaw(`${contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`)
    pushBytes(streamBytes)
    pushRaw('\nendstream\nendobj\n')
  }

  // Image XObject Streams (JPEG DCTDecode)
  for (const reg of registeredImages) {
    const objId = imageObjIdByName.get(reg.name)!
    const { bytes, width, height, colorSpace } = reg.data
    offsets[objId] = byteOffset
    pushRaw(
      `${objId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace ${colorSpace} /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`,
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

export async function downloadFinalLogbookPdf(input: FinalLogbookPdfInput): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const imageMap = input.imageMap ?? (await prepareLogbookPdfImages(input.logs))
  const pdfBytes = buildFinalLogbookPdf({ ...input, imageMap })
  const copy = new Uint8Array(pdfBytes.byteLength)
  copy.set(pdfBytes)
  const blob = new Blob([copy.buffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const slugName = sanitizePdfText(input.profile.namaLengkap)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const a = document.createElement('a')
  a.href = url
  a.download = `Rekapin-Logbook-Final-${slugName || 'magang'}-${input.generatedDate}.pdf`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
