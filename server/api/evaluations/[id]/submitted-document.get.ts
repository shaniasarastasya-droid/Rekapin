import type { RowDataPacket } from 'mysql2/promise'
import { ensureTidbReady } from '../../../utils/tidb'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID penilaian wajib diisi.' })
  }

  const query = getQuery(event)
  const forceDownload = query.download === '1' || query.download === 'true'

  const db = await ensureTidbReady()
  const [rows] = await db.query<RowDataPacket[]>(
    'SELECT submitted_file_name, submitted_mime_type, submitted_file_data FROM performance_evaluations WHERE id = ? LIMIT 1',
    [id],
  )
  const row = rows[0]
  const dataUrl = String(row?.submitted_file_data ?? '')
  if (!row || !dataUrl) {
    throw createError({ statusCode: 404, statusMessage: 'Dokumen penilaian dari pemagang tidak ditemukan.' })
  }

  const commaIdx = dataUrl.indexOf(',')
  if (commaIdx < 0 || !dataUrl.startsWith('data:')) {
    throw createError({ statusCode: 422, statusMessage: 'Format dokumen tersimpan tidak valid.' })
  }

  const header = dataUrl.slice(5, commaIdx)
  const payload = dataUrl.slice(commaIdx + 1)
  const headerMime = header.split(';')[0]
  const mime = String(row.submitted_mime_type || headerMime || 'application/octet-stream')
  const safeName = String(row.submitted_file_name || `hasil-penilaian-${id}`).replace(/["\r\n\\]/g, '_')

  const binaryBuffer = header.includes(';base64')
    ? Buffer.from(payload, 'base64')
    : Buffer.from(decodeURIComponent(payload), 'utf8')

  setHeader(event, 'Content-Type', mime)
  setHeader(event, 'Content-Disposition', `${forceDownload ? 'attachment' : 'inline'}; filename="${safeName}"`)
  setHeader(event, 'Cache-Control', 'no-store')
  return binaryBuffer
})
