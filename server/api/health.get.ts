import type { RowDataPacket } from 'mysql2/promise'
import { ensureTidbReady, isTidbConfigured } from '../utils/tidb'

export default defineEventHandler(async () => {
  const checkedAt = new Date().toISOString()
  if (!isTidbConfigured()) {
    return {
      status: 'ok',
      app: 'Rekapin!',
      mode: 'local-fallback',
      database: { connected: false, reason: 'TIDB_* env belum dikonfigurasi' },
      checkedAt,
    }
  }

  try {
    const db = await ensureTidbReady()
    const [tables] = await db.query<RowDataPacket[]>('SHOW TABLES')
    const [logs] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM daily_logs')
    const [docs] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM reference_documents')
    const [evals] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM performance_evaluations')
    const [evalTpls] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM evaluation_templates')
    return {
      status: 'ok',
      app: 'Rekapin!',
      mode: 'tidb-cloud',
      database: {
        connected: true,
        tablesCount: tables.length,
        logsCount: Number(logs[0]?.cnt ?? 0),
        documentsCount: Number(docs[0]?.cnt ?? 0),
        evaluationsCount: Number(evals[0]?.cnt ?? 0),
        evaluationTemplatesCount: Number(evalTpls[0]?.cnt ?? 0),
      },
      checkedAt,
    }
  } catch (err) {
    return {
      status: 'degraded',
      app: 'Rekapin!',
      mode: 'local-fallback',
      database: {
        connected: false,
        error: err instanceof Error ? err.message : 'Gagal terhubung ke TiDB Cloud',
      },
      checkedAt,
    }
  }
})
