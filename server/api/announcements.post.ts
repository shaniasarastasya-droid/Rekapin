import type { Announcement } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

export default defineEventHandler(async (event) => {
  const body = await readBody<Announcement>(event)
  if (!body?.id || !body?.title) {
    throw createError({ statusCode: 400, statusMessage: 'Data pengumuman tidak valid.' })
  }

  const db = await ensureTidbReady()
  await db.query(
    'REPLACE INTO announcements (id, title, body, date) VALUES (?, ?, ?, ?)',
    [body.id, body.title, body.body ?? '', body.date || new Date().toISOString()],
  )

  return { ok: true, id: body.id }
})
