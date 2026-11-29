import type { RowDataPacket } from 'mysql2/promise'
import { ensureTidbReady, mapEvaluationRow } from '../../utils/tidb'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const role = String(query.role || '')
  const status = String(query.status || '')

  const db = await ensureTidbReady()
  const onlyFinal = role === 'magang' || status === 'Final'

  const [allRows] = await db.query<RowDataPacket[]>(
    `SELECT * FROM performance_evaluations ORDER BY updated_at DESC`,
  )
  const mappedAll = allRows.map((r) => mapEvaluationRow(r, false))
  const evaluations = onlyFinal ? mappedAll.filter((e) => e.status === 'Final') : mappedAll

  // Latest record carrying an intern-submitted signed evaluation document (persists even while Draft)
  const internSubmission = mappedAll.find((e) => e.hasSubmittedDocument) ?? null

  return {
    ok: true,
    evaluations,
    internSubmission,
  }
})
