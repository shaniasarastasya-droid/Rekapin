import { ensureTidbReady } from '../../utils/tidb'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID panduan wajib diisi.' })
  }

  const db = await ensureTidbReady()
  await db.query('DELETE FROM daily_guides WHERE id = ?', [id])
  return { ok: true, id }
})
