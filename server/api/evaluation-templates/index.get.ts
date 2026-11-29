import type { RowDataPacket } from 'mysql2/promise'
import { ensureTidbReady, mapEvaluationTemplateRow } from '../../utils/tidb'

export default defineEventHandler(async () => {
  const db = await ensureTidbReady()
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT id, title, notes, file_name, mime_type, CASE WHEN LENGTH(file_data) > 0 THEN "1" ELSE "" END AS file_data, created_at, updated_at FROM evaluation_templates ORDER BY updated_at DESC',
  )
  return {
    ok: true,
    templates: rows.map(mapEvaluationTemplateRow),
  }
})
