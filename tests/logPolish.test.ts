import { describe, expect, it } from 'vitest'
import type { DailyLog } from '../shared/types/internship'
import { polishDailyNotes, polishText, weeklySummary } from '../app/composables/useLogPolish'

function log(date: string, aktivitas: string, hasil: string, kendalaSolusi = ''): DailyLog {
  return {
    id: `log-${date}`,
    date,
    month: 2,
    week: 6,
    aktivitas,
    hasil,
    kendalaSolusi,
    jamKerja: '09.00 - 15.30',
    status: 'Disetujui',
    checklist: [],
    feedback: '',
    attachments: [],
    updatedAt: `${date}T10:00:00.000Z`,
  }
}

describe('rapikan catatan', () => {
  it('mengubah bullet menjadi kalimat Indonesia yang rapi', () => {
    expect(polishText('baca sop\n- cek tools\n2. catat alur')).toBe('Baca sop.\nCek tools.\nCatat alur.')
  })

  it('tidak mengarang isi saat merapikan tiga field', () => {
    const result = polishDailyNotes({ aktivitas: 'mengerjakan modul', hasil: 'modul selesai', kendalaSolusi: '' })
    expect(result).toEqual({ aktivitas: 'Mengerjakan modul.', hasil: 'Modul selesai.', kendalaSolusi: '' })
  })

  it('menghapus string kosong', () => {
    expect(polishText('  \n - \n')).toBe('')
  })
})

describe('ringkas mingguan', () => {
  it('merangkum tanpa menambah fakta baru', () => {
    const summary = weeklySummary([
      log('2026-02-02', 'mengerjakan modul', 'modul selesai', 'akses belum aktif; solved'),
      log('2026-02-03', 'koordinasi tim', 'kesepakatan tercatat'),
    ])
    expect(summary).toContain('Selama 2 hari kerja minggu ini')
    expect(summary).toContain('Modul selesai.')
    expect(summary).toContain('Kesepakatan tercatat.')
    expect(summary).not.toMatch(/speech|audio|suara|dibuat oleh AI/i)
  })

  it('memberi pesan aman bila belum ada catatan', () => {
    expect(weeklySummary([])).toContain('Belum ada catatan hasil')
  })
})
