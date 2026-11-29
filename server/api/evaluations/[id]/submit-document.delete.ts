import { ensureTidbReady } from '../../../utils/tidb'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID penilaian wajib diisi.' })
  }

  const db = await ensureTidbReady()
  await db.query(
    `UPDATE performance_evaluations
     SET submitted_file_name = '',
         submitted_mime_type = '',
         submitted_file_data = NULL,
         submitted_confirmed = 0,
         submitted_at = '',
         updated_at = ?
     WHERE id = ?`,
    [new Date().toISOString(), id],
  )

  return { ok: true, id }
})
