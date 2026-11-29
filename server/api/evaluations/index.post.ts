import {
  computeEvaluationResult,
  normalizeEvaluationScores,
  type EvaluationScores,
  type EvaluationStatus,
  type PerformanceEvaluation,
} from '#shared/types/internship'
import { ensureTidbReady } from '../../utils/tidb'

interface CreateEvaluationPayload {
  internName: string
  internNim?: string
  companyName: string
  periodLabel?: string
  scores: Partial<EvaluationScores>
  notes?: string
  status?: EvaluationStatus
  documentName?: string
  documentMime?: string
  documentDataUrl?: string
}

const ALLOWED_DOC_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const MAX_DATA_URL_CHARS = 5_800_000 // ~4.2 MB binary as base64

export default defineEventHandler(async (event) => {
  const body = await readBody<CreateEvaluationPayload>(event)
  const internName = String(body?.internName ?? '').trim()
  const companyName = String(body?.companyName ?? '').trim()

  if (!internName || !companyName) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Nama mahasiswa dan nama perusahaan/instansi tempat magang wajib diisi.',
    })
  }

  const documentDataUrl = String(body.documentDataUrl ?? '').trim()
  const documentMime = String(body.documentMime ?? '').trim()
  const documentName = String(body.documentName ?? '').trim()

  if (documentDataUrl) {
    if (documentDataUrl.length > MAX_DATA_URL_CHARS) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Ukuran dokumen penilaian terlalu besar (maksimal 4 MB).',
      })
    }
    if (documentMime && !ALLOWED_DOC_MIMES.has(documentMime)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Dokumen penilaian harus berformat PDF, JPG, atau PNG.',
      })
    }
  }

  const scores = normalizeEvaluationScores(body.scores ?? {})
  const { finalScore, predicate } = computeEvaluationResult(scores)
  const status: EvaluationStatus = body.status === 'Final' ? 'Final' : 'Draft'
  const now = new Date().toISOString()
  const id = `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

  const db = await ensureTidbReady()
  await db.query(
    `INSERT INTO performance_evaluations
     (id, intern_name, intern_nim, company_name, period_label, scores_json, final_score, predicate, notes, status, document_name, document_mime, document_data_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      internName,
      String(body.internNim ?? '').trim(),
      companyName,
      String(body.periodLabel ?? 'Bulan 1–3').trim() || 'Bulan 1–3',
      JSON.stringify(scores),
      finalScore,
      predicate,
      String(body.notes ?? '').trim(),
      status,
      documentName,
      documentMime,
      documentDataUrl,
      now,
      now,
    ],
  )

  const evaluation: PerformanceEvaluation = {
    id,
    internName,
    internNim: String(body.internNim ?? '').trim(),
    companyName,
    periodLabel: String(body.periodLabel ?? 'Bulan 1–3').trim() || 'Bulan 1–3',
    scores,
    finalScore,
    predicate,
    notes: String(body.notes ?? '').trim(),
    status,
    documentName,
    documentMime,
    documentDataUrl: '',
    hasDocument: Boolean(documentDataUrl),
    submittedFileName: '',
    submittedMimeType: '',
    hasSubmittedDocument: false,
    submittedConfirmed: false,
    submittedAt: '',
    createdAt: now,
    updatedAt: now,
  }

  return { ok: true, evaluation }
})
