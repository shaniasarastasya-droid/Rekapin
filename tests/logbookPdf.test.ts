import { describe, expect, it } from 'vitest'
import { createSeedState } from '../shared/types/internship'
import { buildFinalLogbookPdf, parseJpegInfo, sanitizePdfText } from '../app/utils/logbookPdf'

// Valid minimal 1x1 RGB JPEG (base64)
const TINY_JPEG_B64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

describe('ekspor logbook final PDF', () => {
  it('menormalisasi tanda baca dan menghapus emoji non-WinAnsi', () => {
    expect(sanitizePdfText('Halo 👋 — "rekap" ✓ (selesai)')).toBe('Halo - "rekap" [v] (selesai)')
  })

  it('membaca dimensi dan colorspace JPEG valid', () => {
    const bytes = Uint8Array.from(Buffer.from(TINY_JPEG_B64, 'base64'))
    const info = parseJpegInfo(bytes)
    expect(info).not.toBeNull()
    expect(info?.width).toBe(1)
    expect(info?.height).toBe(1)
  })

  it('menyematkan XObject gambar preview bukti ke dalam biner PDF', () => {
    const seed = createSeedState()
    const logWithJpeg = {
      ...seed.logs[0]!,
      attachments: [
        {
          id: 'att-jpeg-test',
          kind: 'bukti' as const,
          source: 'camera' as const,
          name: 'foto-bukti-test.jpg',
          mime: 'image/jpeg',
          dataUrl: `data:image/jpeg;base64,${TINY_JPEG_B64}`,
          createdAt: '2026-01-05T08:00:00.000Z',
        },
      ],
    }

    const bytes = buildFinalLogbookPdf({
      profile: seed.profile,
      logs: [logWithJpeg],
      scopeLabel: 'Bulan 1',
      generatedDate: '2026-02-11',
    })

    const text = new TextDecoder('latin1').decode(bytes)
    expect(text).toContain('/Subtype /Image')
    expect(text).toContain('/Filter /DCTDecode')
    expect(text).toContain('/XObject << /Im1')
    expect(text).toContain('/Im1 Do')
    expect(text).toContain('Preview Bukti Gambar:')
  })

  it('menghasilkan berkas biner PDF 1.4 valid lengkap dengan metadata dan pengesahan', () => {
    const seed = createSeedState()
    const bytes = buildFinalLogbookPdf({
      profile: seed.profile,
      logs: seed.logs.slice(0, 5),
      scopeLabel: 'Bulan 1 · Semua Status',
      generatedDate: '2026-02-11',
    })

    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trim().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/Type /Catalog')
    expect(text).toContain('/Type /Pages')
    expect(text).toContain('/BaseFont /Helvetica')
    expect(text).toContain('xref')
    expect(text).toContain('startxref')
    expect(text).toContain(seed.profile.namaLengkap)
    expect(text).toContain(seed.profile.namaPembimbing)
    expect(text).toContain('PENGESAHAN LOGBOOK FINAL')
  })

  it('membuat beberapa halaman otomatis untuk rekap 3 bulan penuh', () => {
    const seed = createSeedState()
    const bytes = buildFinalLogbookPdf({
      profile: seed.profile,
      logs: seed.logs,
      scopeLabel: 'Semua Bulan (Bulan 1-3)',
      generatedDate: '2026-03-31',
    })

    const text = new TextDecoder('latin1').decode(bytes)
    const countMatch = text.match(/\/Type \/Pages \/Kids \[.*?\] \/Count (\d+)/)
    expect(countMatch).not.toBeNull()
    expect(Number(countMatch?.[1] ?? 0)).toBeGreaterThan(3)
    expect(text).toContain('Halaman 1 dari')
  })
})
