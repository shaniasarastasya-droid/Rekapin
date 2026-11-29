import type { RowDataPacket } from 'mysql2/promise'
import {
  computeEvaluationResult,
  normalizeEvaluationScores,
  type EvaluationScores,
  type EvaluationStatus,
} from '#shared/types/internship'
import { ensureTidbReady, mapEvaluationRow } from '../../utils/tidb'

interface UpdateEvaluationPayload {
  internName?: string
  internNim?: string
  companyName?: string
  periodLabel?: string
  scores?: Partial<EvaluationScores>
  notes?: string
  status?: EvaluationStatus
  documentName?: string
  documentMime?: string
  documentDataUrl?: string
  removeDocument?: boolean
}

const ALLOWED_DOC_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const MAX_DATA_URL_CHARS = 5_800_000

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID penilaian wajib diisi.' })
  }

  const db = await ensureTidbReady()
  const [existingRows] = await db.query<RowDataPacket[]>(
    'SELECT * FROM performance_evaluations WHERE id = ? LIMIT 1',
    [id],
  )
  const existingRow = existingRows[0]
  if (!existingRow) {
    throw createError({ statusCode: 404, statusMessage: 'Data penilaian kinerja tidak ditemukan.' })
  }

  const existing = mapEvaluationRow(existingRow, true)
  const body = await readBody<UpdateEvaluationPayload>(event)

  const internName = String(body?.internName ?? existing.internName).trim()
  const companyName = String(body?.companyName ?? existing.companyName).trim()
  if (!internName || !companyName) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Nama mahasiswa dan nama perusahaan/instansi tempat magang wajib diisi.',
    })
  }

  const internNim = String(body?.internNim ?? existing.internNim).trim()
  const periodLabel = String(body?.periodLabel ?? existing.periodLabel).trim() || 'Bulan 1–3'
  const notes = String(body?.notes ?? existing.notes).trim()
  const status: EvaluationStatus = body?.status === 'Final' ? 'Final' : body?.status === 'Draft' ? 'Draft' : existing.status
  const scores = body?.scores ? normalizeEvaluationScores(body.scores) : existing.scores
  const { finalScore, predicate } = computeEvaluationResult(scores)

  let documentName = existing.documentName
  let documentMime = existing.documentMime
  let documentDataUrl = existing.documentDataUrl

  if (body?.removeDocument) {
    documentName = ''
    documentMime = ''
    documentDataUrl = ''
  } else if (body?.documentDataUrl && body.documentDataUrl.trim()) {
    const nextUrl = body.documentDataUrl.trim()
    const nextMime = String(body.documentMime ?? '').trim()
    if (nextUrl.length > MAX_DATA_URL_CHARS) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Ukuran dokumen penilaian terlalu besar (maksimal 4 MB).',
      })
    }
    if (nextMime && !ALLOWED_DOC_MIMES.has(nextMime)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Dokumen penilaian harus berformat PDF, JPG, atau PNG.',
      })
    }
    documentName = String(body.documentName ?? '').trim() || 'dokumen-penilaian'
    documentMime = nextMime || 'application/octet-stream'
    documentDataUrl = nextUrl
  }

  const updatedAt = new Date().toISOString()

  await db.query(
    `UPDATE performance_evaluations
     SET intern_name = ?,
         intern_nim = ?,
         company_name = ?,
         period_label = ?,
         scores_json = ?,
         final_score = ?,
         predicate = ?,
         notes = ?,
         status = ?,
         document_name = ?,
         document_mime = ?,
         document_data_url = ?,
         updated_at = ?
     WHERE id = ?`,
    [
      internName,
      internNim,
      companyName,
      periodLabel,
      JSON.stringify(scores),
      finalScore,
      predicate,
      notes,
      status,
      documentName,
      documentMime,
      documentDataUrl,
      updatedAt,
      id,
    ],
  )

  return {
    ok: true,
    evaluation: {
      id,
      internName,
      internNim,
      companyName,
      periodLabel,
      scores,
      finalScore,
      predicate,
      notes,
      status,
      documentName,
      documentMime,
      documentDataUrl: '',
      hasDocument: Boolean(documentDataUrl),
      submittedFileName: existing.submittedFileName,
      submittedMimeType: existing.submittedMimeType,
      hasSubmittedDocument: existing.hasSubmittedDocument,
      submittedConfirmed: existing.submittedConfirmed,
      submittedAt: existing.submittedAt,
      createdAt: existing.createdAt,
      updatedAt,
    },
  }
})
