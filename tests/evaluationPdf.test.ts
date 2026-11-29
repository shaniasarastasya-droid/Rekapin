import { describe, expect, it } from 'vitest'
import { createSeedState, type PerformanceEvaluation } from '../shared/types/internship'
import { buildFinalLogbookPdf, parseJpegInfo } from '../app/utils/logbookPdf'
import { buildEvaluationPdf, buildSingleImagePdf } from '../app/utils/evaluationPdf'

const TINY_JPEG_B64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

const sampleEvaluation: PerformanceEvaluation = {
  id: 'eval-test-1',
  internName: 'Nadia Putri Ramadhani',
  internNim: '2110411032 · Universitas Nusantara',
  companyName: 'Divisi Produk Digital',
  periodLabel: 'Bulan 1–3',
  scores: {
    kedisiplinan: 92,
    kualitasKerja: 88,
    inisiatif: 86,
    kerjaSama: 90,
    etikaProfesional: 94,
  },
  finalScore: 90,
  predicate: 'A / Sangat Baik',
  notes: 'Sangat disiplin, teliti, dan mampu menyelesaikan target magang dengan baik.',
  status: 'Final',
  documentName: '',
  documentMime: '',
  hasDocument: false,
  submittedFileName: '',
  submittedMimeType: '',
  hasSubmittedDocument: false,
  submittedAt: null,
  createdAt: '2026-03-31T08:00:00.000Z',
  updatedAt: '2026-03-31T08:00:00.000Z',
}

describe('ekspor & cetak PDF penilaian kinerja bersih tanpa localhost', () => {
  it('menghasilkan PDF 1 halaman A4 untuk Template Kosong tanpa teks localhost', () => {
    const seed = createSeedState()
    const bytes = buildEvaluationPdf({
      mode: 'blank',
      evaluation: null,
      profile: seed.profile,
      generatedDate: '2026-03-31',
    })

    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trim().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/Count 1')
    expect(text).toContain('LEMBAR PENILAIAN KINERJA MAGANG')
    expect(text).toContain('Template Kosong \\(Pengisian Manual\\)')
    expect(text).toContain('PENGESAHAN & STEMPEL INSTANSI')
    expect(text.toLowerCase()).not.toContain('localhost')
    expect(text.toLowerCase()).not.toContain('http://')
  })

  it('menghasilkan PDF 1 halaman A4 untuk Hasil Penilaian terisi tanpa teks localhost', () => {
    const seed = createSeedState()
    const bytes = buildEvaluationPdf({
      mode: 'filled',
      evaluation: sampleEvaluation,
      profile: seed.profile,
      generatedDate: '2026-03-31',
    })

    const text = new TextDecoder('latin1').decode(bytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trim().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/Count 1')
    expect(text).toContain('Nadia Putri Ramadhani')
    expect(text).toContain('90.0')
    expect(text).toContain('A / Sangat Baik')
    expect(text).toContain('Sangat disiplin')
    expect(text.toLowerCase()).not.toContain('localhost')
    expect(text.toLowerCase()).not.toContain('http://')
  })

  it('membungkus gambar template menjadi PDF 1 halaman A4 tanpa teks localhost', () => {
    const jpegBytes = Uint8Array.from(Buffer.from(TINY_JPEG_B64, 'base64'))
    const jpeg = parseJpegInfo(jpegBytes)
    expect(jpeg).not.toBeNull()

    const pdfBytes = buildSingleImagePdf(jpeg!)
    const text = new TextDecoder('latin1').decode(pdfBytes)
    expect(text.startsWith('%PDF-1.4')).toBe(true)
    expect(text.trim().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/Count 1')
    expect(text).toContain('/Subtype /Image')
    expect(text).toContain('/Filter /DCTDecode')
    expect(text).toContain('/Im1 Do')
    expect(text.toLowerCase()).not.toContain('localhost')
  })

  it('memastikan PDF Logbook Final tidak pernah menyertakan teks localhost', () => {
    const seed = createSeedState()
    const pdfBytes = buildFinalLogbookPdf({
      profile: seed.profile,
      logs: seed.logs.slice(0, 4),
      scopeLabel: 'Bulan 1 · Semua Status',
      generatedDate: '2026-03-31',
    })
    const text = new TextDecoder('latin1').decode(pdfBytes)
    expect(text.toLowerCase()).not.toContain('localhost')
    expect(text.toLowerCase()).not.toContain('http://')
  })
})
