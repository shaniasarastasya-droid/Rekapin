import { randomUUID } from 'node:crypto'
import type { Pool } from 'mysql2/promise'
import type { NotificationTarget, NotificationType, Role } from '#shared/types/internship'

export interface NewNotification {
  type: NotificationType
  title: string
  body: string
  target: NotificationTarget
  readByRoles?: Role[]
}

export async function insertNotification(db: Pool, input: NewNotification): Promise<string> {
  const id = `notif-${randomUUID()}`
  await db.query(
    `REPLACE INTO notifications (id, type, title, body, date, is_read, read_by_json, target_json)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      input.type,
      input.title,
      input.body,
      new Date().toISOString(),
      JSON.stringify(input.readByRoles ?? []),
      JSON.stringify(input.target),
    ],
  )
  return id
}
