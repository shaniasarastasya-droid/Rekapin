import type { AppNotification, Role } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

export default defineEventHandler(async (event) => {
  const body = await readBody<AppNotification>(event)
  if (!body?.id || !body?.title) {
    throw createError({ statusCode: 400, statusMessage: 'Data notifikasi tidak valid.' })
  }

  const db = await ensureTidbReady()
  const readByRoles: Role[] = body.readByRoles ?? (body.read ? ['magang', 'pembimbing'] : [])
  await db.query(
    `REPLACE INTO notifications
     (id, type, title, body, date, is_read, read_by_json, target_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      body.id,
      body.type || 'revisi',
      body.title,
      body.body ?? '',
      body.date || new Date().toISOString(),
      readByRoles.length >= 2 ? 1 : 0,
      JSON.stringify(readByRoles),
      JSON.stringify(body.target ?? { type: 'all' }),
    ],
  )

  return { ok: true, id: body.id }
})
