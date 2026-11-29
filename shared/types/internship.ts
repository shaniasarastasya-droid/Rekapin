export type Role = 'magang' | 'pembimbing'
export type InternshipMonth = 1 | 2 | 3
export type LogStatus = 'Draft' | 'Menunggu Review' | 'Perlu Revisi' | 'Disetujui'
export type NotificationType = 'revisi' | 'briefing' | 'logbook' | 'persetujuan' | 'izin'
export type LeaveType = 'izin' | 'sakit' | 'cuti'
export type LeaveStatus = 'Diajukan' | 'Disetujui' | 'Ditolak'
export type AttachmentKind = 'bukti' | 'pendukung'
export type AttachmentSource = 'camera' | 'upload'
export type DocumentCategory = 'Template' | 'SOP' | 'Panduan' | 'Lainnya'
export type DocumentMonthScope = 'Semua' | InternshipMonth
export type EvaluationStatus = 'Draft' | 'Final'
export type FinalReportStatus = 'Menunggu Review' | 'Perlu Revisi' | 'Disetujui'
export type SchedulePhase = 'belum-mulai' | 'berlangsung' | 'mendekati-selesai' | 'selesai'

export interface FinalReportSubmission {
  id: string
  internName: string
  internNim: string
  title: string
  summary: string
  fileName: string
  mimeType: string
  hasFile: boolean
  status: FinalReportStatus
  supervisorFeedback: string
  submittedAt: string
  reviewedAt: string
  updatedAt: string
}

export interface ScheduleStatusSummary {
  phase: SchedulePhase
  phaseLabel: string
  totalCalendarDays: number
  elapsedCalendarDays: number
  remainingDays: number
  progressPercent: number
  totalWorkingDays: number
  finalReportDeadline: string
  evaluationDeadline: string
  finalReportDaysLeft: number
  evaluationDaysLeft: number
}

export interface EvaluationScores {
  kedisiplinan: number
  kualitasKerja: number
  inisiatif: number
  kerjaSama: number
  etikaProfesional: number
}

export interface EvaluationTemplate {
  id: string
  title: string
  notes: string
  fileName: string
  mimeType: string
  hasFile: boolean
  createdAt: string
  updatedAt: string
}

export interface PerformanceEvaluation {
  id: string
  internName: string
  internNim: string
  companyName: string
  periodLabel: string
  scores: EvaluationScores
  finalScore: number
  predicate: string
  notes: string
  status: EvaluationStatus
  documentName: string
  documentMime: string
  documentDataUrl: string
  hasDocument?: boolean
  submittedFileName: string
  submittedMimeType: string
  hasSubmittedDocument?: boolean
  submittedConfirmed?: boolean
  submittedAt: string
  createdAt: string
  updatedAt: string
}

export interface InternProfile {
  namaLengkap: string
  nimInstansi: string
  divisiPosisi: string
  namaPembimbing: string
  whatsapp: string
  startDate: string
  endDate: string
  finalReportDeadline?: string
  evaluationDeadline?: string
  scheduleNotes?: string
}

export interface ChecklistItem {
  id: string
  label: string
  done: boolean
}

export interface Attachment {
  id: string
  kind: AttachmentKind
  source: AttachmentSource
  name: string
  mime: string
  dataUrl: string
  createdAt: string
}

export interface GuideFile {
  name: string
  mime: string
  dataUrl: string
}

export interface NotificationTarget {
  type: 'all' | 'intern' | 'division'
  value?: string
}

export interface DailyGuide {
  id: string
  month: InternshipMonth
  scope: 'global' | 'division' | 'date' | 'week'
  scopeValue: string
  title: string
  instructions: string
  checklist: ChecklistItem[]
  attachmentName: string
  guideFile?: GuideFile | null
  updatedAt: string
}

export interface DailyLog {
  id: string
  date: string
  month: InternshipMonth
  week: number
  aktivitas: string
  hasil: string
  kendalaSolusi: string
  jamKerja: string
  status: LogStatus
  checklist: ChecklistItem[]
  feedback: string
  attachments: Attachment[]
  signedConfirmed?: boolean
  updatedAt: string
}

export interface AppNotification {
  id: string
  type: NotificationType
  title: string
  body: string
  date: string
  read: boolean
  readByRoles?: Role[]
  target: NotificationTarget
}

export interface LogComment {
  id: string
  logId: string
  role: Role
  author: string
  body: string
  createdAt: string
}

export interface LogRevisionSnapshot {
  aktivitas: string
  hasil: string
  kendalaSolusi: string
  jamKerja: string
  feedback: string
}

export interface LogRevision {
  id: string
  logId: string
  date: string
  fromStatus: LogStatus
  toStatus: LogStatus
  before: LogRevisionSnapshot
  note: string
  actorRole: Role
  actorName: string
  createdAt: string
}

export interface Attendance {
  date: string
  checkIn: string
  checkOut: string
  note: string
  lat: number | null
  lng: number | null
  updatedAt: string
}

export interface LeaveRequest {
  id: string
  startDate: string
  endDate: string
  type: LeaveType
  reason: string
  status: LeaveStatus
  attachment: GuideFile | null
  reviewNote: string
  reviewedAt: string
  createdAt: string
  updatedAt: string
}

export interface Announcement {
  id: string
  title: string
  body: string
  date: string
}

export interface ReferenceDocument {
  id: string
  title: string
  category: DocumentCategory
  month: DocumentMonthScope
  description: string
  content: string
  fileName: string
  file?: GuideFile | null
  updatedAt: string
}

export interface Session {
  role: Role
  name: string
}

export interface RekapinState {
  profile: InternProfile
  session: Session | null
  logs: DailyLog[]
  guides: DailyGuide[]
  documents: ReferenceDocument[]
  notifications: AppNotification[]
  logComments: LogComment[]
  logRevisions: LogRevision[]
  attendance: Attendance[]
  leaveRequests: LeaveRequest[]
  announcements: Announcement[]
  bootstrapDate: string
  liveDate: string | null
}

export interface MonthInfo {
  label: string
  title: string
  subtitle: string
  emoji: string
  color: string
  chip: string
  goals: string[]
  milestones: string[]
}

export const MONTH_INFO: Record<InternshipMonth, MonthInfo> = {
  1: {
    label: 'Bulan 1',
    title: 'Onboarding & Fondasi',
    subtitle: 'Kenalan dulu, pahami alurnya, lalu mulai melangkah.',
    emoji: '🌱',
    color: '#F6F1EB',
    chip: 'chip',
    goals: [
      'Pengenalan tim & SOP divisi',
      'Setup tools dan lingkungan kerja',
      'Pendampingan tugas awal',
      'Memahami alur kerja divisi',
    ],
    milestones: ['Minggu 1 · Kenalan & akses tools', 'Minggu 2 · SOP & alur kerja', 'Minggu 3 · Tugas awal', 'Minggu 4 · Checkpoint Bulan 1'],
  },
  2: {
    label: 'Bulan 2',
    title: 'Eksekusi Mandiri & Kolaborasi',
    subtitle: 'Mulai pegang tugas sendiri, sambil tetap kompak bareng tim.',
    emoji: '🚀',
    color: '#EDE3D8',
    chip: 'chip-accent',
    goals: [
      'Tugas rutin & proyek fitur/modul',
      'Koordinasi lintas tugas',
      'Dokumentasi progres harian',
      'Evaluasi tengah periode',
    ],
    milestones: ['Minggu 5 · Ambil tugas rutin', 'Minggu 6 · Proyek fitur/modul', 'Minggu 7 · Koordinasi lintas tim', 'Minggu 8 · Evaluasi tengah periode'],
  },
  3: {
    label: 'Bulan 3',
    title: 'Penyelesaian, Optimasi & Serah Terima',
    subtitle: 'Rapikan hasil, serahkan dengan rapi, dan rayakan perjalanannya.',
    emoji: '🏁',
    color: '#E4D6C6',
    chip: 'chip-outline',
    goals: [
      'Penyelesaian target utama',
      'Quality check & dokumentasi akhir',
      'Rekap 3 bulan',
      'Presentasi & penutupan magang',
    ],
    milestones: ['Minggu 9 · Finalisasi target', 'Minggu 10 · Quality check', 'Minggu 11 · Rekap 3 bulan', 'Minggu 12 · Presentasi & penutupan'],
  },
}

export const STATUS_OPTIONS: LogStatus[] = ['Draft', 'Menunggu Review', 'Perlu Revisi', 'Disetujui']
export const DOCUMENT_CATEGORIES: DocumentCategory[] = ['Template', 'SOP', 'Panduan', 'Lainnya']
export const MIN_BUKTI_IMAGES = 1
export const MAX_BUKTI_IMAGES = 4
export const WORKING_DAY_EXPECTED_MIN = 60

export const EVALUATION_CRITERIA: {
  key: keyof EvaluationScores
  label: string
  hint: string
}[] = [
  { key: 'kedisiplinan', label: 'Kedisiplinan & Kehadiran', hint: 'Ketepatan waktu, kehadiran, dan kepatuhan SOP.' },
  { key: 'kualitasKerja', label: 'Kualitas & Ketepatan Hasil Kerja', hint: 'Kerapian, akurasi, dan ketepatan target output.' },
  { key: 'inisiatif', label: 'Inisiatif & Pemecahan Masalah', hint: 'Keaktifan mencari solusi dan kemandirian kerja.' },
  { key: 'kerjaSama', label: 'Kerja Sama Tim & Komunikasi', hint: 'Kolaborasi lintas tugas dan kejelasan komunikasi.' },
  { key: 'etikaProfesional', label: 'Etika & Sikap Profesional', hint: 'Tanggung jawab, sopan santun, dan integritas.' },
]

export function clampScore(value: number): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0
  return Math.min(100, Math.max(0, Math.round(n)))
}

export function normalizeEvaluationScores(input: Partial<EvaluationScores>): EvaluationScores {
  return {
    kedisiplinan: clampScore(input.kedisiplinan ?? 0),
    kualitasKerja: clampScore(input.kualitasKerja ?? 0),
    inisiatif: clampScore(input.inisiatif ?? 0),
    kerjaSama: clampScore(input.kerjaSama ?? 0),
    etikaProfesional: clampScore(input.etikaProfesional ?? 0),
  }
}

export function computeEvaluationResult(scores: EvaluationScores): { finalScore: number; predicate: string } {
  const s = normalizeEvaluationScores(scores)
  const avg = (s.kedisiplinan + s.kualitasKerja + s.inisiatif + s.kerjaSama + s.etikaProfesional) / 5
  const finalScore = Math.round(avg * 10) / 10
  const predicate =
    finalScore >= 85
      ? 'A / Sangat Baik'
      : finalScore >= 75
        ? 'B / Baik'
        : finalScore >= 65
          ? 'C / Cukup'
          : 'D / Perlu Pembinaan'
  return { finalScore, predicate }
}

export function toISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function fromISO(iso: string): Date {
  const parts = iso.split('-').map(Number)
  return new Date(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1)
}

export function addDays(iso: string, days: number): string {
  const d = fromISO(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

export function addMonthsISO(iso: string, months: number): string {
  const d = fromISO(iso)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, lastDay))
  return toISO(d)
}

export function addWorkingDaysISO(startISO: string, targetWorkingDays: number): string {
  const target = Math.max(1, Math.round(targetWorkingDays))
  let cursor = startISO
  let count = 0
  let guard = 0
  while (guard < 500) {
    if (isWorkingDay(cursor)) {
      count++
      if (count >= target) return cursor
    }
    cursor = addDays(cursor, 1)
    guard++
  }
  return cursor
}

export function computeScheduleStatus(profile: InternProfile, referenceDateISO: string): ScheduleStatusSummary {
  const start = profile.startDate
  const end = profile.endDate >= start ? profile.endDate : start
  const finalReportDeadline = profile.finalReportDeadline || addDays(end, 7)
  const evaluationDeadline = profile.evaluationDeadline || addDays(end, 3)

  const totalCalendarDays = Math.max(1, diffDays(start, end) + 1)
  const rawElapsed = diffDays(start, referenceDateISO) + 1
  const elapsedCalendarDays = Math.min(totalCalendarDays, Math.max(0, rawElapsed))
  const remainingDays = diffDays(referenceDateISO, end)
  const progressPercent =
    referenceDateISO < start
      ? 0
      : referenceDateISO > end
        ? 100
        : Math.min(100, Math.max(0, Math.round((elapsedCalendarDays / totalCalendarDays) * 100)))

  let phase: SchedulePhase
  let phaseLabel: string
  if (referenceDateISO < start) {
    phase = 'belum-mulai'
    phaseLabel = `Mulai dalam ${Math.abs(diffDays(referenceDateISO, start))} hari`
  } else if (remainingDays < 0) {
    phase = 'selesai'
    phaseLabel = 'Periode Magang Selesai'
  } else if (remainingDays <= 14) {
    phase = 'mendekati-selesai'
    phaseLabel = remainingDays === 0 ? 'Hari Terakhir Magang' : `Menuju Selesai · H-${remainingDays}`
  } else {
    phase = 'berlangsung'
    phaseLabel = `Sedang Berlangsung · ${remainingDays} hari lagi`
  }

  return {
    phase,
    phaseLabel,
    totalCalendarDays,
    elapsedCalendarDays,
    remainingDays,
    progressPercent,
    totalWorkingDays: workingDaysBetween(start, end).length,
    finalReportDeadline,
    evaluationDeadline,
    finalReportDaysLeft: diffDays(referenceDateISO, finalReportDeadline),
    evaluationDaysLeft: diffDays(referenceDateISO, evaluationDeadline),
  }
}

export function formatCountdownID(daysLeft: number): string {
  if (daysLeft === 0) return 'Hari ini'
  if (daysLeft === 1) return 'Besok (H-1)'
  if (daysLeft > 1) return `H-${daysLeft} (${daysLeft} hari lagi)`
  return `Lewat ${Math.abs(daysLeft)} hari`
}

export function diffDays(from: string, to: string): number {
  return Math.round((fromISO(to).getTime() - fromISO(from).getTime()) / 86400000)
}

export function isWorkingDay(iso: string): boolean {
  const day = fromISO(iso).getDay()
  return day >= 1 && day <= 5
}

export function clampWorkingDay(dateISO: string, startISO: string, endISO: string): string {
  let iso = dateISO < startISO ? startISO : dateISO > endISO ? endISO : dateISO
  let guard = 0
  while (!isWorkingDay(iso) && guard < 10) {
    iso = addDays(iso, 1)
    guard++
  }
  if (iso > endISO) {
    iso = endISO
    while (!isWorkingDay(iso) && guard < 20) {
      iso = addDays(iso, -1)
      guard++
    }
  }
  return iso
}

export function approvedLeaveDates(leaves: LeaveRequest[]): string[] {
  const dates = new Set<string>()
  for (const leave of leaves) {
    if (leave.status !== 'Disetujui' || !leave.startDate || !leave.endDate) continue
    let cursor = leave.startDate < leave.endDate ? leave.startDate : leave.endDate
    const last = leave.startDate < leave.endDate ? leave.endDate : leave.startDate
    let guard = 0
    while (cursor <= last && guard < 400) {
      if (isWorkingDay(cursor)) dates.add(cursor)
      cursor = addDays(cursor, 1)
      guard++
    }
  }
  return [...dates].sort()
}

export function workingDaysBetween(start: string, end: string, excludedDates: string[] = []): string[] {
  const excluded = new Set(excludedDates)
  const days: string[] = []
  let cursor = start
  let guard = 0
  while (cursor <= end && guard < 400) {
    if (isWorkingDay(cursor) && !excluded.has(cursor)) days.push(cursor)
    cursor = addDays(cursor, 1)
    guard++
  }
  return days
}

export function monthOf(dateISO: string, startISO: string): InternshipMonth {
  const d = fromISO(dateISO)
  const s = fromISO(startISO)
  const raw = (d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth() + 1
  return Math.min(3, Math.max(1, raw)) as InternshipMonth
}

export function weekOf(dateISO: string, startISO: string): number {
  return Math.min(12, Math.max(1, Math.floor(diffDays(startISO, dateISO) / 7) + 1))
}

export const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  revisi: '↩️ Revisi',
  briefing: '🗓️ Briefing',
  logbook: '📋 Logbook',
  persetujuan: '✅ Persetujuan',
  izin: '📝 Izin',
}

export function isNotificationUnreadForRole(notification: AppNotification, role: Role): boolean {
  if (notification.read) return false
  const readByRoles = notification.readByRoles ?? []
  return !readByRoles.includes(role)
}

export function notificationsForRole(
  notifications: AppNotification[],
  role: Role,
  profile: Pick<InternProfile, 'namaLengkap' | 'divisiPosisi'>,
): AppNotification[] {
  return notifications.filter((notification) => {
    const target = notification.target ?? { type: 'all' as const }
    if (target.type === 'all') return true
    if (role === 'magang') {
      if (target.type === 'intern') return target.value === profile.namaLengkap
      if (target.type === 'division') return target.value === profile.divisiPosisi
      return false
    }
    return target.type !== 'intern'
  })
}

export function formatDateID(iso: string, long = false): string {
  if (!iso) return '—'
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const monthsLong = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
  const d = fromISO(iso)
  return `${d.getDate()} ${(long ? monthsLong : months)[d.getMonth()]} ${d.getFullYear()}`
}

const DEMO_START = '2026-01-05'
const DEMO_END = '2026-03-31'
const DEMO_BOOTSTRAP = '2026-02-11'

const sampleAktivitas: Record<InternshipMonth, string[]> = {
  1: [
    'Mengikuti sesi orientasi dan pengenalan tim divisi.',
    'Menyiapkan akun kerja dan menguji lingkungan pengembangan.',
    'Membaca SOP divisi serta mendokumentasikan hal yang perlu ditanyakan.',
    'Mendampingi rekan tim dalam pengecekan data harian.',
  ],
  2: [
    'Mengerjakan tugas rutin harian sesuai panduan divisi.',
    'Membangun modul kecil dan melakukan pengecekan mandiri.',
    'Berkoordinasi dengan tim terkait untuk menyelaraskan kebutuhan fitur.',
    'Memperbarui dokumentasi progres dan catatan keputusan.',
  ],
  3: [
    'Menyelesaikan target utama yang tercantum di panduan mingguan.',
    'Melakukan quality check menyeluruh pada hasil kerja.',
    'Menyusun rekap tiga bulan dan merapikan arsip dokumen.',
    'Menyiapkan materi presentasi akhir dan serah terima tugas.',
  ],
}

const sampleHasil: Record<InternshipMonth, string[]> = {
  1: ['Paham struktur tim dan alur kerja dasar divisi.', 'Lingkungan kerja siap dipakai.', 'Catatan SOP tersusun rapi.', 'Data harian tervalidasi.'],
  2: ['Modul selesai dan lolos pengecekan mandiri.', 'Tugas rutin terselesaikan tepat waktu.', 'Kesepahaman antar tim tercatat.', 'Dokumentasi progres diperbarui.'],
  3: ['Target utama selesai.', 'Hasil kerja lolos quality check.', 'Rekap tiga bulan tersusun.', 'Materi presentasi siap dipresentasikan.'],
}

const sampleKendala = [
  'Akses awal belum aktif; solved dengan menghubungi admin IT dan menunggu verifikasi.',
  'Ada langkah SOP yang kurang jelas; didiskusikan dengan pembimbing pada sesi singkat.',
  'Tidak ada kendala berarti, pekerjaan berjalan sesuai panduan.',
]

function placeholderImage(label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="#EDE3D8"/><circle cx="405" cy="55" r="32" fill="#E4D6C6"/><rect x="36" y="176" width="408" height="88" rx="12" fill="#FCFBF9" stroke="#231E1B" stroke-width="4"/><text x="240" y="229" font-family="sans-serif" font-size="19" font-weight="bold" text-anchor="middle" fill="#231E1B">${label}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

function seededChecklist(prefix: string, labels: string[]): ChecklistItem[] {
  return labels.map((label, i) => ({ id: `${prefix}-c${i + 1}`, label, done: false }))
}

export function createSeedState(): RekapinState {
  const profile: InternProfile = {
    namaLengkap: 'Nadia Putri Ramadhani',
    nimInstansi: '2110411032 · Universitas Kreatif Nusantara',
    divisiPosisi: 'Divisi Produk Digital · Web Developer Intern',
    namaPembimbing: 'Ibu Sari Wulandari',
    whatsapp: '0812-3456-7890',
    startDate: DEMO_START,
    endDate: DEMO_END,
    finalReportDeadline: '2026-04-07',
    evaluationDeadline: '2026-04-03',
    scheduleNotes: 'Presentasi akhir & penyerahan berkas laporan akhir serta lembar penilaian kinerja bertanda tangan.',
  }

  const workingDays = workingDaysBetween(DEMO_START, DEMO_END)
  const logs: DailyLog[] = workingDays.map((date, i) => {
    const month = monthOf(date, DEMO_START)
    const filled = i % 4 !== 3
    const status: LogStatus = !filled
      ? 'Draft'
      : i < 5
        ? 'Disetujui'
        : i % 9 === 0
          ? 'Perlu Revisi'
          : i % 3 === 0
            ? 'Menunggu Review'
            : 'Disetujui'
    const hasProof = filled && i % 7 === 2
    return {
      id: `log-${date}`,
      date,
      month,
      week: weekOf(date, DEMO_START),
      aktivitas: filled ? sampleAktivitas[month][i % 4]! : '',
      hasil: filled ? sampleHasil[month][i % 4]! : '',
      kendalaSolusi: filled ? sampleKendala[i % 3]! : '',
      jamKerja: filled ? (i % 5 === 0 ? '09.00 - 16.00' : '09.00 - 15.30') : '',
      status,
      checklist: seededChecklist(`seed-${date}`, [
        'Baca panduan harian divisi',
        'Kerjakan tugas sesuai prioritas',
        'Unggah bukti kegiatan',
      ]).map((c) => ({ ...c, done: filled ? i % 3 !== 2 : false })),
      feedback: status === 'Perlu Revisi' ? 'Tolong lengkapi jam kerja dan tambahkan foto bukti kegiatan ya.' : '',
      attachments: hasProof
        ? [
            {
              id: `att-seed-${date}`,
              kind: 'bukti' as const,
              source: 'camera' as const,
              name: `bukti-${date}.jpg`,
              mime: 'image/svg+xml',
              dataUrl: placeholderImage('Bukti Kegiatan Harian'),
              createdAt: `${date}T08:30:00.000Z`,
            },
          ]
        : [],
      updatedAt: `${date}T10:00:00.000Z`,
    }
  })

  const guides: DailyGuide[] = [
    {
      id: 'guide-month-1',
      month: 1,
      scope: 'global',
      scopeValue: 'Semua divisi',
      title: 'Panduan Bulan 1 — Onboarding & Fondasi',
      instructions: 'Kenali tim, siapkan tools kerja, dan pahami SOP divisi. Tanyakan hal yang belum jelas kepada pembimbing sebelum memulai tugas.',
      checklist: seededChecklist('guide-m1', [
        'Ikuti sesi pengenalan tim',
        'Aktifkan akun dan tools kerja',
        'Baca SOP divisi',
        'Catat alur kerja harian',
      ]),
      attachmentName: 'SOP-Onboarding-Bulan-1.pdf',
      updatedAt: '2026-01-02T07:00:00.000Z',
    },
    {
      id: 'guide-month-2',
      month: 2,
      scope: 'global',
      scopeValue: 'Semua divisi',
      title: 'Panduan Bulan 2 — Eksekusi Mandiri',
      instructions: 'Ambil tugas rutin, kerjakan modul yang ditargetkan, dan dokumentasikan progres harian. Jangan ragu berkoordinasi lintas tugas.',
      checklist: seededChecklist('guide-m2', [
        'Ambil tugas rutin harian',
        'Kerjakan modul/target mingguan',
        'Update dokumentasi progres',
        'Ikuti evaluasi tengah periode',
      ]),
      attachmentName: 'Brief-Modul-Bulan-2.pdf',
      updatedAt: '2026-02-01T07:00:00.000Z',
    },
    {
      id: 'guide-month-3',
      month: 3,
      scope: 'global',
      scopeValue: 'Semua divisi',
      title: 'Panduan Bulan 3 — Finalisasi & Serah Terima',
      instructions: 'Selesaikan target utama, lakukan quality check, susun rekap tiga bulan, dan siapkan bahan presentasi penutupan.',
      checklist: seededChecklist('guide-m3', [
        'Finalisasi target utama',
        'Quality check hasil kerja',
        'Susun rekap 3 bulan',
        'Latih presentasi penutupan',
      ]),
      attachmentName: 'Template-Rekap-Akhir.pdf',
      updatedAt: '2026-03-01T07:00:00.000Z',
    },
    {
      id: 'guide-week-7',
      month: 2,
      scope: 'week',
      scopeValue: '7',
      title: 'Fokus Minggu 7 — Koordinasi Lintas Tim',
      instructions: 'Pastikan setiap ketergantungan tugas tercatat. Lampirkan panduan tertulis jika ada kesepakatan baru dengan tim lain.',
      checklist: seededChecklist('guide-w7', ['Petakan ketergantungan tugas', 'Konfirmasi ke tim terkait', 'Lampirkan panduan tertulis']),
      attachmentName: 'Panduan-Koordinasi-Minggu-7.png',
      updatedAt: '2026-02-12T07:00:00.000Z',
    },
  ]

  const documents: ReferenceDocument[] = [
    {
      id: 'doc-template-harian',
      title: 'Template Laporan Harian Magang',
      category: 'Template',
      month: 'Semua',
      description: 'Format ringkas penulisan aktivitas, output, serta kendala & solusi agar mudah ditinjau pembimbing.',
      content: [
        'Aktivitas:',
        '- Menyelesaikan tugas utama sesuai panduan harian divisi.',
        '- Melakukan pengecekan hasil dan koordinasi singkat bersama tim.',
        '',
        'Hasil / Output:',
        '- Dokumen / modul terbarui dan siap ditinjau pembimbing.',
        '',
        'Kendala & Solusi:',
        '- Kendala: ...',
        '- Solusi: ...',
      ].join('\n'),
      fileName: 'Template-Laporan-Harian-Rekapin.txt',
      file: null,
      updatedAt: '2026-01-05T07:00:00.000Z',
    },
    {
      id: 'doc-sop-bukti',
      title: 'SOP Pengambilan Bukti & Etika Logbook',
      category: 'SOP',
      month: 'Semua',
      description: 'Aturan standar foto bukti kegiatan, batas waktu pengisian logbook, dan ketentuan privasi data perusahaan.',
      content: [
        '1. Isi logbook harian sebelum jam pulang kerja berakhir.',
        '2. Pastikan foto bukti kegiatan terlihat jelas dan tidak menampilkan informasi rahasia atau kata sandi.',
        '3. Gunakan nama berkas yang rapi jika mengunggah PDF/gambar pendukung.',
        '4. Bila status "Perlu Revisi", perbarui catatan maksimal 1x24 jam setelah feedback pembimbing.',
      ].join('\n'),
      fileName: 'SOP-Bukti-Kegiatan-Magang.txt',
      file: null,
      updatedAt: '2026-01-06T07:30:00.000Z',
    },
    {
      id: 'doc-template-rekap-akhir',
      title: 'Template Rekap & Serah Terima Bulan 3',
      category: 'Template',
      month: 3,
      description: 'Struktur ringkasan pencapaian 3 bulan, daftar arsip serah terima, dan bahan presentasi penutupan.',
      content: [
        'Ringkasan Magang 3 Bulan:',
        '1. Target Bulan 1 (Onboarding & Fondasi): ...',
        '2. Target Bulan 2 (Eksekusi & Kolaborasi): ...',
        '3. Target Bulan 3 (Finalisasi & Serah Terima): ...',
        '',
        'Daftar Dokumen / Aset Serah Terima:',
        '- Tautan repositori / dokumen akhir',
        '- Catatan tindak lanjut untuk tim divisi',
      ].join('\n'),
      fileName: 'Template-Serah-Terima-Bulan-3.txt',
      file: null,
      updatedAt: '2026-02-01T08:00:00.000Z',
    },
  ]

  const logComments: LogComment[] = [
    {
      id: 'comment-seed-1',
      logId: `log-${DEMO_BOOTSTRAP}`,
      role: 'pembimbing',
      author: 'Ibu Sari Wulandari',
      body: 'Sudah sesuai alur kerja divisi. Lanjutkan dengan gaya penulisan yang sama.',
      createdAt: '2026-02-11T04:00:00.000Z',
    },
  ]

  const logRevisions: LogRevision[] = [
    {
      id: 'revision-seed-1',
      logId: `log-2026-02-10`,
      date: '2026-02-10',
      fromStatus: 'Menunggu Review',
      toStatus: 'Perlu Revisi',
      before: {
        aktivitas: 'Mengerjakan tugas rutin harian sesuai panduan divisi.',
        hasil: 'Modul selesai dan lolos pengecekan mandiri.',
        kendalaSolusi: '',
        jamKerja: '',
        feedback: '',
      },
      note: 'Tolong lengkapi jam kerja dan kendala & solusinya hari ini.',
      actorRole: 'pembimbing',
      actorName: 'Ibu Sari Wulandari',
      createdAt: '2026-02-11T03:15:00.000Z',
    },
  ]

  const attendance: Attendance[] = workingDays
    .filter((date) => date <= DEMO_BOOTSTRAP)
    .map((date, i) => ({
      date,
      checkIn: i % 11 === 0 ? '09.12' : '08.5' + String(i % 10),
      checkOut: i % 7 === 0 ? '16.45' : '16.0' + String(i % 10),
      note: '',
      lat: null,
      lng: null,
      updatedAt: `${date}T09:00:00.000Z`,
    }))

  const leaveRequests: LeaveRequest[] = [
    {
      id: 'leave-seed-1',
      startDate: '2026-02-16',
      endDate: '2026-02-17',
      type: 'izin',
      reason: 'Keperluan keluarga dan sudah dikomunikasikan kepada tim.',
      status: 'Disetujui',
      attachment: null,
      reviewNote: 'Baik, izin disetujui. Logbook hari tersebut tidak perlu diisi.',
      reviewedAt: '2026-02-13T05:00:00.000Z',
      createdAt: '2026-02-12T04:00:00.000Z',
      updatedAt: '2026-02-13T05:00:00.000Z',
    },
    {
      id: 'leave-seed-2',
      startDate: '2026-02-24',
      endDate: '2026-02-24',
      type: 'sakit',
      reason: 'Demam dan istirahat di rumah, surat keterangan menyusul.',
      status: 'Diajukan',
      attachment: null,
      reviewNote: '',
      reviewedAt: '',
      createdAt: '2026-02-24T01:00:00.000Z',
      updatedAt: '2026-02-24T01:00:00.000Z',
    },
  ]

  return {
    profile,
    session: null,
    logs,
    guides,
    documents,
    logComments,
    logRevisions,
    attendance,
    leaveRequests,
    notifications: [
      {
        id: 'notif-seed-1',
        type: 'revisi',
        title: 'Revisi Catatan & Bukti',
        body: 'Catatan harian 10 Feb perlu melengkapi bagian kendala & solusi dan foto bukti kegiatan. Tolong diperbarui ya.',
        date: '2026-02-11T03:15:00.000Z',
        read: false,
        readByRoles: [],
        target: { type: 'intern', value: 'Nadia Putri Ramadhani' },
      },
      {
        id: 'notif-seed-2',
        type: 'briefing',
        title: 'Jadwal Briefing & Evaluasi',
        body: 'Briefing Bulan 2 diadakan hari ini pukul 15.30. Siapkan ringkasan progres modul dan pertanyaan yang ingin disampaikan.',
        date: '2026-02-11T01:00:00.000Z',
        read: false,
        readByRoles: [],
        target: { type: 'all' },
      },
      {
        id: 'notif-seed-3',
        type: 'revisi',
        title: 'Revisi Catatan & Bukti',
        body: 'Terima kasih! Bukti kegiatan 3 Feb sudah lebih jelas. Lanjutkan dengan gaya yang sama.',
        date: '2026-02-05T06:20:00.000Z',
        read: true,
        readByRoles: ['magang', 'pembimbing'],
        target: { type: 'division', value: 'Divisi Produk Digital · Web Developer Intern' },
      },
    ],
    announcements: [
      {
        id: 'ann-seed-1',
        title: 'Selamat datang di Rekapin! 🎉',
        body: 'Yuk, biasakan mengisi logbook sebelum pulang. Panduan harian tersedia di workspace dan akan diperbarui pembimbing setiap minggu.',
        date: '2026-01-05T02:00:00.000Z',
      },
      {
        id: 'ann-seed-2',
        title: 'Checkpoint Bulan 2',
        body: 'Evaluasi tengah periode berlangsung pekan ini. Siapkan contoh hasil kerja dan catatan kendala untuk didiskusikan.',
        date: '2026-02-09T02:00:00.000Z',
      },
    ],
    bootstrapDate: DEMO_BOOTSTRAP,
    liveDate: null,
  }
}
