import type { RowDataPacket } from 'mysql2/promise'
import type { Role } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

interface PatchNotifPayload {
  action: 'toggle' | 'markAllRead'
  id?: string
  read?: boolean
  role?: Role
}

function parseRoles(raw: unknown, legacyRead: boolean): Role[] {
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter((value): value is Role => value === 'magang' || value === 'pembimbing')
      }
    } catch {
      // Fall back to the legacy read flag below.
    }
  }
  return legacyRead ? ['magang', 'pembimbing'] : []
}

function withRole(roles: Role[], role: Role, read: boolean): Role[] {
  const set = new Set(roles)
  if (read) set.add(role)
  else set.delete(role)
  return [...set]
}

export default defineEventHandler(async (event) => {
  const body = await readBody<PatchNotifPayload>(event)
  const role: Role = body?.role === 'pembimbing' ? 'pembimbing' : 'magang'
  if (body?.action !== 'toggle' && body?.action !== 'markAllRead') {
    throw createError({ statusCode: 400, statusMessage: 'Aksi notifikasi tidak valid.' })
  }
  const db = await ensureTidbReady()

  if (body.action === 'markAllRead') {
    const [rows] = await db.query<RowDataPacket[]>('SELECT id, is_read, read_by_json FROM notifications')
    for (const row of rows) {
      const roles = withRole(parseRoles(row.read_by_json, Boolean(Number(row.is_read))), role, true)
      await db.query('UPDATE notifications SET is_read = ?, read_by_json = ? WHERE id = ?', [
        roles.length >= 2 ? 1 : 0,
        JSON.stringify(roles),
        row.id,
      ])
    }
    return { ok: true }
  }

  if (!body.id) {
    throw createError({ statusCode: 400, statusMessage: 'ID notifikasi wajib diisi.' })
  }
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT is_read, read_by_json FROM notifications WHERE id = ? LIMIT 1',
    [body.id],
  )
  const current = rows[0]
  const roles = withRole(parseRoles(current?.read_by_json, Boolean(Number(current?.is_read))), role, !!body.read)
  await db.query('UPDATE notifications SET is_read = ?, read_by_json = ? WHERE id = ?', [
    roles.length >= 2 ? 1 : 0,
    JSON.stringify(roles),
    body.id,
  ])
  return { ok: true, id: body.id }
})
