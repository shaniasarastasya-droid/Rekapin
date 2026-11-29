import { describe, expect, it } from 'vitest'
import {
  DOCUMENT_CATEGORIES,
  EVALUATION_CRITERIA,
  MAX_BUKTI_IMAGES,
  MIN_BUKTI_IMAGES,
  STATUS_OPTIONS,
  WORKING_DAY_EXPECTED_MIN,
  clampWorkingDay,
  computeEvaluationResult,
  createSeedState,
  fromISO,
  isWorkingDay,
  monthOf,
  normalizeEvaluationScores,
  toISO,
  weekOf,
  workingDaysBetween,
} from '../shared/types/internship'

describe('tanggal magang', () => {
  it('konversi ISO bolak-balik', () => {
    expect(toISO(fromISO('2026-02-11'))).toBe('2026-02-11')
  })

  it('memilah hari kerja dan akhir pekan', () => {
    expect(isWorkingDay('2026-01-05')).toBe(true)
    expect(isWorkingDay('2026-01-10')).toBe(false)
    expect(isWorkingDay('2026-01-11')).toBe(false)
  })

  it('menghasilkan 60-65 hari kerja dalam periode seed', () => {
    const seed = createSeedState()
    const days = workingDaysBetween(seed.profile.startDate, seed.profile.endDate)
    expect(days.length).toBeGreaterThanOrEqual(WORKING_DAY_EXPECTED_MIN)
    expect(days.length).toBeLessThanOrEqual(65)
    expect(days.every(isWorkingDay)).toBe(true)
    expect(days[0]).toBe(seed.profile.startDate)
    expect(days[days.length - 1]! <= seed.profile.endDate).toBe(true)
  })

  it('mengunci tanggal demo ke hari kerja dalam periode', () => {
    const seed = createSeedState()
    const { startDate, endDate } = seed.profile
    expect(clampWorkingDay('2026-11-24', startDate, endDate)).toBe('2026-03-31')
    expect(clampWorkingDay('2025-01-01', startDate, endDate)).toBe('2026-01-05')
    expect(isWorkingDay(clampWorkingDay('2026-01-10', startDate, endDate))).toBe(true)
  })

  it('memetakan bulan dan minggu', () => {
    const seed = createSeedState()
    expect(monthOf('2026-01-20', seed.profile.startDate)).toBe(1)
    expect(monthOf('2026-02-20', seed.profile.startDate)).toBe(2)
    expect(monthOf('2026-03-20', seed.profile.startDate)).toBe(3)
    expect(weekOf('2026-01-20', seed.profile.startDate)).toBeGreaterThanOrEqual(1)
    expect(weekOf('2026-03-20', seed.profile.startDate)).toBeLessThanOrEqual(12)
  })
})

describe('seed Rekapin', () => {
  it('deterministik antar pemanggilan', () => {
    expect(JSON.stringify(createSeedState())).toBe(JSON.stringify(createSeedState()))
  })

  it('memiliki log untuk setiap hari kerja dengan status valid', () => {
    const seed = createSeedState()
    const days = workingDaysBetween(seed.profile.startDate, seed.profile.endDate)
    expect(seed.logs).toHaveLength(days.length)
    expect(new Set(seed.logs.map((l) => l.date)).size).toBe(days.length)
    expect(seed.logs.every((l) => STATUS_OPTIONS.includes(l.status))).toBe(true)
  })

  it('memiliki panduan untuk ketiga bulan dan notifikasi bertarget', () => {
    const seed = createSeedState()
    expect(new Set(seed.guides.map((g) => g.month))).toEqual(new Set([1, 2, 3]))
    expect(seed.notifications.every((n) => !!n.target?.type)).toBe(true)
  })

  it('menyediakan dokumen template dan SOP awal dengan kategori valid', () => {
    const seed = createSeedState()
    expect(seed.documents.length).toBeGreaterThanOrEqual(2)
    expect(seed.documents.every((d) => DOCUMENT_CATEGORIES.includes(d.category))).toBe(true)
    expect(seed.documents.some((d) => d.category === 'Template')).toBe(true)
    expect(seed.documents.some((d) => d.category === 'SOP')).toBe(true)
  })

  it('menetapkan batas bukti kegiatan gambar minimal 1 dan maksimal 4', () => {
    expect(MIN_BUKTI_IMAGES).toBe(1)
    expect(MAX_BUKTI_IMAGES).toBe(4)
  })
})

describe('penilaian kinerja magang', () => {
  it('memiliki 5 aspek penilaian rubrik', () => {
    expect(EVALUATION_CRITERIA).toHaveLength(5)
  })

  it('menghitung rata-rata dan predikat nilai akhir dengan akurat', () => {
    expect(
      computeEvaluationResult({
        kedisiplinan: 90,
        kualitasKerja: 88,
        inisiatif: 86,
        kerjaSama: 92,
        etikaProfesional: 94,
      }),
    ).toEqual({ finalScore: 90, predicate: 'A / Sangat Baik' })

    expect(
      computeEvaluationResult({
        kedisiplinan: 80,
        kualitasKerja: 78,
        inisiatif: 76,
        kerjaSama: 80,
        etikaProfesional: 81,
      }),
    ).toEqual({ finalScore: 79, predicate: 'B / Baik' })

    expect(
      computeEvaluationResult({
        kedisiplinan: 70,
        kualitasKerja: 68,
        inisiatif: 66,
        kerjaSama: 70,
        etikaProfesional: 66,
      }),
    ).toEqual({ finalScore: 68, predicate: 'C / Cukup' })

    expect(
      computeEvaluationResult({
        kedisiplinan: 50,
        kualitasKerja: 55,
        inisiatif: 60,
        kerjaSama: 55,
        etikaProfesional: 60,
      }),
    ).toEqual({ finalScore: 56, predicate: 'D / Perlu Pembinaan' })
  })

  it('menjepit nilai rubrik ke rentang 0-100', () => {
    expect(
      normalizeEvaluationScores({
        kedisiplinan: 140,
        kualitasKerja: -12,
        inisiatif: 84.6,
        kerjaSama: Number.NaN,
        etikaProfesional: 75,
      }),
    ).toEqual({
      kedisiplinan: 100,
      kualitasKerja: 0,
      inisiatif: 85,
      kerjaSama: 0,
      etikaProfesional: 75,
    })
  })
})
