import type { RowDataPacket } from 'mysql2/promise'
import type { LeaveStatus } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'
import { insertNotification } from '../utils/notifications'

interface ReviewLeavePayload {
  id: string
  status: LeaveStatus
  reviewNote?: string
}

export default defineEventHandler(async (event) => {
  const body = await readBody<ReviewLeavePayload>(event)
  if (!body?.id || (body.status !== 'Disetujui' && body.status !== 'Ditolak')) {
    throw createError({ statusCode: 400, statusMessage: 'Keputusan izin tidak valid.' })
  }
  if (body.status === 'Ditolak' && !String(body.reviewNote ?? '').trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Alasan penolakan izin wajib diisi.' })
  }

  const db = await ensureTidbReady()
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT start_date, end_date FROM leave_requests WHERE id = ? LIMIT 1',
    [body.id],
  )
  const leave = rows[0]
  if (!leave) {
    throw createError({ statusCode: 404, statusMessage: 'Pengajuan izin tidak ditemukan.' })
  }

  const reviewNote = String(body.reviewNote ?? '').trim()
  const reviewedAt = new Date().toISOString()
  await db.query(
    `UPDATE leave_requests SET status = ?, review_note = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`,
    [body.status, reviewNote, reviewedAt, reviewedAt, body.id],
  )

  const [profileRows] = await db.query<RowDataPacket[]>(
    'SELECT nama_lengkap FROM intern_profiles WHERE id = ? LIMIT 1',
    ['default-intern'],
  )
  const internName = String(profileRows[0]?.nama_lengkap ?? 'Mahasiswa')
  const dateRange = leave.start_date === leave.end_date ? leave.start_date : `${leave.start_date} s.d. ${leave.end_date}`
  await insertNotification(db, {
    type: 'izin',
    title: body.status === 'Disetujui' ? 'Pengajuan Izin Disetujui' : 'Pengajuan Izin Ditolak',
    body:
      body.status === 'Disetujui'
        ? `Izin ${dateRange} telah disetujui. Hari tersebut tidak perlu diisi logbook. ${reviewNote}`.trim()
        : `Izin ${dateRange} ditolak. ${reviewNote}`.trim(),
    target: { type: 'intern', value: internName },
  })

  return { ok: true, id: body.id, status: body.status }
})
