import type { RowDataPacket } from 'mysql2/promise'
import { MAX_BUKTI_IMAGES, type Attachment, type DailyLog } from '#shared/types/internship'
import { ensureTidbReady } from '../utils/tidb'

interface AttachPayload {
  log: DailyLog
  attachment: Attachment
}

function isAllowedSignedDocMime(mime: string, name: string): boolean {
  const lower = name.toLowerCase()
  return (
    mime.startsWith('image/') ||
    mime === 'application/pdf' ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.pdf')
  )
}

export default defineEventHandler(async (event) => {
  const body = await readBody<AttachPayload>(event)
  if (!body?.log?.id || !body?.log?.date || !body?.attachment?.id) {
    throw createError({ statusCode: 400, statusMessage: 'Payload lampiran tidak valid.' })
  }

  const { log, attachment } = body
  const db = await ensureTidbReady()

  if (attachment.kind === 'bukti') {
    if (!isAllowedSignedDocMime(attachment.mime || '', attachment.name || '')) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Berkas Harian Bertanda Tangan harus berformat JPG, PNG, atau PDF.',
      })
    }
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM log_attachments WHERE log_id = ? AND kind = 'bukti'`,
      [log.id],
    )
    if (Number(rows[0]?.cnt ?? 0) >= MAX_BUKTI_IMAGES) {
      throw createError({
        statusCode: 400,
        statusMessage: `Maksimal ${MAX_BUKTI_IMAGES} berkas untuk Berkas Harian Bertanda Tangan.`,
      })
    }
  }

  await db.query(
    `INSERT IGNORE INTO daily_logs
     (id, log_date, month, week, aktivitas, hasil, kendala_solusi, jam_kerja, status, checklist_json, feedback, signed_confirmed, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      log.id,
      log.date,
      Number(log.month) || 1,
      Number(log.week) || 1,
      log.aktivitas ?? '',
      log.hasil ?? '',
      log.kendalaSolusi ?? '',
      log.jamKerja ?? '',
      log.status ?? 'Draft',
      JSON.stringify(Array.isArray(log.checklist) ? log.checklist : []),
      log.feedback ?? '',
      log.signedConfirmed ? 1 : 0,
      log.updatedAt || new Date().toISOString(),
    ],
  )

  await db.query(
    `REPLACE INTO log_attachments
     (id, log_id, log_date, kind, source, name, mime, data_url, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      attachment.id,
      log.id,
      log.date,
      attachment.kind,
      attachment.source,
      attachment.name,
      attachment.mime,
      attachment.dataUrl ?? '',
      attachment.createdAt || new Date().toISOString(),
    ],
  )

  await db.query('UPDATE daily_logs SET updated_at = ? WHERE id = ?', [new Date().toISOString(), log.id])

  return { ok: true, id: attachment.id }
})
