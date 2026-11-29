import { loadRekapinStateFromTidb } from '../utils/tidb'

export default defineEventHandler(async () => {
  const data = await loadRekapinStateFromTidb()
  return {
    ok: true,
    source: 'tidb-cloud',
    data,
  }
})
