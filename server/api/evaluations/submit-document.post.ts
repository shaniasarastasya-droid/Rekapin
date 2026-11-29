import type { RowDataPacket } from 'mysql2/promise'
import { computeEvaluationResult, normalizeEvaluationScores } from '#shared/types/internship'
import { ensureTidbReady, mapEvaluationRow } from '../../utils/tidb'

interface SubmitDocPayload {
  evaluationId?: string
  internName?: string
  internNim?: string
  companyName?: string
  periodLabel?: string
  fileName: string
  mimeType?: string
  fileData: string
  confirmed: boolean
}

const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const MAX_DATA_URL_CHARS = 5_800_000

export default defineEventHandler(async (event) => {
  const body = await readBody<SubmitDocPayload>(event)
  const fileName = String(body?.fileName ?? '').trim()
  const fileData = String(body?.fileData ?? '').trim()
  const mimeType = String(body?.mimeType ?? '').trim()

  if (!body?.confirmed) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Harap centang konfirmasi bahwa dokumen penilaian sudah diisi dan ditandatangani pihak tempat magang.',
    })
  }
  if (!fileName || !fileData) {
    throw createError({ statusCode: 400, statusMessage: 'Berkas dokumen penilaian bertanda tangan wajib diunggah.' })
  }
  const lower = fileName.toLowerCase()
  const isAllowed =
    ALLOWED_MIMES.has(mimeType) ||
    lower.endsWith('.pdf') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp')
  if (!isAllowed) {
    throw createError({ statusCode: 400, statusMessage: 'Dokumen penilaian harus berformat PDF, JPG, atau PNG.' })
  }
  if (fileData.length > MAX_DATA_URL_CHARS) {
    throw createError({ statusCode: 400, statusMessage: 'Ukuran dokumen terlalu besar (maksimal 4 MB).' })
  }

  const db = await ensureTidbReady()
  const now = new Date().toISOString()

  let targetId = String(body.evaluationId ?? '').trim()
  if (targetId) {
    const [check] = await db.query<RowDataPacket[]>('SELECT id FROM performance_evaluations WHERE id = ? LIMIT 1', [targetId])
    if (!check.length) targetId = ''
  }

  if (!targetId) {
    const [latest] = await db.query<RowDataPacket[]>(
      'SELECT id FROM performance_evaluations ORDER BY updated_at DESC LIMIT 1',
    )
    if (latest[0]?.id) {
      targetId = String(latest[0].id)
    }
  }

  if (targetId) {
    await db.query(
      `UPDATE performance_evaluations
       SET submitted_file_name = ?,
           submitted_mime_type = ?,
           submitted_file_data = ?,
           submitted_confirmed = 1,
           submitted_at = ?,
           updated_at = ?
       WHERE id = ?`,
      [fileName, mimeType || 'application/octet-stream', fileData, now, now, targetId],
    )
  } else {
    targetId = `eval-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const scores = normalizeEvaluationScores({
      kedisiplinan: 0,
      kualitasKerja: 0,
      inisiatif: 0,
      kerjaSama: 0,
      etikaProfesional: 0,
    })
    const { finalScore, predicate } = computeEvaluationResult(scores)
    await db.query(
      `INSERT INTO performance_evaluations
       (id, intern_name, intern_nim, company_name, period_label, scores_json, final_score, predicate, notes, status, document_name, document_mime, document_data_url, submitted_file_name, submitted_mime_type, submitted_file_data, submitted_confirmed, submitted_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 'Draft', '', '', '', ?, ?, ?, 1, ?, ?, ?)`,
      [
        targetId,
        String(body.internName ?? 'Mahasiswa Magang').trim() || 'Mahasiswa Magang',
        String(body.internNim ?? '').trim(),
        String(body.companyName ?? 'Tempat Magang').trim() || 'Tempat Magang',
        String(body.periodLabel ?? 'Bulan 1–3').trim() || 'Bulan 1–3',
        JSON.stringify(scores),
        finalScore,
        predicate,
        fileName,
        mimeType || 'application/octet-stream',
        fileData,
        now,
        now,
        now,
      ],
    )
  }

  const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM performance_evaluations WHERE id = ? LIMIT 1', [targetId])
  return {
    ok: true,
    evaluation: rows[0] ? mapEvaluationRow(rows[0], false) : null,
  }
})
