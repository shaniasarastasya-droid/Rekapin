import { ensureTidbReady } from '../../utils/tidb'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID penilaian wajib diisi.' })
  }

  const db = await ensureTidbReady()
  await db.query('DELETE FROM performance_evaluations WHERE id = ?', [id])
  return { ok: true, id }
})
