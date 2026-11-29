import type { RowDataPacket } from 'mysql2/promise'
import {
  isNotificationUnreadForRole,
  notificationsForRole,
  type Role,
} from '#shared/types/internship'
import { ensureTidbReady, mapNotificationRow } from '../../utils/tidb'

export default defineEventHandler(async (event) => {
  const role: Role = getQuery(event).role === 'pembimbing' ? 'pembimbing' : 'magang'
  const db = await ensureTidbReady()
  const [notifRows] = await db.query<RowDataPacket[]>('SELECT * FROM notifications ORDER BY date DESC')
  const [profileRows] = await db.query<RowDataPacket[]>(
    'SELECT nama_lengkap, divisi_posisi FROM intern_profiles WHERE id = ? LIMIT 1',
    ['default-intern'],
  )
  const profileRow = profileRows[0]
  const profile = {
    namaLengkap: String(profileRow?.nama_lengkap ?? ''),
    divisiPosisi: String(profileRow?.divisi_posisi ?? ''),
  }

  const notifications = notificationsForRole(notifRows.map(mapNotificationRow), role, profile)

  return {
    ok: true,
    role,
    notifications,
    unreadCount: notifications.filter((n) => isNotificationUnreadForRole(n, role)).length,
  }
})
