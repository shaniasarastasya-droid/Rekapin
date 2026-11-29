import type { Attendance } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

export default defineEventHandler(async (event) => {
  const body = await readBody<Attendance>(event)
  if (!body?.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    throw createError({ statusCode: 400, statusMessage: 'Tanggal absensi tidak valid.' })
  }
  if (!body.checkIn && !body.checkOut) {
    throw createError({ statusCode: 400, statusMessage: 'Isi waktu check-in atau check-out terlebih dahulu.' })
  }

  const db = await ensureTidbReady()
  await db.query(
    `REPLACE INTO attendance
     (attendance_date, check_in, check_out, note, lat, lng, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      body.date,
      body.checkIn ?? '',
      body.checkOut ?? '',
      body.note ?? '',
      Number.isFinite(body.lat) ? body.lat : null,
      Number.isFinite(body.lng) ? body.lng : null,
      body.updatedAt || new Date().toISOString(),
    ],
  )
  return { ok: true, date: body.date }
})
