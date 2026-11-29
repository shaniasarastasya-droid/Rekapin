import type { RowDataPacket } from 'mysql2/promise'
import { ensureTidbReady, mapFinalReportRow } from '../../utils/tidb'

interface FinalReportBody {
  id?: string
  internName?: string
  internNim?: string
  title?: string
  summary?: string
  fileName?: string
  mimeType?: string
  fileData?: string
  confirmed?: boolean
}

const ALLOWED_RE = /\.(pdf|docx?|png|jpe?g|webp)$/i

export default defineEventHandler(async (event) => {
  const body = await readBody<FinalReportBody>(event)

  const title = String(body?.title ?? '').trim()
  const internName = String(body?.internName ?? '').trim() || 'Mahasiswa Magang'
  const internNim = String(body?.internNim ?? '').trim()
  const summary = String(body?.summary ?? '').trim()
  const fileName = String(body?.fileName ?? '').trim()
  const mimeType = String(body?.mimeType ?? '').trim() || 'application/octet-stream'
  const fileData = String(body?.fileData ?? '').trim()

  if (!title) {
    throw createError({ statusCode: 400, statusMessage: 'Judul Laporan Akhir Magang wajib diisi.' })
  }
  if (!body?.confirmed) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Centang kotak konfirmasi sebelum menyerahkan Laporan Akhir Magang.',
    })
  }
  if (!fileName || !fileData || !fileData.startsWith('data:')) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Unggah berkas Laporan Akhir Magang (PDF, DOCX, JPG, atau PNG) terlebih dahulu.',
    })
  }
  if (!ALLOWED_RE.test(fileName)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Format berkas Laporan Akhir harus PDF, DOCX, JPG, atau PNG.',
    })
  }
  if (fileData.length > 9_000_000) {
    throw createError({
      statusCode: 413,
      statusMessage: 'Ukuran berkas Laporan Akhir maksimal 6 MB.',
    })
  }

  const db = await ensureTidbReady()
  const now = new Date().toISOString()
  const id = String(body?.id ?? '').trim() || `report-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

  await db.query(
    `REPLACE INTO final_reports
     (id, intern_name, intern_nim, title, summary, file_name, mime_type, file_data, status, supervisor_feedback, submitted_at, reviewed_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu Review', '', ?, '', ?)`,
    [id, internName, internNim, title, summary, fileName, mimeType, fileData, now, now],
  )

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, intern_name, intern_nim, title, summary, file_name, mime_type,
            CASE WHEN LENGTH(file_data) > 0 THEN '1' ELSE '' END AS file_data,
            status, supervisor_feedback, submitted_at, reviewed_at, updated_at
     FROM final_reports WHERE id = ? LIMIT 1`,
    [id],
  )

  return {
    ok: true,
    report: rows[0] ? mapFinalReportRow(rows[0]) : null,
  }
})
