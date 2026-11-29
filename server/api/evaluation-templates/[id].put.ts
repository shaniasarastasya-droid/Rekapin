import type { RowDataPacket } from 'mysql2/promise'
import { ensureTidbReady } from '../../utils/tidb'

interface UpdateTemplatePayload {
  title?: string
  notes?: string
  fileName?: string
  mimeType?: string
  fileData?: string
}

const MAX_DATA_URL_CHARS = 5_800_000

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID template wajib diisi.' })
  }

  const db = await ensureTidbReady()
  const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM evaluation_templates WHERE id = ? LIMIT 1', [id])
  const existing = rows[0]
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Template penilaian tidak ditemukan.' })
  }

  const body = await readBody<UpdateTemplatePayload>(event)
  const title = String(body?.title ?? existing.title).trim()
  if (!title) {
    throw createError({ statusCode: 400, statusMessage: 'Judul template wajib diisi.' })
  }
  const notes = String(body?.notes ?? existing.notes ?? '').trim()
  let fileName = String(existing.file_name ?? '')
  let mimeType = String(existing.mime_type ?? '')
  let fileData = String(existing.file_data ?? '')

  if (body?.fileData && body.fileData.trim()) {
    const nextData = body.fileData.trim()
    if (nextData.length > MAX_DATA_URL_CHARS) {
      throw createError({ statusCode: 400, statusMessage: 'Ukuran file template terlalu besar (maksimal 4 MB).' })
    }
    fileData = nextData
    fileName = String(body.fileName ?? '').trim() || fileName
    mimeType = String(body.mimeType ?? '').trim() || mimeType || 'application/octet-stream'
  }

  const updatedAt = new Date().toISOString()
  await db.query(
    `UPDATE evaluation_templates
     SET title = ?, notes = ?, file_name = ?, mime_type = ?, file_data = ?, updated_at = ?
     WHERE id = ?`,
    [title, notes, fileName, mimeType, fileData, updatedAt, id],
  )

  return {
    ok: true,
    template: {
      id,
      title,
      notes,
      fileName,
      mimeType,
      hasFile: Boolean(fileData),
      createdAt: String(existing.created_at),
      updatedAt,
    },
  }
})
