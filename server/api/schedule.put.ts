import type { RowDataPacket } from 'mysql2/promise'
import { addDays, type InternProfile } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export default defineEventHandler(async (event) => {
  const body = await readBody<Partial<InternProfile>>(event)
  const startDate = String(body?.startDate ?? '').trim()
  const endDate = String(body?.endDate ?? '').trim()

  if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Format tanggal mulai dan selesai magang harus YYYY-MM-DD.',
    })
  }
  if (endDate < startDate) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Tanggal selesai magang harus sama atau setelah tanggal mulai.',
    })
  }

  const rawReportDeadline = String(body?.finalReportDeadline ?? '').trim()
  const rawEvalDeadline = String(body?.evaluationDeadline ?? '').trim()
  const finalReportDeadline = ISO_DATE_RE.test(rawReportDeadline) ? rawReportDeadline : addDays(endDate, 7)
  const evaluationDeadline = ISO_DATE_RE.test(rawEvalDeadline) ? rawEvalDeadline : addDays(endDate, 3)
  const scheduleNotes = String(body?.scheduleNotes ?? '').trim()

  const db = await ensureTidbReady()
  const [existingRows] = await db.query<RowDataPacket[]>(
    'SELECT * FROM intern_profiles WHERE id = ? LIMIT 1',
    ['default-intern'],
  )
  const current = existingRows[0]
  const now = new Date().toISOString()

  const nextProfile: InternProfile = {
    namaLengkap: String(body?.namaLengkap ?? current?.nama_lengkap ?? 'Nadia Putri Ramadhani').trim() || 'Nadia Putri Ramadhani',
    nimInstansi: String(body?.nimInstansi ?? current?.nim_instansi ?? '').trim(),
    divisiPosisi: String(body?.divisiPosisi ?? current?.divisi_posisi ?? '').trim(),
    namaPembimbing: String(body?.namaPembimbing ?? current?.nama_pembimbing ?? 'Ibu Sari Wulandari').trim() || 'Ibu Sari Wulandari',
    whatsapp: String(body?.whatsapp ?? current?.whatsapp ?? '').trim(),
    startDate,
    endDate,
    finalReportDeadline,
    evaluationDeadline,
    scheduleNotes,
  }

  await db.query(
    `REPLACE INTO intern_profiles
     (id, nama_lengkap, nim_instansi, divisi_posisi, nama_pembimbing, whatsapp, start_date, end_date, final_report_deadline, evaluation_deadline, schedule_notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'default-intern',
      nextProfile.namaLengkap,
      nextProfile.nimInstansi,
      nextProfile.divisiPosisi,
      nextProfile.namaPembimbing,
      nextProfile.whatsapp,
      nextProfile.startDate,
      nextProfile.endDate,
      nextProfile.finalReportDeadline,
      nextProfile.evaluationDeadline,
      nextProfile.scheduleNotes,
      now,
    ],
  )

  return { ok: true, profile: nextProfile }
})
