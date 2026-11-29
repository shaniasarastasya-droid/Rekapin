import { describe, expect, it } from 'vitest'
import {
  approvedLeaveDates,
  createSeedState,
  isNotificationUnreadForRole,
  notificationsForRole,
  workingDaysBetween,
  type AppNotification,
  type LeaveRequest,
} from '../shared/types/internship'

function leave(patch: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    id: 'leave-1',
    startDate: '2026-02-16',
    endDate: '2026-02-17',
    type: 'izin',
    reason: 'Keperluan keluarga',
    status: 'Disetujui',
    attachment: null,
    reviewNote: '',
    reviewedAt: '',
    createdAt: '2026-02-12T00:00:00.000Z',
    updatedAt: '2026-02-12T00:00:00.000Z',
    ...patch,
  }
}

function notification(patch: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 'notif-1',
    type: 'logbook',
    title: 'Logbook',
    body: 'Catatan baru',
    date: '2026-02-11T00:00:00.000Z',
    read: false,
    readByRoles: [],
    target: { type: 'all' },
    ...patch,
  }
}

describe('izin dan hari kerja', () => {
  it('hanya menghitung hari kerja pada izin yang disetujui', () => {
    const dates = approvedLeaveDates([
      leave(),
      leave({ id: 'leave-2', startDate: '2026-02-21', endDate: '2026-02-22', status: 'Disetujui' }),
      leave({ id: 'leave-3', startDate: '2026-02-23', endDate: '2026-02-23', status: 'Diajukan' }),
      leave({ id: 'leave-4', startDate: '2026-02-24', endDate: '2026-02-24', status: 'Ditolak' }),
    ])
    expect(dates).toEqual(['2026-02-16', '2026-02-17'])
  })

  it('mengurangi target hari kerja sesuai izin disetujui', () => {
    const full = workingDaysBetween('2026-02-16', '2026-02-20')
    const adjusted = workingDaysBetween('2026-02-16', '2026-02-20', approvedLeaveDates([leave()]))
    expect(full).toHaveLength(5)
    expect(adjusted).toEqual(['2026-02-18', '2026-02-19', '2026-02-20'])
  })
})

describe('notifikasi per peran', () => {
  const profile = { namaLengkap: 'Nadia', divisiPosisi: 'Produk Digital' }

  it('membaca status per peran secara terpisah', () => {
    const unread = notification()
    expect(isNotificationUnreadForRole(unread, 'magang')).toBe(true)
    expect(isNotificationUnreadForRole(unread, 'pembimbing')).toBe(true)
    expect(isNotificationUnreadForRole({ ...unread, readByRoles: ['magang'] }, 'magang')).toBe(false)
    expect(isNotificationUnreadForRole({ ...unread, readByRoles: ['magang'] }, 'pembimbing')).toBe(true)
    expect(isNotificationUnreadForRole({ ...unread, read: true }, 'pembimbing')).toBe(false)
  })

  it('memfilter notifikasi sesuai target penerima', () => {
    const items = [
      notification({ id: 'a' }),
      notification({ id: 'b', target: { type: 'intern', value: 'Nadia' } }),
      notification({ id: 'c', target: { type: 'intern', value: 'Orang Lain' } }),
      notification({ id: 'd', target: { type: 'division', value: 'Produk Digital' } }),
    ]
    expect(notificationsForRole(items, 'magang', profile).map((n) => n.id)).toEqual(['a', 'b', 'd'])
    expect(notificationsForRole(items, 'pembimbing', profile).map((n) => n.id)).toEqual(['a', 'd'])
  })
})

describe('data awal review workflow', () => {
  it('menyediakan komentar, revisi, absensi, dan pengajuan izin', () => {
    const seed = createSeedState()
    expect(seed.logComments.length).toBeGreaterThan(0)
    expect(seed.logRevisions.length).toBeGreaterThan(0)
    expect(seed.attendance.length).toBeGreaterThan(0)
    expect(seed.leaveRequests.length).toBeGreaterThan(0)
    expect(seed.logRevisions.every((r) => !!r.before && !!r.fromStatus && !!r.toStatus)).toBe(true)
    expect(seed.notifications.every((n) => Array.isArray(n.readByRoles))).toBe(true)
  })
})
