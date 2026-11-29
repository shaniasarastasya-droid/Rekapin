import type { DailyGuide } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

export default defineEventHandler(async (event) => {
  const body = await readBody<DailyGuide>(event)
  if (!body?.id || !body?.title) {
    throw createError({ statusCode: 400, statusMessage: 'Data panduan harian tidak valid.' })
  }

  const db = await ensureTidbReady()
  await db.query(
    `REPLACE INTO daily_guides
     (id, month, scope, scope_value, title, instructions, checklist_json, attachment_name, guide_file_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      body.id,
      Number(body.month) || 1,
      body.scope || 'global',
      body.scopeValue ?? '',
      body.title,
      body.instructions ?? '',
      JSON.stringify(Array.isArray(body.checklist) ? body.checklist : []),
      body.attachmentName ?? '',
      body.guideFile ? JSON.stringify(body.guideFile) : null,
      body.updatedAt || new Date().toISOString(),
    ],
  )

  return { ok: true, id: body.id }
})
