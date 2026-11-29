import type { LeaveRequest } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export default defineEventHandler(async (event) => {
  const body = await readBody<LeaveRequest>(event)
  if (
    !body?.id ||
    !DATE_PATTERN.test(body.startDate ?? '') ||
    !DATE_PATTERN.test(body.endDate ?? '') ||
    body.endDate < body.startDate
  ) {
    throw createError({ statusCode: 400, statusMessage: 'Rentang tanggal izin tidak valid.' })
  }
  if (!['izin', 'sakit', 'cuti'].includes(body.type) || !String(body.reason ?? '').trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Jenis dan alasan izin wajib diisi.' })
  }

  const db = await ensureTidbReady()
  await db.query(
    `REPLACE INTO leave_requests
     (id, start_date, end_date, type, reason, status, attachment_json, review_note, reviewed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      body.id,
      body.startDate,
      body.endDate,
      body.type,
      body.reason.trim(),
      'Diajukan',
      body.attachment ? JSON.stringify(body.attachment) : null,
      '',
      '',
      body.createdAt || new Date().toISOString(),
      body.updatedAt || new Date().toISOString(),
    ],
  )
  return { ok: true, id: body.id }
})
