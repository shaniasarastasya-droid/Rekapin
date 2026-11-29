import type { RowDataPacket } from 'mysql2/promise'
import { ensureTidbReady, mapFinalReportRow } from '../../utils/tidb'

export default defineEventHandler(async () => {
  const db = await ensureTidbReady()
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, intern_name, intern_nim, title, summary, file_name, mime_type,
            CASE WHEN LENGTH(file_data) > 0 THEN '1' ELSE '' END AS file_data,
            status, supervisor_feedback, submitted_at, reviewed_at, updated_at
     FROM final_reports
     ORDER BY updated_at DESC`,
  )
  return {
    ok: true,
    reports: rows.map(mapFinalReportRow),
  }
})
