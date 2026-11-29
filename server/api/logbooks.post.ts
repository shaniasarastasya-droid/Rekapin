import type { DailyLog } from '#shared/types/internship'
import { saveDailyLogToTidb } from './logs.post'

export default defineEventHandler(async (event) => {
  const body = await readBody<DailyLog>(event)
  return await saveDailyLogToTidb(body)
})
