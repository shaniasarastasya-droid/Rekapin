import { loadRekapinStateFromTidb, resetTidbDatabase } from '../utils/tidb'

export default defineEventHandler(async () => {
  await resetTidbDatabase()
  const data = await loadRekapinStateFromTidb()
  return {
    ok: true,
    source: 'tidb-cloud',
    data,
  }
})
