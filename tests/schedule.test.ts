import { describe, expect, it } from 'vitest'
import {
  addMonthsISO,
  addWorkingDaysISO,
  computeScheduleStatus,
  createSeedState,
  formatCountdownID,
  workingDaysBetween,
} from '../shared/types/internship'

describe('jadwal magang & countdown penyelesaian', () => {
  it('menghitung tanggal +3 bulan dengan aman termasuk akhir bulan', () => {
    expect(addMonthsISO('2026-01-05', 3)).toBe('2026-04-05')
    expect(addMonthsISO('2026-11-30', 3)).toBe('2027-02-28')
  })

  it('menghitung tanggal selesai tepat 60 hari kerja (Senin-Jumat)', () => {
    const start = '2026-01-05'
    const end = addWorkingDaysISO(start, 60)
    expect(workingDaysBetween(start, end).length).toBe(60)
  })

  it('mengklasifikasikan fase jadwal: belum-mulai, berlangsung, mendekati-selesai, dan selesai', () => {
    const base = createSeedState().profile

    const before = computeScheduleStatus(base, '2026-01-01')
    expect(before.phase).toBe('belum-mulai')
    expect(before.progressPercent).toBe(0)

    const mid = computeScheduleStatus(base, '2026-02-15')
    expect(mid.phase).toBe('berlangsung')
    expect(mid.remainingDays).toBeGreaterThan(14)
    expect(mid.progressPercent).toBeGreaterThan(30)
    expect(mid.progressPercent).toBeLessThan(70)

    const nearEnd = computeScheduleStatus(base, '2026-03-25')
    expect(nearEnd.phase).toBe('mendekati-selesai')
    expect(nearEnd.remainingDays).toBe(6)
    expect(nearEnd.finalReportDaysLeft).toBe(13)
    expect(nearEnd.evaluationDaysLeft).toBe(9)

    const after = computeScheduleStatus(base, '2026-04-10')
    expect(after.phase).toBe('selesai')
    expect(after.progressPercent).toBe(100)
    expect(after.remainingDays).toBeLessThan(0)
  })

  it('memformat label hitung mundur Bahasa Indonesia dengan rapi', () => {
    expect(formatCountdownID(0)).toBe('Hari ini')
    expect(formatCountdownID(1)).toBe('Besok (H-1)')
    expect(formatCountdownID(7)).toBe('H-7 (7 hari lagi)')
    expect(formatCountdownID(-3)).toBe('Lewat 3 hari')
  })
})
