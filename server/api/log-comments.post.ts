import type { LogComment } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

export default defineEventHandler(async (event) => {
  const body = await readBody<LogComment>(event)
  if (!body?.id || !body?.logId || !body.body?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Komentar tidak valid.' })
  }
  const role = body.role === 'pembimbing' ? 'pembimbing' : 'magang'
  const db = await ensureTidbReady()
  await db.query(
    `REPLACE INTO log_comments (id, log_id, role, author, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [body.id, body.logId, role, body.author || (role === 'pembimbing' ? 'Pembimbing' : 'Mahasiswa'), body.body.trim(), body.createdAt || new Date().toISOString()],
  )
  return { ok: true, id: body.id }
})
