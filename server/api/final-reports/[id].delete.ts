import { ensureTidbReady } from '../../utils/tidb'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'ID laporan akhir wajib diisi.' })
  }

  const db = await ensureTidbReady()
  await db.query('DELETE FROM final_reports WHERE id = ?', [id])
  return { ok: true, id }
})
