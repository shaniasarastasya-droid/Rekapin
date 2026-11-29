import { randomUUID } from 'node:crypto'
import type { RowDataPacket } from 'mysql2/promise'
import type { DailyLog, LogRevisionSnapshot } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'
import { insertNotification } from '../utils/notifications'

export async function saveDailyLogToTidb(body: DailyLog) {
  if (!body?.id || !body?.date) {
    throw createError({ statusCode: 400, statusMessage: 'Data logbook tidak valid.' })
  }

  const db = await ensureTidbReady()

  if (body.status === 'Perlu Revisi' && !String(body.feedback ?? '').trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Alasan revisi wajib diisi.' })
  }

  const [existingRows] = await db.query<RowDataPacket[]>(
    `SELECT status, aktivitas, hasil, kendala_solusi, jam_kerja, feedback
     FROM daily_logs WHERE id = ? LIMIT 1`,
    [body.id],
  )
  const existing = existingRows[0]

  // Strict server-side validation for submitted logbooks: must have Berkas Harian Bertanda Tangan
  if (body.status === 'Menunggu Review') {
    const [attRows] = await db.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM log_attachments WHERE log_id = ? AND kind = 'bukti'`,
      [body.id],
    )
    const dbCount = Number(attRows[0]?.cnt ?? 0)
    const payloadCount = Array.isArray(body.attachments)
      ? body.attachments.filter((a) => a.kind === 'bukti').length
      : 0

    if (dbCount < 1 && payloadCount < 1) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Wajib melampirkan Berkas Harian Bertanda Tangan (JPG, PNG, atau PDF) sebelum mengirim logbook.',
      })
    }
    if (!body.signedConfirmed) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Harap centang konfirmasi bahwa berkas memuat tanda tangan dari tempat magang.',
      })
    }
  }

  await db.query(
    `INSERT INTO daily_logs
     (id, log_date, month, week, aktivitas, hasil, kendala_solusi, jam_kerja, status, checklist_json, feedback, signed_confirmed, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       month = VALUES(month),
       week = VALUES(week),
       aktivitas = VALUES(aktivitas),
       hasil = VALUES(hasil),
       kendala_solusi = VALUES(kendala_solusi),
       jam_kerja = VALUES(jam_kerja),
       status = VALUES(status),
       checklist_json = VALUES(checklist_json),
       feedback = VALUES(feedback),
       signed_confirmed = VALUES(signed_confirmed),
       updated_at = VALUES(updated_at)`,
    [
      body.id,
      body.date,
      Number(body.month) || 1,
      Number(body.week) || 1,
      body.aktivitas ?? '',
      body.hasil ?? '',
      body.kendalaSolusi ?? '',
      body.jamKerja ?? '',
      body.status ?? 'Draft',
      JSON.stringify(Array.isArray(body.checklist) ? body.checklist : []),
      body.feedback ?? '',
      body.signedConfirmed ? 1 : 0,
      body.updatedAt || new Date().toISOString(),
    ],
  )

  const previousStatus = String(existing?.status ?? '')
  if (
    existing &&
    previousStatus !== body.status &&
    (body.status === 'Menunggu Review' || body.status === 'Perlu Revisi' || body.status === 'Disetujui')
  ) {
    const before: LogRevisionSnapshot = {
      aktivitas: String(existing.aktivitas ?? ''),
      hasil: String(existing.hasil ?? ''),
      kendalaSolusi: String(existing.kendala_solusi ?? ''),
      jamKerja: String(existing.jam_kerja ?? ''),
      feedback: String(existing.feedback ?? ''),
    }
    const actorRole = body.status === 'Menunggu Review' ? 'magang' : 'pembimbing'
    const [profileRows] = await db.query<RowDataPacket[]>(
      'SELECT nama_lengkap, nama_pembimbing FROM intern_profiles WHERE id = ? LIMIT 1',
      ['default-intern'],
    )
    const internName = String(profileRows[0]?.nama_lengkap ?? 'Mahasiswa')
    const supervisorName = String(profileRows[0]?.nama_pembimbing ?? 'Pembimbing')
    const actorName = actorRole === 'magang' ? internName : supervisorName
    const createdAt = new Date().toISOString()

    await db.query(
      `REPLACE INTO log_revisions
       (id, log_id, log_date, from_status, to_status, before_json, note, actor_role, actor_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `rev-${randomUUID()}`,
        body.id,
        body.date,
        previousStatus,
        body.status,
        JSON.stringify(before),
        body.status === 'Perlu Revisi' ? String(body.feedback ?? '') : '',
        actorRole,
        actorName,
        createdAt,
      ],
    )

    if (body.status === 'Menunggu Review') {
      await insertNotification(db, {
        type: 'logbook',
        title: 'Logbook Menunggu Review',
        body: `Catatan ${body.date} dari ${internName} siap ditinjau.`,
        target: { type: 'all' },
      })
    } else {
      await insertNotification(db, {
        type: body.status === 'Perlu Revisi' ? 'revisi' : 'persetujuan',
        title: body.status === 'Perlu Revisi' ? 'Logbook Perlu Revisi' : 'Logbook Disetujui',
        body:
          body.status === 'Perlu Revisi'
            ? `Catatan ${body.date} perlu diperbarui. ${String(body.feedback ?? '').trim()}`
            : `Catatan ${body.date} telah disetujui oleh ${supervisorName}.`,
        target: { type: 'intern', value: internName },
      })
    }
  }

  return { ok: true, id: body.id }
}

export default defineEventHandler(async (event) => {
  const body = await readBody<DailyLog>(event)
  return await saveDailyLogToTidb(body)
})
