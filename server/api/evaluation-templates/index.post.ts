import type { EvaluationTemplate } from '#shared/types/internship'
import { ensureTidbReady } from '../../utils/tidb'

interface CreateTemplatePayload {
  title: string
  notes?: string
  fileName: string
  mimeType?: string
  fileData: string
}

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'image/jpeg',
  'image/png',
  'image/webp',
])
const MAX_DATA_URL_CHARS = 5_800_000

function isValidTemplateFile(mime: string, name: string): boolean {
  const lower = name.toLowerCase()
  return (
    ALLOWED_MIMES.has(mime) ||
    lower.endsWith('.pdf') ||
    lower.endsWith('.docx') ||
    lower.endsWith('.doc') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp')
  )
}

export default defineEventHandler(async (event) => {
  const body = await readBody<CreateTemplatePayload>(event)
  const title = String(body?.title ?? '').trim()
  const fileName = String(body?.fileName ?? '').trim()
  const fileData = String(body?.fileData ?? '').trim()
  const mimeType = String(body?.mimeType ?? '').trim() || 'application/octet-stream'

  if (!title) {
    throw createError({ statusCode: 400, statusMessage: 'Judul template penilaian wajib diisi.' })
  }
  if (!fileName || !fileData) {
    throw createError({ statusCode: 400, statusMessage: 'Berkas template (PDF, DOCX, JPG, atau PNG) wajib diunggah.' })
  }
  if (!isValidTemplateFile(mimeType, fileName)) {
    throw createError({ statusCode: 400, statusMessage: 'Format template harus PDF, DOCX, JPG, atau PNG.' })
  }
  if (fileData.length > MAX_DATA_URL_CHARS) {
    throw createError({ statusCode: 400, statusMessage: 'Ukuran file template terlalu besar (maksimal 4 MB).' })
  }

  const now = new Date().toISOString()
  const id = `etpl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const notes = String(body?.notes ?? '').trim()

  const db = await ensureTidbReady()
  await db.query(
    `INSERT INTO evaluation_templates (id, title, notes, file_name, mime_type, file_data, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, title, notes, fileName, mimeType, fileData, now, now],
  )

  const template: EvaluationTemplate = {
    id,
    title,
    notes,
    fileName,
    mimeType,
    hasFile: true,
    createdAt: now,
    updatedAt: now,
  }

  return { ok: true, template }
})
