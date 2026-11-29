import type { ReferenceDocument } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

export default defineEventHandler(async (event) => {
  const body = await readBody<ReferenceDocument>(event)
  if (!body?.id || !body?.title) {
    throw createError({ statusCode: 400, statusMessage: 'Data dokumen tidak valid.' })
  }

  const db = await ensureTidbReady()
  await db.query(
    `REPLACE INTO reference_documents
     (id, title, category, month_scope, description, content, file_name, file_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      body.id,
      body.title,
      body.category || 'Template',
      String(body.month ?? 'Semua'),
      body.description ?? '',
      body.content ?? '',
      body.fileName ?? '',
      body.file ? JSON.stringify(body.file) : null,
      body.updatedAt || new Date().toISOString(),
    ],
  )

  return { ok: true, id: body.id }
})
