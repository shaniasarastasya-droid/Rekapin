import type { RowDataPacket } from 'mysql2/promise'
import type { FinalReportStatus } from '#shared/types/internship'
import { ensureTidbReady, mapFinalReportRow } from '../../utils/tidb'

interface ReviewBody {
  status?: FinalReportStatus
  supervisorFeedback?: string
}

const VALID_STATUSES: FinalReportStatus[] = ['Menunggu Review', 'Perlu Revisi', 'Disetujui']

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID laporan akhir wajib diisi.' })
  }

  const body = await readBody<ReviewBody>(event)
  const status = VALID_STATUSES.includes(body?.status as FinalReportStatus)
    ? (body.status as FinalReportStatus)
    : 'Menunggu Review'
  const feedback = String(body?.supervisorFeedback ?? '').trim()
  const now = new Date().toISOString()

  const db = await ensureTidbReady()
  const [exists] = await db.query<RowDataPacket[]>('SELECT id FROM final_reports WHERE id = ? LIMIT 1', [id])
  if (!exists.length) {
    throw createError({ statusCode: 404, statusMessage: 'Laporan akhir tidak ditemukan.' })
  }

  await db.query(
    `UPDATE final_reports
     SET status = ?, supervisor_feedback = ?, reviewed_at = ?, updated_at = ?
     WHERE id = ?`,
    [status, feedback, now, now, id],
  )

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, intern_name, intern_nim, title, summary, file_name, mime_type,
            CASE WHEN LENGTH(file_data) > 0 THEN '1' ELSE '' END AS file_data,
            status, supervisor_feedback, submitted_at, reviewed_at, updated_at
     FROM final_reports WHERE id = ? LIMIT 1`,
    [id],
  )

  return {
    ok: true,
    report: rows[0] ? mapFinalReportRow(rows[0]) : null,
  }
})
