import {
  MAX_BUKTI_IMAGES,
  approvedLeaveDates,
  clampWorkingDay,
  createSeedState,
  isNotificationUnreadForRole,
  monthOf,
  notificationsForRole,
  weekOf,
  workingDaysBetween,
  type Announcement,
  type AppNotification,
  type Attachment,
  type Attendance,
  type ChecklistItem,
  type DailyGuide,
  type DailyLog,
  type GuideFile,
  type InternProfile,
  type InternshipMonth,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
  type LogComment,
  type LogStatus,
  type LogRevision,
  type NotificationTarget,
  type NotificationType,
  type ReferenceDocument,
  type RekapinState,
  type Role,
  type Session,
} from '#shared/types/internship'

const STORAGE_KEY = 'rekapin:demo:v1'
const SESSION_KEY = 'rekapin:session:v1'

function hasContent(log: DailyLog | undefined): boolean {
  return !!log && !!(log.aktivitas.trim() || log.hasil.trim() || log.kendalaSolusi.trim())
}

function clientNow(): string {
  return new Date().toISOString()
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function useRekapinStore() {
  const state = useState<RekapinState>('rekapin-state', createSeedState)
  const hydrated = useState<boolean>('rekapin-hydrated', () => false)
  const dbMode = useState<'loading' | 'tidb-cloud' | 'local-fallback'>('rekapin-db-mode', () => 'loading')
  const storageWarning = useState<string>('rekapin-storage-warning', () => '')

  const profile = computed(() => state.value.profile)
  const session = computed(() => state.value.session)
  const today = computed(() => state.value.liveDate ?? state.value.bootstrapDate)
  const activeRole = computed<Role>(() => session.value?.role ?? 'magang')
  const approvedLeaves = computed(() => approvedLeaveDates(state.value.leaveRequests ?? []))
  const workingDays = computed(() =>
    workingDaysBetween(profile.value.startDate, profile.value.endDate, approvedLeaves.value),
  )
  const targetWorkingDays = computed(() => workingDays.value.length)
  const currentMonth = computed(() => monthOf(today.value, profile.value.startDate))
  const notifications = computed(() => state.value.notifications)
  const notificationsForIntern = computed(() =>
    notificationsForRole(state.value.notifications, activeRole.value, profile.value),
  )
  const unreadCount = computed(
    () =>
      state.value.notifications.filter((n) =>
        isNotificationUnreadForRole(n, activeRole.value),
      ).length,
  )
  const unreadCountForIntern = computed(
    () => notificationsForIntern.value.filter((n) => isNotificationUnreadForRole(n, activeRole.value)).length,
  )
  const announcements = computed(() => state.value.announcements)
  const guides = computed(() => state.value.guides)
  const documents = computed(() => state.value.documents ?? [])
  const logComments = computed(() => state.value.logComments ?? [])
  const logRevisions = computed(() => state.value.logRevisions ?? [])
  const attendance = computed(() => state.value.attendance ?? [])
  const leaveRequests = computed(() => state.value.leaveRequests ?? [])
  const pendingLeaves = computed(() => leaveRequests.value.filter((leave) => leave.status === 'Diajukan'))

  function commentsForLog(logId: string): LogComment[] {
    return logComments.value
      .filter((comment) => comment.logId === logId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }

  function revisionsForLog(logId: string): LogRevision[] {
    return logRevisions.value
      .filter((revision) => revision.logId === logId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  function attendanceForDate(date: string): Attendance | undefined {
    return attendance.value.find((item) => item.date === date)
  }

  function leaveForDate(date: string): LeaveRequest | undefined {
    return leaveRequests.value.find((leave) => leave.status === 'Disetujui' && date >= leave.startDate && date <= leave.endDate)
  }

  const loggedCount = computed(() => state.value.logs.filter(hasContent).length)
  const approvedCount = computed(() => state.value.logs.filter((l) => l.status === 'Disetujui').length)
  const revisionCount = computed(() => state.value.logs.filter((l) => l.status === 'Perlu Revisi').length)
  const reviewCount = computed(() => state.value.logs.filter((l) => l.status === 'Menunggu Review').length)
  const submittedCount = computed(() => state.value.logs.filter((l) => l.status !== 'Draft' && hasContent(l)).length)

  const streak = computed(() => {
    const days = workingDays.value
    let idx = days.indexOf(today.value)
    if (idx < 0) idx = days.length - 1
    if (idx >= 0 && !hasContent(state.value.logs.find((l) => l.date === days[idx]))) idx--
    let count = 0
    while (idx >= 0 && hasContent(state.value.logs.find((l) => l.date === days[idx]!))) {
      count++
      idx--
    }
    return count
  })

  const monthGrid = computed(() =>
    workingDays.value.map((date) => {
      const log = state.value.logs.find((l) => l.date === date)
      return {
        date,
        month: monthOf(date, profile.value.startDate),
        filled: hasContent(log),
        status: log?.status ?? 'Draft',
      }
    }),
  )

  const dayStatusMap = computed(() => {
    const map = new Map<string, DailyLog>()
    state.value.logs.forEach((log) => map.set(log.date, log))
    return map
  })

  function getLog(date: string): DailyLog | undefined {
    return dayStatusMap.value.get(date)
  }

  function makeLog(date: string): DailyLog {
    const month = monthOf(date, profile.value.startDate)
    return {
      id: `log-${date}`,
      date,
      month,
      week: weekOf(date, profile.value.startDate),
      aktivitas: '',
      hasil: '',
      kendalaSolusi: '',
      jamKerja: '',
      status: 'Draft',
      checklist: checklistForDate(date),
      feedback: '',
      attachments: [],
      signedConfirmed: false,
      updatedAt: clientNow(),
    }
  }

  function checklistForDate(date: string): ChecklistItem[] {
    const month = monthOf(date, profile.value.startDate)
    const week = String(weekOf(date, profile.value.startDate))
    const seen = new Set<string>()
    const items: ChecklistItem[] = []
    for (const guide of guides.value) {
      const scopeMatch =
        guide.month === month &&
        (guide.scope === 'global' ||
          (guide.scope === 'date' && guide.scopeValue === date) ||
          (guide.scope === 'week' && guide.scopeValue === week) ||
          (guide.scope === 'division' && guide.scopeValue === profile.value.divisiPosisi))
      if (!scopeMatch) continue
      for (const item of guide.checklist) {
        if (!seen.has(item.label)) {
          seen.add(item.label)
          items.push({ ...item, id: `${date}-${item.id}`, done: false })
        }
      }
    }
    return items
  }

  function guidesForDate(date: string): DailyGuide[] {
    const month = monthOf(date, profile.value.startDate)
    const week = String(weekOf(date, profile.value.startDate))
    return guides.value.filter(
      (g) =>
        g.month === month &&
        (g.scope === 'global' ||
          (g.scope === 'date' && g.scopeValue === date) ||
          (g.scope === 'week' && g.scopeValue === week) ||
          (g.scope === 'division' && g.scopeValue === profile.value.divisiPosisi)),
    )
  }

  function documentsForMonth(month: InternshipMonth): ReferenceDocument[] {
    return documents.value.filter((d) => d.month === 'Semua' || d.month === month)
  }

  function persistSession(next: Session | null) {
    if (!import.meta.client) return
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      // Ignore storage error
    }
  }

  function syncRemote(task: () => Promise<unknown>, errorLabel: string) {
    if (!import.meta.client) return
    task()
      .then(() => {
        if (dbMode.value !== 'tidb-cloud') dbMode.value = 'tidb-cloud'
        if (storageWarning.value.startsWith('Sinkronisasi TiDB')) storageWarning.value = ''
      })
      .catch(() => {
        storageWarning.value = `Sinkronisasi TiDB gagal saat ${errorLabel}. Perubahan tetap tersimpan di sesi lokal.`
      })
  }

  async function refreshFromTidb(): Promise<void> {
    if (!import.meta.client) return
    try {
      const res = await $fetch<{
        ok: boolean
        source: string
        data: Omit<RekapinState, 'session' | 'liveDate'>
      }>('/api/state')
      if (res?.ok && res.data) {
        const demoDate = clampWorkingDay(
          new Date().toISOString().slice(0, 10),
          res.data.profile.startDate,
          res.data.profile.endDate,
        )
        state.value = {
          ...res.data,
          session: state.value.session,
          liveDate: demoDate,
        }
        dbMode.value = 'tidb-cloud'
        storageWarning.value = ''
      }
    } catch {
      dbMode.value = 'local-fallback'
    }
  }

  function hydrate(): void {
    if (hydrated.value || !import.meta.client) return
    const seed = createSeedState()
    const demoDate = clampWorkingDay(
      new Date().toISOString().slice(0, 10),
      seed.profile.startDate,
      seed.profile.endDate,
    )

    // Restore saved session immediately so auth guards on /magang & /pembimbing don't redirect
    let savedSession: Session | null = null
    try {
      const rawSession = localStorage.getItem(SESSION_KEY)
      if (rawSession) savedSession = JSON.parse(rawSession) as Session
    } catch {
      savedSession = null
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<RekapinState>
        const migratedLogs = Array.isArray(parsed.logs)
          ? parsed.logs.map((log) => ({
              ...log,
              attachments: Array.isArray(log.attachments)
                ? log.attachments.map((att) => ({
                    ...att,
                    kind: (att.kind as string) === 'panduan' ? ('pendukung' as const) : att.kind,
                  }))
                : [],
            }))
          : seed.logs
        state.value = {
          ...seed,
          ...parsed,
          session: savedSession ?? parsed.session ?? null,
          logs: migratedLogs,
          profile: { ...seed.profile, ...(parsed.profile ?? {}) },
          documents: Array.isArray(parsed.documents) ? parsed.documents : seed.documents,
          logComments: Array.isArray(parsed.logComments) ? parsed.logComments : seed.logComments,
          logRevisions: Array.isArray(parsed.logRevisions) ? parsed.logRevisions : seed.logRevisions,
          attendance: Array.isArray(parsed.attendance) ? parsed.attendance : seed.attendance,
          leaveRequests: Array.isArray(parsed.leaveRequests) ? parsed.leaveRequests : seed.leaveRequests,
          bootstrapDate: seed.bootstrapDate,
          liveDate: demoDate,
        }
      } else {
        state.value = { ...seed, session: savedSession, liveDate: demoDate }
      }
    } catch {
      state.value = { ...seed, session: savedSession, liveDate: demoDate }
    }

    hydrated.value = true

    // Fetch live authoritative data from TiDB Cloud
    void refreshFromTidb()

    watch(
      state,
      (value) => {
        persistSession(value.session)
        // Keep lightweight local fallback cache only when TiDB isn't active
        if (dbMode.value === 'local-fallback') {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
            storageWarning.value = ''
          } catch {
            storageWarning.value =
              'Penyimpanan lokal browser penuh. Pastikan koneksi TiDB Cloud aktif agar berkas besar tersimpan aman.'
          }
        }
      },
      { deep: true },
    )
  }

  function login(role: Role): void {
    const nextSession: Session = {
      role,
      name: role === 'magang' ? profile.value.namaLengkap : profile.value.namaPembimbing,
    }
    state.value.session = nextSession
    persistSession(nextSession)
  }

  function logout(): void {
    state.value.session = null
    persistSession(null)
  }

  async function saveSchedule(patch: Partial<InternProfile>): Promise<{ ok: boolean; error?: string }> {
    const nextProfile: InternProfile = {
      ...state.value.profile,
      ...patch,
    }
    if (!nextProfile.startDate || !nextProfile.endDate) {
      return { ok: false, error: 'Tanggal mulai dan tanggal selesai magang wajib diisi.' }
    }
    if (nextProfile.endDate < nextProfile.startDate) {
      return { ok: false, error: 'Tanggal selesai magang harus sama atau setelah tanggal mulai.' }
    }

    state.value.profile = nextProfile
    if (import.meta.client) {
      state.value.liveDate = clampWorkingDay(
        new Date().toISOString().slice(0, 10),
        nextProfile.startDate,
        nextProfile.endDate,
      )
      try {
        const res = await $fetch<{ ok: boolean; profile: InternProfile }>('/api/schedule', {
          method: 'PUT',
          body: nextProfile,
        })
        if (res?.ok && res.profile) {
          state.value.profile = res.profile
          if (dbMode.value !== 'tidb-cloud') dbMode.value = 'tidb-cloud'
        }
      } catch (err: unknown) {
        const fetchErr = err as { data?: { statusMessage?: string }; message?: string }
        storageWarning.value = 'Sinkronisasi TiDB gagal saat menyimpan jadwal magang. Perubahan tetap tersimpan di sesi lokal.'
        return {
          ok: false,
          error: fetchErr?.data?.statusMessage || fetchErr?.message || 'Gagal menyimpan jadwal ke database TiDB.',
        }
      }
    }
    return { ok: true }
  }

  function saveLog(date: string, patch: Partial<DailyLog>): void {
    const existing = state.value.logs.find((l) => l.date === date)
    let saved: DailyLog
    if (existing) {
      Object.assign(existing, patch, { updatedAt: clientNow() })
      saved = existing
    } else {
      saved = { ...makeLog(date), ...patch, updatedAt: clientNow() }
      state.value.logs = [...state.value.logs, saved]
    }
    syncRemote(() => $fetch('/api/logs', { method: 'POST', body: saved }), 'menyimpan logbook')
  }

  function toggleChecklistItem(logId: string, itemId: string): void {
    const log = state.value.logs.find((l) => l.id === logId)
    const item = log?.checklist.find((c) => c.id === itemId)
    if (log && item) {
      item.done = !item.done
      log.updatedAt = clientNow()
      syncRemote(() => $fetch('/api/logs', { method: 'POST', body: log }), 'memperbarui checklist')
    }
  }

  function addAttachment(date: string, attachment: Attachment): { ok: boolean; error?: string } {
    const log = state.value.logs.find((l) => l.date === date) ?? makeLog(date)
    if (attachment.kind === 'bukti') {
      const lower = attachment.name.toLowerCase()
      const validSigned =
        attachment.mime.startsWith('image/') ||
        attachment.mime === 'application/pdf' ||
        lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.png') ||
        lower.endsWith('.webp') ||
        lower.endsWith('.pdf')
      if (!validSigned) {
        return { ok: false, error: 'Berkas Harian Bertanda Tangan harus berformat JPG, PNG, atau PDF.' }
      }
      const existingBuktiCount = log.attachments.filter((a) => a.kind === 'bukti').length
      if (existingBuktiCount >= MAX_BUKTI_IMAGES) {
        return { ok: false, error: `Maksimal ${MAX_BUKTI_IMAGES} berkas untuk Berkas Harian Bertanda Tangan.` }
      }
    }
    if (!state.value.logs.some((l) => l.date === date)) state.value.logs = [...state.value.logs, log]
    log.attachments = [...log.attachments, attachment]
    log.updatedAt = clientNow()
    syncRemote(
      () => $fetch('/api/attachments', { method: 'POST', body: { log, attachment } }),
      'mengunggah lampiran',
    )
    return { ok: true }
  }

  function removeAttachment(date: string, attachmentId: string): void {
    const log = state.value.logs.find((l) => l.date === date)
    if (log) {
      log.attachments = log.attachments.filter((a) => a.id !== attachmentId)
      syncRemote(
        () => $fetch(`/api/attachments/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' }),
        'menghapus lampiran',
      )
    }
  }

  function reviewLog(
    logId: string,
    status: LogStatus,
    feedback: string,
  ): { ok: boolean; error?: string } {
    const log = state.value.logs.find((l) => l.id === logId)
    if (!log) return { ok: false, error: 'Logbook tidak ditemukan.' }
    if (status === 'Perlu Revisi' && !feedback.trim()) {
      return { ok: false, error: 'Alasan revisi wajib diisi.' }
    }
    log.status = status
    log.feedback = feedback
    log.updatedAt = clientNow()
    syncRemote(() => $fetch('/api/logs', { method: 'POST', body: log }), 'menyimpan review')
    return { ok: true }
  }

  function addLogComment(logId: string, body: string): { ok: boolean; error?: string } {
    const text = body.trim()
    if (!logId || !text) return { ok: false, error: 'Komentar tidak boleh kosong.' }
    const comment: LogComment = {
      id: uid('comment'),
      logId,
      role: activeRole.value,
      author:
        session.value?.name ||
        (activeRole.value === 'pembimbing' ? profile.value.namaPembimbing : profile.value.namaLengkap),
      body: text,
      createdAt: clientNow(),
    }
    state.value.logComments = [comment, ...(state.value.logComments ?? [])]
    syncRemote(() => $fetch('/api/log-comments', { method: 'POST', body: comment }), 'mengirim komentar')
    return { ok: true }
  }

  function saveAttendance(entry: Attendance): void {
    const next = {
      ...entry,
      note: entry.note ?? '',
      checkIn: entry.checkIn ?? '',
      checkOut: entry.checkOut ?? '',
      lat: Number.isFinite(entry.lat) ? entry.lat : null,
      lng: Number.isFinite(entry.lng) ? entry.lng : null,
      updatedAt: clientNow(),
    }
    const idx = state.value.attendance.findIndex((item) => item.date === next.date)
    if (idx >= 0) state.value.attendance[idx] = next
    else state.value.attendance = [...state.value.attendance, next]
    syncRemote(() => $fetch('/api/attendance', { method: 'POST', body: next }), 'menyimpan absensi')
  }

  function checkIn(date: string, note = '', lat: number | null = null, lng: number | null = null): void {
    const existing = attendanceForDate(date)
    saveAttendance({
      date,
      checkIn: existing?.checkIn || new Date().toTimeString().slice(0, 5).replace(':', '.'),
      checkOut: existing?.checkOut ?? '',
      note: note || existing?.note || '',
      lat: lat ?? existing?.lat ?? null,
      lng: lng ?? existing?.lng ?? null,
      updatedAt: clientNow(),
    })
  }

  function checkOut(date: string, note = ''): void {
    const existing = attendanceForDate(date)
    if (!existing?.checkIn) return
    saveAttendance({
      ...existing,
      checkOut: new Date().toTimeString().slice(0, 5).replace(':', '.'),
      note: note || existing.note,
    })
  }

  function submitLeave(input: {
    startDate: string
    endDate: string
    type: LeaveType
    reason: string
    attachment?: GuideFile | null
  }): { ok: boolean; error?: string } {
    if (input.endDate < input.startDate || !input.reason.trim()) {
      return { ok: false, error: 'Tanggal dan alasan izin wajib diisi dengan benar.' }
    }
    const now = clientNow()
    const leave: LeaveRequest = {
      id: uid('leave'),
      startDate: input.startDate,
      endDate: input.endDate,
      type: input.type,
      reason: input.reason.trim(),
      status: 'Diajukan',
      attachment: input.attachment ?? null,
      reviewNote: '',
      reviewedAt: '',
      createdAt: now,
      updatedAt: now,
    }
    state.value.leaveRequests = [leave, ...(state.value.leaveRequests ?? [])]
    syncRemote(() => $fetch('/api/leaves', { method: 'POST', body: leave }), 'mengajukan izin')
    return { ok: true }
  }

  function reviewLeave(id: string, status: LeaveStatus, reviewNote = ''): { ok: boolean; error?: string } {
    const leave = state.value.leaveRequests.find((item) => item.id === id)
    if (!leave) return { ok: false, error: 'Pengajuan izin tidak ditemukan.' }
    if (status === 'Ditolak' && !reviewNote.trim()) {
      return { ok: false, error: 'Alasan penolakan wajib diisi.' }
    }
    leave.status = status
    leave.reviewNote = reviewNote.trim()
    leave.reviewedAt = clientNow()
    leave.updatedAt = clientNow()
    syncRemote(
      () => $fetch('/api/leaves', { method: 'PATCH', body: { id, status, reviewNote } }),
      'meninjau izin',
    )
    return { ok: true }
  }

  function applyPolledNotifications(items: AppNotification[]): void {
    const serverIds = new Set(items.map((item) => item.id))
    const pending = state.value.notifications.filter((item) => !serverIds.has(item.id))
    state.value.notifications = [...items, ...pending]
  }

  function publishGuide(guide: DailyGuide): void {
    const idx = state.value.guides.findIndex((g) => g.id === guide.id)
    if (idx >= 0) state.value.guides[idx] = guide
    else state.value.guides = [guide, ...state.value.guides]
    syncRemote(() => $fetch('/api/guides', { method: 'POST', body: guide }), 'menyimpan panduan harian')
  }

  function deleteGuide(id: string): void {
    state.value.guides = state.value.guides.filter((g) => g.id !== id)
    syncRemote(() => $fetch(`/api/guides/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'menghapus panduan')
  }

  function saveDocument(doc: ReferenceDocument): void {
    const current = state.value.documents ?? []
    const idx = current.findIndex((d) => d.id === doc.id)
    if (idx >= 0) {
      const next = [...current]
      next[idx] = doc
      state.value.documents = next
    } else {
      state.value.documents = [doc, ...current]
    }
    syncRemote(() => $fetch('/api/documents', { method: 'POST', body: doc }), 'menyimpan dokumen referensi')
  }

  function deleteDocument(id: string): void {
    state.value.documents = (state.value.documents ?? []).filter((d) => d.id !== id)
    syncRemote(() => $fetch(`/api/documents/${encodeURIComponent(id)}`, { method: 'DELETE' }), 'menghapus dokumen')
  }

  function sendNotification(input: { type: NotificationType; title: string; body: string; target?: NotificationTarget }): void {
    const item: AppNotification = {
      id: uid('notif'),
      type: input.type,
      title: input.title,
      body: input.body,
      date: clientNow(),
      read: false,
      readByRoles: [],
      target: input.target ?? { type: 'all' },
    }
    state.value.notifications = [item, ...state.value.notifications]
    syncRemote(() => $fetch('/api/notifications', { method: 'POST', body: item }), 'mengirim notifikasi')
  }

  function toggleNotification(id: string): void {
    const item = state.value.notifications.find((n) => n.id === id)
    if (!item) return
    const nextRead = isNotificationUnreadForRole(item, activeRole.value)
    const roles = new Set<Role>(item.readByRoles ?? (item.read ? ['magang', 'pembimbing'] : []))
    if (nextRead) roles.add(activeRole.value)
    else roles.delete(activeRole.value)
    item.readByRoles = [...roles]
    item.read = roles.size >= 2
    syncRemote(
      () =>
        $fetch('/api/notifications', {
          method: 'PATCH',
          body: { action: 'toggle', id, read: nextRead, role: activeRole.value },
        }),
      'memperbarui status notifikasi',
    )
  }

  function markAllRead(): void {
    state.value.notifications.forEach((n) => {
      const roles = new Set<Role>(n.readByRoles ?? (n.read ? ['magang', 'pembimbing'] : []))
      roles.add(activeRole.value)
      n.readByRoles = [...roles]
      n.read = roles.size >= 2
    })
    syncRemote(
      () => $fetch('/api/notifications', { method: 'PATCH', body: { action: 'markAllRead', role: activeRole.value } }),
      'menandai semua notifikasi dibaca',
    )
  }

  function publishAnnouncement(input: { title: string; body: string }): void {
    const item: Announcement = { id: uid('ann'), title: input.title, body: input.body, date: clientNow() }
    state.value.announcements = [item, ...state.value.announcements]
    syncRemote(() => $fetch('/api/announcements', { method: 'POST', body: item }), 'menerbitkan pengumuman')
  }

  async function resetDemo(): Promise<void> {
    if (!import.meta.client) return
    const currentSession = state.value.session
    localStorage.removeItem(STORAGE_KEY)
    try {
      const res = await $fetch<{
        ok: boolean
        data: Omit<RekapinState, 'session' | 'liveDate'>
      }>('/api/reset', { method: 'POST' })
      if (res?.ok && res.data) {
        const demoDate = clampWorkingDay(
          new Date().toISOString().slice(0, 10),
          res.data.profile.startDate,
          res.data.profile.endDate,
        )
        state.value = { ...res.data, session: currentSession, liveDate: demoDate }
        dbMode.value = 'tidb-cloud'
        storageWarning.value = ''
        return
      }
    } catch {
      // Fallback local reset
    }
    const seed = createSeedState()
    state.value = {
      ...seed,
      session: currentSession,
      liveDate: clampWorkingDay(
        new Date().toISOString().slice(0, 10),
        seed.profile.startDate,
        seed.profile.endDate,
      ),
    }
    storageWarning.value = ''
  }

  function monthStats(month: InternshipMonth) {
    const days = monthGrid.value.filter((d) => d.month === month)
    const filled = days.filter((d) => d.filled)
    return {
      total: days.length,
      filled: filled.length,
      approved: filled.filter((d) => d.status === 'Disetujui').length,
      percent: days.length ? Math.round((filled.length / days.length) * 100) : 0,
    }
  }

  return {
    state,
    hydrated,
    dbMode,
    storageWarning,
    profile,
    session,
    today,
    workingDays,
    targetWorkingDays,
    currentMonth,
    notifications,
    notificationsForIntern,
    unreadCount,
    unreadCountForIntern,
    announcements,
    guides,
    documents,
    logComments,
    logRevisions,
    attendance,
    leaveRequests,
    pendingLeaves,
    commentsForLog,
    revisionsForLog,
    attendanceForDate,
    leaveForDate,
    loggedCount,
    approvedCount,
    revisionCount,
    reviewCount,
    submittedCount,
    streak,
    monthGrid,
    getLog,
    guidesForDate,
    documentsForMonth,
    checklistForDate,
    hydrate,
    refreshFromTidb,
    login,
    logout,
    saveSchedule,
    saveLog,
    toggleChecklistItem,
    addAttachment,
    removeAttachment,
    reviewLog,
    addLogComment,
    saveAttendance,
    checkIn,
    checkOut,
    submitLeave,
    reviewLeave,
    applyPolledNotifications,
    publishGuide,
    deleteGuide,
    saveDocument,
    deleteDocument,
    sendNotification,
    toggleNotification,
    markAllRead,
    publishAnnouncement,
    resetDemo,
    monthStats,
  }
}
