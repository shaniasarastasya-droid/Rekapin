<script setup lang="ts">
import {
  DOCUMENT_CATEGORIES,
  MAX_BUKTI_IMAGES,
  MONTH_INFO,
  NOTIFICATION_LABELS,
  formatDateID,
  isNotificationUnreadForRole,
  type AttachmentKind,
  type DailyLog,
  type DocumentCategory,
  type GuideFile,
  type InternshipMonth,
  type LeaveType,
  type LogStatus,
  type PerformanceEvaluation,
  type ReferenceDocument,
} from '#shared/types/internship'
import { buildFinalLogbookPdf, downloadFinalLogbookPdf, prepareLogbookPdfImages } from '~/utils/logbookPdf'
import { buildEvaluationPdf } from '~/utils/evaluationPdf'
import { makePdfFilename } from '~/utils/printHelper'

definePageMeta({ layout: 'dashboard' })

const store = useRekapinStore()
const router = useRouter()
const { activeTab, setTab } = useDashboardTab('magang')
const {
  session,
  profile,
  today,
  currentMonth,
  loggedCount,
  targetWorkingDays,
  streak,
  monthGrid,
  documents,
  notificationsForIntern,
  unreadCountForIntern,
  announcements,
  storageWarning,
} = store

const selectedMonth = ref<'Semua' | InternshipMonth>('Semua')
const selectedStatus = ref<'Semua' | LogStatus>('Semua')
const selectedDocCategory = ref<'Semua' | DocumentCategory>('Semua')
const expandedDocId = ref<string | null>(null)
const copiedDocId = ref<string | null>(null)
const showLogForm = ref(false)
const showCapture = ref(false)
const showFinalPdfModal = ref(false)
const printTarget = ref<'logbook' | 'eval-blank' | 'eval-filled'>('logbook')
const printEvaluationTarget = ref<PerformanceEvaluation | null>(null)
const printLogsOverride = ref<DailyLog[] | null>(null)
const printScopeLabel = ref('Semua Bulan (Bulan 1-3) · Semua Status')
const captureDefaultKind = ref<AttachmentKind>('bukti')
const editingDate = ref(today.value)
const realToday = ref('')
const dateAdjusted = computed(() => !!realToday.value && store.today.value !== realToday.value)
const months = [1, 2, 3] as InternshipMonth[]
const statuses: LogStatus[] = ['Draft', 'Menunggu Review', 'Perlu Revisi', 'Disetujui']

const leaveForm = reactive({
  startDate: today.value,
  endDate: today.value,
  type: 'izin' as LeaveType,
  reason: '',
  attachment: null as GuideFile | null,
})
const attendanceNote = ref('')
const attendanceNotice = ref('')
const leaveError = ref('')
const leaveNotice = ref('')
const coordinates = ref<{ lat: number | null; lng: number | null }>({ lat: null, lng: null })
const todayAttendance = computed(() => store.attendanceForDate(today.value))
const todayLeave = computed(() => store.leaveForDate(today.value))
const myLeaves = computed(() => [...store.leaveRequests.value].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))

function notify(message: string) {
  attendanceNotice.value = message
  if (import.meta.client) window.setTimeout(() => (attendanceNotice.value = ''), 2800)
}

function requestLocation() {
  if (!import.meta.client || !navigator.geolocation) {
    notify('Perangkat ini tidak mendukung lokasi; absensi tetap bisa dicatat tanpa koordinat.')
    return
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      coordinates.value = {
        lat: Number(position.coords.latitude.toFixed(7)),
        lng: Number(position.coords.longitude.toFixed(7)),
      }
      notify('Lokasi tercatat. Koordinat bersifat opsional.')
    },
    () => notify('Izin lokasi tidak diberikan; absensi tetap bisa dicatat tanpa koordinat.'),
  )
}

function doCheckIn() {
  store.checkIn(today.value, attendanceNote.value, coordinates.value.lat, coordinates.value.lng)
  notify(`Check-in ${store.attendanceForDate(today.value)?.checkIn || ''} tersimpan.`)
}

function doCheckOut() {
  if (!todayAttendance.value?.checkIn) {
    notify('Lakukan check-in terlebih dahulu ya.')
    return
  }
  store.checkOut(today.value, attendanceNote.value)
  notify(`Check-out ${store.attendanceForDate(today.value)?.checkOut || ''} tersimpan.`)
}

function submitLeave() {
  const result = store.submitLeave({
    startDate: leaveForm.startDate,
    endDate: leaveForm.endDate,
    type: leaveForm.type,
    reason: leaveForm.reason,
    attachment: leaveForm.attachment,
  })
  if (!result.ok) {
    leaveError.value = result.error ?? 'Pengajuan izin belum bisa dikirim.'
    return
  }
  leaveError.value = ''
  leaveNotice.value = 'Pengajuan izin terkirim. Menunggu persetujuan pembimbing.'
  leaveForm.reason = ''
  leaveForm.attachment = null
  if (import.meta.client) window.setTimeout(() => (leaveNotice.value = ''), 2800)
}

onMounted(() => {
  store.hydrate()
  if (store.session.value?.role !== 'magang') {
    router.replace('/login?role=magang')
  }
  editingDate.value = store.today.value
  realToday.value = new Date().toISOString().slice(0, 10)
})

const todayLog = computed(() => store.getLog(today.value))
const todayBuktiCount = computed(() => (todayLog.value?.attachments ?? []).filter((a) => a.kind === 'bukti').length)
const todaySupportingCount = computed(() => (todayLog.value?.attachments ?? []).filter((a) => a.kind === 'pendukung').length)
const todayGuides = computed(() => store.guidesForDate(today.value))
const todayChecklist = computed(() => todayLog.value?.checklist ?? store.checklistForDate(today.value))
const progressPercent = computed(() => Math.min(100, Math.round((loggedCount.value / Math.max(1, targetWorkingDays.value)) * 100)))
const month = computed(() => MONTH_INFO[currentMonth.value])

const filteredLogs = computed(() =>
  [...store.state.value.logs]
    .filter((l) => (selectedMonth.value === 'Semua' || l.month === selectedMonth.value) && (selectedStatus.value === 'Semua' || l.status === selectedStatus.value))
    .sort((a, b) => b.date.localeCompare(a.date)),
)

const filteredDocuments = computed(() =>
  documents.value.filter((d) => selectedDocCategory.value === 'Semua' || d.category === selectedDocCategory.value),
)

const printableLogs = computed(() => printLogsOverride.value ?? filteredLogs.value)

const statusChip: Record<LogStatus, string> = {
  Draft: 'chip',
  'Menunggu Review': 'chip-accent',
  'Perlu Revisi': 'chip-outline',
  Disetujui: 'chip-ink',
}

function statusColor(status: LogStatus): string {
  if (status === 'Disetujui') return 'var(--heat-approved)'
  if (status === 'Perlu Revisi') return 'var(--heat-revision)'
  if (status === 'Menunggu Review') return 'var(--heat-review)'
  return 'var(--heat-draft)'
}

function toggleTodayItem(itemId: string) {
  if (!todayLog.value) {
    store.saveLog(today.value, { checklist: store.checklistForDate(today.value), status: 'Draft' })
  }
  const target = store.getLog(today.value)
  if (target) store.toggleChecklistItem(target.id, itemId)
}

function openForm(date = today.value) {
  editingDate.value = date
  showLogForm.value = true
}

function openCaptureModal(kind: AttachmentKind) {
  captureDefaultKind.value = kind
  showCapture.value = true
}

const { openPdfFromBytes, closePdfPreview } = usePdfPrintModal()

async function runCleanSheetPrint() {
  if (!import.meta.client) return
  closePdfPreview()
  await nextTick()
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      window.print()
    })
  })
}

async function printFinal(payload?: { logs: DailyLog[]; scopeLabel: string }) {
  if (!import.meta.client) return
  const targetLogs = payload
    ? payload.logs
    : store.state.value.logs.filter(
        (l) => !!(l.aktivitas.trim() || l.hasil.trim() || l.kendalaSolusi.trim()),
      )
  const scopeLabel = payload ? payload.scopeLabel : 'Semua Bulan (Bulan 1-3) · Catatan Terisi'

  printTarget.value = 'logbook'
  printLogsOverride.value = targetLogs
  printScopeLabel.value = scopeLabel
  showFinalPdfModal.value = false

  const imageMap = await prepareLogbookPdfImages(targetLogs)
  const pdfBytes = buildFinalLogbookPdf({
    profile: profile.value,
    logs: targetLogs,
    scopeLabel,
    generatedDate: today.value,
    imageMap,
  })
  openPdfFromBytes(pdfBytes, {
    title: 'Logbook Harian Final Magang',
    subtitle: `${scopeLabel} · ${targetLogs.length} catatan`,
    filename: makePdfFilename('Rekapin-Logbook-Final', profile.value.namaLengkap, today.value),
    onPrint: runCleanSheetPrint,
  })
}

function printEvaluationBlank() {
  if (!import.meta.client) return
  printTarget.value = 'eval-blank'
  printEvaluationTarget.value = null
  const pdfBytes = buildEvaluationPdf({
    mode: 'blank',
    evaluation: null,
    profile: profile.value,
    generatedDate: today.value,
  })
  openPdfFromBytes(pdfBytes, {
    title: 'Lembar Penilaian Kinerja Magang (Template Kosong)',
    subtitle: 'Siap cetak 1 halaman A4 untuk pengisian manual & tanda tangan instansi',
    filename: makePdfFilename('Rekapin-Template-Penilaian', 'kosong', today.value),
    onPrint: runCleanSheetPrint,
  })
}

function printEvaluationFilled(evaluation: PerformanceEvaluation) {
  if (!import.meta.client) return
  printTarget.value = 'eval-filled'
  printEvaluationTarget.value = evaluation
  const pdfBytes = buildEvaluationPdf({
    mode: 'filled',
    evaluation,
    profile: profile.value,
    generatedDate: today.value,
  })
  openPdfFromBytes(pdfBytes, {
    title: `Rekap Penilaian Kinerja — ${evaluation.internName}`,
    subtitle: `Nilai Akhir ${evaluation.finalScore.toFixed(1)} (${evaluation.predicate}) · ${evaluation.periodLabel}`,
    filename: makePdfFilename('Rekapin-Penilaian-Kinerja', evaluation.internName, today.value),
    onPrint: runCleanSheetPrint,
  })
}

async function quickDownloadPdf() {
  const filledLogs = store.state.value.logs.filter(
    (l) => !!(l.aktivitas.trim() || l.hasil.trim() || l.kendalaSolusi.trim()),
  )
  await downloadFinalLogbookPdf({
    profile: profile.value,
    logs: filledLogs,
    scopeLabel: 'Semua Bulan (Bulan 1-3) · Catatan Terisi',
    generatedDate: today.value,
  })
}

function downloadGuide(guide: { title: string; instructions: string; checklist: { label: string }[]; attachmentName: string }) {
  if (!import.meta.client) return
  const text = [
    `PANDUAN HARIAN — ${guide.title}`,
    '',
    guide.instructions,
    '',
    'CHECKLIST:',
    ...guide.checklist.map((c) => `- ${c.label}`),
    '',
    `Lampiran: ${guide.attachmentName || '-'}`,
  ].join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `panduan-${guide.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`
  a.click()
  URL.revokeObjectURL(url)
}

function downloadGuideFile(guide: { guideFile?: { name: string; dataUrl: string } | null }) {
  if (!guide.guideFile?.dataUrl || !import.meta.client) return
  const a = document.createElement('a')
  a.href = guide.guideFile.dataUrl
  a.download = guide.guideFile.name
  a.click()
}

function downloadDocument(doc: ReferenceDocument) {
  if (!import.meta.client) return
  if (doc.file?.dataUrl) {
    const a = document.createElement('a')
    a.href = doc.file.dataUrl
    a.download = doc.file.name || doc.fileName || 'dokumen'
    a.click()
    return
  }
  const text = [
    `${doc.category.toUpperCase()} — ${doc.title}`,
    `Berlaku: ${doc.month === 'Semua' ? 'Semua Bulan' : `Bulan ${doc.month}`}`,
    '',
    doc.description ? `Deskripsi:\n${doc.description}\n` : '',
    doc.content ? `Isi Dokumen:\n${doc.content}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = doc.fileName || `${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`
  a.click()
  URL.revokeObjectURL(url)
}

async function copyDocumentContent(doc: ReferenceDocument) {
  if (!import.meta.client || !doc.content) return
  try {
    await navigator.clipboard?.writeText(doc.content)
    copiedDocId.value = doc.id
    window.setTimeout(() => {
      if (copiedDocId.value === doc.id) copiedDocId.value = null
    }, 2000)
  } catch {
    copiedDocId.value = null
  }
}

function exportSummary() {
  if (!import.meta.client) return
  const lines = [
    'REAKAPIN! — REKAP LOGBOOK MAGANG',
    `${profile.value.namaLengkap} · ${profile.value.divisiPosisi}`,
    `Periode: ${formatDateID(profile.value.startDate, true)} — ${formatDateID(profile.value.endDate, true)}`,
    '',
    ...filteredLogs.value.map(
      (l) =>
        `[${l.date}] ${l.status} | ${l.aktivitas || '-'} | Hasil: ${l.hasil || '-'} | Kendala: ${l.kendalaSolusi || '-'} | Jam: ${l.jamKerja || '-'}`,
    ),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `rekapin-logbook-${today.value}.txt`
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div v-if="session?.role === 'magang'">
    <div class="screen-only">
    <!-- Compact Top Welcome + Inline KPI Strip -->
    <div
      class="rounded-[22px] bg-[#FAF7F2] border border-[#E2D4C5] shadow-[0_6px_18px_rgba(42,38,35,0.04)] px-4 py-3.5 sm:px-5 mb-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 min-w-0">
        <div>
          <div class="flex flex-wrap items-center gap-1.5">
            <h1 class="font-black text-xl sm:text-2xl text-[#1E1B18] m-0 leading-tight">
              Halo, {{ profile.namaLengkap.split(' ')[0] }}! 👋
            </h1>
            <span class="chip" :class="month.chip">{{ month.emoji }} {{ month.label }}</span>
            <span v-if="dateAdjusted" class="chip chip-accent no-print">🗓️ {{ today }}</span>
          </div>
          <p class="m-0 text-xs text-[#4A433C] mt-0.5">{{ month.title }} — {{ month.subtitle }}</p>
        </div>

        <!-- Inline KPI Pills -->
        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          <div class="rounded-xl bg-[#F3ECE4] border border-[#DFD1C2] px-2.5 py-1 flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-[#6E6257]">TERCATAT</span>
            <strong class="text-[#1E1B18]">{{ loggedCount }}/{{ targetWorkingDays }}</strong>
            <span class="text-[10px] font-bold text-[#5C534A]">({{ progressPercent }}%)</span>
          </div>
          <div class="rounded-xl bg-[#EFE6DC] border border-[#DFD1C2] px-2.5 py-1 flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-[#6E6257]">STREAK</span>
            <strong class="text-[#1E1B18]">🔥 {{ streak }}</strong>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 no-print">
        <button class="btn btn-sm btn-primary" type="button" @click="showFinalPdfModal = true">📄 Cetak &amp; PDF Final</button>
        <button class="btn btn-sm btn-quiet" type="button" @click="quickDownloadPdf">⬇️ PDF Cepat</button>
        <button class="btn btn-sm btn-quiet" type="button" @click="exportSummary">⬇️ .txt</button>
        <button class="btn btn-sm btn-secondary" type="button" @click="store.resetDemo()">↺ Reset</button>
      </div>
    </div>

    <div
      v-if="storageWarning"
      class="rounded-[18px] bg-[#EFE6DC] border border-[#CFC0AE] px-4 py-2.5 mb-4 text-xs font-bold text-[#1E1B18] no-print"
    >
      ⚠️ {{ storageWarning }}
    </div>

    <!-- TAB 1: HARI INI (Compact Bento Workspace) -->
    <div v-if="activeTab === 'workspace-top'" id="workspace-top" class="rise-in grid lg:grid-cols-12 gap-4 items-stretch">
      <section class="lg:col-span-8 notebook-card notebook-card--static p-4 sm:p-5 flex flex-col justify-between">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="chip chip-accent">📅 HARI INI</span>
              <h2 class="font-black text-base sm:text-lg text-[#1E1B18] m-0">{{ formatDateID(today, true) }}</h2>
            </div>
            <button class="btn btn-sm btn-primary" type="button" @click="openForm(today)">
              ✏️ Isi Logbook Hari Ini
            </button>
          </div>

          <div class="grid md:grid-cols-2 gap-4">
            <div class="space-y-3">
              <div>
                <p class="field-label">📌 Panduan Harian</p>
                <div v-if="!todayGuides.length" class="chip chip-outline">Belum ada panduan khusus hari ini.</div>
                <div v-for="guide in todayGuides" :key="guide.id" class="notebook-card notebook-card--flat bg-[#F3EAE0] p-3 mb-2 last:mb-0">
                  <p class="font-black text-xs sm:text-sm text-[#1E1B18] m-0">{{ guide.title }}</p>
                  <p class="text-[11.5px] text-[#4A433C] leading-relaxed m-0 mt-1">{{ guide.instructions }}</p>
                  <div class="flex flex-wrap items-center gap-1.5 mt-2">
                    <span v-if="guide.attachmentName" class="chip">📎 {{ guide.attachmentName }}</span>
                    <button class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px] no-print" type="button" @click="downloadGuide(guide)">
                      ⬇️ Catatan
                    </button>
                    <button
                      v-if="guide.guideFile?.dataUrl"
                      class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px] no-print"
                      type="button"
                      @click="downloadGuideFile(guide)"
                    >
                      ⬇️ Berkas
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <p class="field-label">✅ Checklist Hari Ini</p>
                <div class="rounded-[16px] bg-[#FFFFFF] border border-[#E2D4C5] p-3 space-y-2">
                  <label v-for="item in todayChecklist" :key="item.id" class="flex items-start gap-2 text-xs sm:text-[13px] cursor-pointer">
                    <button
                      type="button"
                      class="checkbox-box !w-5 !h-5 !flex-[0_0_20px]"
                      :class="{ 'checkbox-box--done': item.done }"
                      @click="toggleTodayItem(item.id)"
                    >
                      {{ item.done ? '✓' : '' }}
                    </button>
                    <span class="leading-snug text-[#2A2623]" :class="item.done ? 'line-through opacity-55' : ''">
                      {{ item.label }}
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div class="flex flex-col">
              <p class="field-label">📝 Catatan Hari Ini</p>
              <div class="notebook-card notebook-card--flat bg-[#FFFFFF] p-3.5 flex-1 flex flex-col justify-between">
                <div class="space-y-2">
                  <div>
                    <p class="field-label m-0 text-[10px] uppercase tracking-wide text-[#6E6257]">Aktivitas</p>
                    <p class="text-xs sm:text-[13px] text-[#1E1B18] whitespace-pre-line m-0 mt-0.5 leading-snug">
                      {{ todayLog?.aktivitas || 'Belum diisi. Yuk, mulai dari checklist! ✏️' }}
                    </p>
                  </div>
                  <div class="pt-2 border-t border-[#EAE0D5]">
                    <p class="field-label m-0 text-[10px] uppercase tracking-wide text-[#6E6257]">Hasil</p>
                    <p class="text-xs sm:text-[13px] text-[#1E1B18] whitespace-pre-line m-0 mt-0.5 leading-snug">{{ todayLog?.hasil || '—' }}</p>
                  </div>
                  <div class="pt-2 border-t border-[#EAE0D5] grid grid-cols-2 gap-2">
                    <div>
                      <p class="field-label m-0 text-[10px] uppercase tracking-wide text-[#6E6257]">Kendala &amp; Solusi</p>
                      <p class="text-xs text-[#1E1B18] whitespace-pre-line m-0 mt-0.5 line-clamp-2">{{ todayLog?.kendalaSolusi || '—' }}</p>
                    </div>
                    <div>
                      <p class="field-label m-0 text-[10px] uppercase tracking-wide text-[#6E6257]">Jam Kerja</p>
                      <p class="text-xs font-bold text-[#1E1B18] m-0 mt-0.5">{{ todayLog?.jamKerja || '—' }}</p>
                    </div>
                  </div>
                </div>
                <div class="mt-3 pt-2.5 border-t border-[#EAE0D5] flex flex-wrap items-center gap-1.5">
                  <span class="chip" :class="statusChip[todayLog?.status ?? 'Draft']">{{ todayLog?.status ?? 'Draft' }}</span>
                  <span v-if="todayBuktiCount > 0" class="chip chip-ink">Berkas Bertanda Tangan ✓</span>
                  <span v-else class="chip chip-outline">Wajib Berkas Bertanda Tangan</span>
                  <span v-if="todaySupportingCount" class="chip chip-accent">📄 {{ todaySupportingCount }} pendukung</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap gap-2 mt-3.5 pt-3 border-t border-dashed border-[#DFD1C2] no-print">
          <button class="btn btn-sm btn-secondary" type="button" @click="openCaptureModal('bukti')">
            ✍️ Berkas Harian Bertanda Tangan ({{ todayBuktiCount }}/{{ MAX_BUKTI_IMAGES }})
          </button>
          <button class="btn btn-sm btn-quiet" type="button" @click="openCaptureModal('pendukung')">
            📄 Dokumen Pendukung (Opsional)
          </button>
        </div>
      </section>

      <div class="lg:col-span-4 flex flex-col gap-3.5">
        <InternBadgeCard class="flex-1" />

        <!-- Compact Quick Shortcuts -->
        <div class="notebook-card notebook-card--static p-3.5 bg-[#F3ECE4] no-print">
          <p class="field-label m-0 mb-2">⚡ Akses Cepat</p>
          <div class="grid grid-cols-2 gap-1.5">
            <button class="btn btn-sm btn-quiet justify-start" type="button" @click="setTab('jadwal-magang')">
              🗓️ Jadwal &amp; Akhir
            </button>
            <button class="btn btn-sm btn-quiet justify-start" type="button" @click="setTab('penilaian-kinerja')">
              ⭐ Penilaian
            </button>
            <button class="btn btn-sm btn-quiet justify-start" type="button" @click="setTab('riwayat')">
              📚 Logbook ({{ loggedCount }})
            </button>
            <button class="btn btn-sm btn-quiet justify-start" type="button" @click="setTab('notifikasi')">
              📥 Inbox ({{ unreadCountForIntern }})
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: JADWAL & LAPORAN AKHIR -->
    <div v-else-if="activeTab === 'jadwal-magang'" class="rise-in">
      <InternshipScheduleSection role="magang" />
    </div>

    <!-- TAB 3: PENILAIAN KINERJA -->
    <div v-else-if="activeTab === 'penilaian-kinerja'" class="rise-in">
      <InternEvaluationSection
        :profile="profile"
        @print-blank="printEvaluationBlank"
        @print-evaluation="printEvaluationFilled"
      />
    </div>

    <!-- TAB 4: LOGBOOK & PETA PROGRES 3 BULAN -->
    <div v-else-if="activeTab === 'riwayat'" class="rise-in space-y-4">
      <section class="notebook-card notebook-card--static p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 class="font-black text-base sm:text-lg text-[#1E1B18] m-0">🗓️ Peta Progres 3 Bulan</h2>
          <div class="flex flex-wrap gap-1 text-[10px] font-bold">
            <span class="chip chip-ink">Disetujui</span>
            <span class="chip chip-accent">Review</span>
            <span class="chip chip-outline">Revisi</span>
            <span class="chip">Draft</span>
          </div>
        </div>
        <div class="grid md:grid-cols-3 gap-3.5">
          <div v-for="m in months" :key="m" class="rounded-[18px] bg-[#FFFFFF] border border-[#E2D4C5] p-3">
            <div class="flex items-center justify-between text-xs font-extrabold text-[#3B332C] mb-2">
              <span>{{ MONTH_INFO[m].emoji }} {{ MONTH_INFO[m].label }}</span>
              <span class="text-[11px] text-[#6E6257]">{{ store.monthStats(m).filled }}/{{ store.monthStats(m).total }} hari</span>
            </div>
            <div class="flex flex-wrap gap-1">
              <button
                v-for="d in monthGrid.filter((x) => x.month === m)"
                :key="d.date"
                type="button"
                class="w-5 h-5 rounded-md border border-[#CFC0AE] transition-transform hover:scale-110 hover:border-[#1E1B18] cursor-pointer"
                :style="{ backgroundColor: statusColor(d.status) }"
                :title="`${d.date} — ${d.status}`"
                @click="openForm(d.date)"
              />
            </div>
          </div>
        </div>
      </section>

      <section id="riwayat" class="notebook-card notebook-card--static p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2.5 mb-4">
          <h2 class="font-black text-base sm:text-lg text-[#1E1B18] m-0">📚 Riwayat Logbook ({{ filteredLogs.length }})</h2>
          <div class="flex flex-wrap items-center gap-1.5 no-print">
            <div class="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-full bg-[#EFE6DC] border border-[#DFD1C2]">
              <button
                v-for="m in (['Semua', 1, 2, 3] as const)"
                :key="m"
                type="button"
                class="tab-btn"
                :class="selectedMonth === m ? 'tab-btn--active' : ''"
                @click="selectedMonth = m"
              >
                {{ m === 'Semua' ? 'Semua' : `Bln ${m}` }}
              </button>
            </div>
            <select v-model="selectedStatus" class="field !w-auto !rounded-full !py-1.5 !px-3 !text-xs font-bold">
              <option value="Semua">Semua status</option>
              <option v-for="s in statuses" :key="s" :value="s">{{ s }}</option>
            </select>
            <button class="btn btn-sm btn-primary" type="button" @click="showFinalPdfModal = true">
              🖨️ Cetak / PDF
            </button>
          </div>
        </div>

        <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[560px] overflow-y-auto pr-1">
          <article
            v-for="log in filteredLogs"
            :key="log.id"
            class="notebook-card notebook-card--flat bg-[#FFFFFF] p-3.5 flex flex-col justify-between"
          >
            <div>
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <p class="font-black m-0 text-xs sm:text-sm text-[#1E1B18]">{{ formatDateID(log.date, true) }}</p>
                <span class="chip" :class="statusChip[log.status]">{{ log.status }}</span>
              </div>
              <p class="text-xs text-[#2A2623] leading-snug m-0 line-clamp-2">{{ log.aktivitas || 'Belum ada aktivitas.' }}</p>
              <div class="flex flex-wrap items-center gap-1.5 mt-2">
                <span v-if="log.attachments.some((a) => a.kind === 'bukti')" class="chip chip-ink">Bertanda Tangan ✓</span>
                <span class="text-[11px] text-[#6E6257] font-semibold">📎 {{ log.attachments.length }} · ⏱ {{ log.jamKerja || '-' }}</span>
              </div>
              <p v-if="log.feedback" class="text-[11px] text-[#2A2623] m-0 mt-2 p-2 bg-[#F3EAE0] border border-[#E2D4C5] rounded-xl line-clamp-2">
                💬 {{ log.feedback }}
              </p>
              <p v-if="store.revisionsForLog(log.id).length" class="text-[11px] font-semibold text-[#6E6257] m-0 mt-2">
                ↩️ Riwayat status: {{ store.revisionsForLog(log.id)[0]?.fromStatus }} → {{ store.revisionsForLog(log.id)[0]?.toStatus }}
                <span v-if="store.revisionsForLog(log.id).length > 1">· {{ store.revisionsForLog(log.id).length }} perubahan</span>
              </p>
              <p v-if="store.commentsForLog(log.id).length" class="text-[11px] font-semibold text-[#6E6257] m-0 mt-1">
                💬 {{ store.commentsForLog(log.id).length }} komentar review
              </p>
            </div>
            <div class="mt-2.5 pt-2 border-t border-[#EAE0D5]">
              <button class="btn btn-sm btn-secondary no-print" type="button" @click="openForm(log.date)">Buka &amp; Edit</button>
            </div>
          </article>
          <p v-if="!filteredLogs.length" class="text-sm text-[#4A433C]">Tidak ada logbook yang cocok dengan filter.</p>
        </div>
      </section>
    </div>

    <!-- TAB 5: ABSENSI & IZIN -->
    <div v-else-if="activeTab === 'absensi-izin'" id="absensi-izin" class="rise-in grid lg:grid-cols-12 gap-4 items-start">
      <section class="lg:col-span-5 notebook-card notebook-card--static p-4 sm:p-5">
        <span class="chip chip-accent">⏰ ABSENSI HARI INI</span>
        <h2 class="font-black text-lg text-[#1E1B18] m-0 mt-1.5">{{ formatDateID(today, true) }}</h2>
        <p v-if="todayLeave" class="text-xs font-bold text-[#4A433C] mt-2 mb-0 p-2.5 bg-[#EFE6DC] border border-[#DFD1C2] rounded-xl">
          📝 Sedang dalam izin {{ todayLeave.type }} yang disetujui. Logbook hari ini tidak dihitung sebagai terlewat.
        </p>
        <div class="grid grid-cols-2 gap-2.5 mt-3">
          <div class="rounded-[16px] bg-[#F3EAE0] border border-[#DFD1C2] p-3">
            <p class="field-label m-0">Check-in</p>
            <p class="font-black text-xl text-[#1E1B18] m-0 mt-1">{{ todayAttendance?.checkIn || '—' }}</p>
          </div>
          <div class="rounded-[16px] bg-[#FFFFFF] border border-[#DFD1C2] p-3">
            <p class="field-label m-0">Check-out</p>
            <p class="font-black text-xl text-[#1E1B18] m-0 mt-1">{{ todayAttendance?.checkOut || '—' }}</p>
          </div>
        </div>
        <label class="field-label mt-4 block" for="attendance-note">Catatan kehadiran</label>
        <input id="attendance-note" v-model="attendanceNote" class="field" placeholder="Opsional, misalnya: kerja remote" />
        <div class="flex flex-wrap gap-2 mt-3">
          <button class="btn btn-sm btn-primary" type="button" @click="doCheckIn">⬆️ Check-in</button>
          <button class="btn btn-sm btn-secondary" type="button" @click="doCheckOut">⬇️ Check-out</button>
          <button class="btn btn-sm btn-quiet" type="button" @click="requestLocation">📍 {{ coordinates.lat ? 'Lokasi tercatat' : 'Tandai lokasi (opsional)' }}</button>
        </div>
        <p v-if="coordinates.lat" class="text-[10.5px] font-semibold text-[#6E6257] mt-2 mb-0">
          Koordinat: {{ coordinates.lat }}, {{ coordinates.lng }}
        </p>
        <p v-if="attendanceNotice" class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-xl px-3 py-2 mt-3 mb-0">{{ attendanceNotice }}</p>
      </section>

      <section class="lg:col-span-7 notebook-card notebook-card--static p-4 sm:p-5 bg-[#F3ECE4]">
        <span class="chip chip-ink">📝 PENGAJUAN IZIN</span>
        <h2 class="font-black text-lg text-[#1E1B18] m-0 mt-1.5">Izin, Sakit &amp; Cuti</h2>
        <p class="text-xs text-[#4A433C] mt-1 mb-3 leading-relaxed">
          Hari pada izin yang disetujui tidak dihitung dalam target hari kerja dan streaks logbook.
        </p>
        <div class="grid sm:grid-cols-3 gap-2.5">
          <div>
            <label class="field-label" for="leave-start">Mulai</label>
            <input id="leave-start" v-model="leaveForm.startDate" class="field" type="date" />
          </div>
          <div>
            <label class="field-label" for="leave-end">Selesai</label>
            <input id="leave-end" v-model="leaveForm.endDate" class="field" type="date" />
          </div>
          <div>
            <label class="field-label" for="leave-type">Jenis</label>
            <select id="leave-type" v-model="leaveForm.type" class="field">
              <option value="izin">Izin</option>
              <option value="sakit">Sakit</option>
              <option value="cuti">Cuti</option>
            </select>
          </div>
        </div>
        <label class="field-label mt-3 block" for="leave-reason">Alasan</label>
        <textarea id="leave-reason" v-model="leaveForm.reason" class="field" placeholder="Jelaskan alasan izin dan kesiapan tugas yang ditinggalkan..."></textarea>
        <p v-if="leaveError" class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-xl px-3 py-2 mt-2 mb-0">{{ leaveError }}</p>
        <p v-if="leaveNotice" class="text-xs font-bold text-[#1E1B18] bg-[#FFFFFF] border border-[#DFD1C2] rounded-xl px-3 py-2 mt-2 mb-0">{{ leaveNotice }}</p>
        <button class="btn btn-sm btn-primary mt-3" type="button" @click="submitLeave">Kirim Pengajuan →</button>

        <div class="mt-4 pt-3 border-t border-[#DFD1C2] space-y-2 max-h-64 overflow-y-auto pr-1">
          <p class="field-label m-0">Riwayat Pengajuan ({{ myLeaves.length }})</p>
          <article v-for="leave in myLeaves" :key="leave.id" class="rounded-[16px] bg-[#FFFFFF] border border-[#DFD1C2] p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="font-black text-xs text-[#1E1B18] m-0">
                {{ leave.type }} · {{ formatDateID(leave.startDate) }}
                <span v-if="leave.endDate !== leave.startDate">s.d. {{ formatDateID(leave.endDate) }}</span>
              </p>
              <span class="chip" :class="leave.status === 'Disetujui' ? 'chip-ink' : leave.status === 'Ditolak' ? 'chip-outline' : 'chip-accent'">
                {{ leave.status }}
              </span>
            </div>
            <p class="text-[11px] text-[#4A433C] leading-relaxed m-0 mt-1">{{ leave.reason }}</p>
            <p v-if="leave.reviewNote" class="text-[11px] font-semibold text-[#6E6257] m-0 mt-1">💬 {{ leave.reviewNote }}</p>
          </article>
          <p v-if="!myLeaves.length" class="text-xs text-[#6E6257] m-0">Belum ada pengajuan izin.</p>
        </div>
      </section>
    </div>

    <!-- TAB 6: DOKUMEN & SOP -->
    <section v-else-if="activeTab === 'dokumen'" id="dokumen" class="rise-in notebook-card notebook-card--static p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div>
          <span class="chip chip-accent">📂 DOKUMEN DARI PEMBIMBING</span>
          <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">Template Laporan, SOP &amp; Dokumen Referensi</h2>
        </div>
        <div class="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-full bg-[#EFE6DC] border border-[#DFD1C2] no-print">
          <button
            v-for="cat in (['Semua', ...DOCUMENT_CATEGORIES] as const)"
            :key="cat"
            type="button"
            class="tab-btn"
            :class="selectedDocCategory === cat ? 'tab-btn--active' : ''"
            @click="selectedDocCategory = cat"
          >
            {{ cat }}
          </button>
        </div>
      </div>

      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-stretch">
        <article
          v-for="doc in filteredDocuments"
          :key="doc.id"
          class="notebook-card notebook-card--flat bg-[#FFFFFF] p-4 flex flex-col justify-between h-full"
        >
          <div>
            <div class="flex flex-wrap items-center justify-between gap-1.5 mb-2">
              <div class="flex flex-wrap items-center gap-1">
                <span class="chip chip-ink">{{ doc.category }}</span>
                <span class="chip chip-accent">{{ doc.month === 'Semua' ? 'Semua' : `Bln ${doc.month}` }}</span>
              </div>
              <span class="text-[10px] font-semibold text-[#6E6257]">{{ formatDateID(doc.updatedAt.slice(0, 10)) }}</span>
            </div>

            <h3 class="font-black text-sm sm:text-base text-[#1E1B18] m-0">{{ doc.title }}</h3>
            <p v-if="doc.description" class="text-xs text-[#4A433C] leading-snug m-0 mt-1">{{ doc.description }}</p>

            <div v-if="expandedDocId === doc.id" class="mt-2.5 pt-2.5 border-t border-[#EAE0D5]">
              <img
                v-if="doc.file?.dataUrl && doc.file.mime.startsWith('image/')"
                :src="doc.file.dataUrl"
                :alt="doc.title"
                class="w-full max-h-44 object-contain rounded-xl border border-[#DFD1C2] bg-[#FAF7F2] mb-2"
              />
              <pre
                v-if="doc.content"
                class="m-0 rounded-xl bg-[#FAF7F2] border border-[#E2D4C5] p-2.5 text-[11.5px] text-[#1E1B18] whitespace-pre-wrap font-round leading-relaxed"
              >{{ doc.content }}</pre>
            </div>
          </div>

          <div class="mt-3 pt-2.5 border-t border-[#EAE0D5] no-print">
            <p class="text-[11px] font-semibold text-[#6E6257] m-0 mb-2 truncate">📄 {{ doc.fileName || 'Dokumen teks' }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-if="doc.content || (doc.file?.dataUrl && doc.file.mime.startsWith('image/'))"
                class="btn btn-sm btn-quiet"
                type="button"
                @click="expandedDocId = expandedDocId === doc.id ? null : doc.id"
              >
                {{ expandedDocId === doc.id ? 'Tutup' : 'Baca Isi' }}
              </button>
              <button
                v-if="doc.content"
                class="btn btn-sm btn-quiet"
                type="button"
                @click="copyDocumentContent(doc)"
              >
                {{ copiedDocId === doc.id ? '✓ Tersalin' : 'Salin' }}
              </button>
              <button class="btn btn-sm btn-secondary" type="button" @click="downloadDocument(doc)">⬇️ Unduh</button>
            </div>
          </div>
        </article>

        <p v-if="!filteredDocuments.length" class="text-sm text-[#4A433C] md:col-span-2 lg:col-span-3 m-0">
          Belum ada dokumen pada kategori ini.
        </p>
      </div>
    </section>

    <!-- TAB 7: INBOX NOTIFIKASI & PENGUMUMAN -->
    <div v-else-if="activeTab === 'notifikasi'" class="rise-in grid lg:grid-cols-12 gap-4 items-start">
      <section id="notifikasi" class="lg:col-span-7 notebook-card notebook-card--static p-4 sm:p-5 bg-[#F3ECE4]">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div class="flex items-center gap-2">
            <h2 class="font-black text-lg text-[#1E1B18] m-0">📥 Inbox Notifikasi</h2>
            <span class="chip chip-ink">{{ unreadCountForIntern }} baru</span>
          </div>
          <button class="btn btn-sm btn-quiet no-print" type="button" @click="store.markAllRead()">
            Tandai semua dibaca
          </button>
        </div>
        <div class="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
          <article
            v-for="n in notificationsForIntern"
            :key="n.id"
            class="notebook-card notebook-card--flat p-3.5"
            :class="n.type === 'revisi' ? 'bg-[#EFE6DC]' : 'bg-[#FAF7F2]'"
          >
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="chip" :class="n.type === 'revisi' ? 'chip-outline' : 'chip-accent'">
                  {{ NOTIFICATION_LABELS[n.type] }}
                </span>
                <p class="font-black text-sm text-[#1E1B18] m-0 mt-1.5">{{ n.title }}</p>
              </div>
              <span class="text-base">{{ isNotificationUnreadForRole(n, 'magang') ? '📩' : '✉️' }}</span>
            </div>
            <p class="text-xs text-[#4A433C] leading-relaxed mt-1 mb-2.5">{{ n.body }}</p>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-semibold text-[#6E6257]">{{ formatDateID(n.date.slice(0, 10)) }}</span>
              <button class="btn btn-sm btn-quiet no-print" type="button" @click="store.toggleNotification(n.id)">
                {{ n.read ? 'Tandai belum dibaca' : 'Tandai dibaca' }}
              </button>
            </div>
          </article>
        </div>
      </section>

      <section class="lg:col-span-5 notebook-card notebook-card--static p-4 sm:p-5 bg-[#EFE6DC]">
        <h2 class="font-black text-lg text-[#1E1B18] m-0 mb-3">📢 Pengumuman Tim</h2>
        <div class="space-y-2.5">
          <article v-for="a in announcements" :key="a.id" class="bg-[#FAF7F2] border border-[#DFD1C2] rounded-[16px] p-3.5">
            <p class="font-black text-sm text-[#1E1B18] m-0">{{ a.title }}</p>
            <p class="text-xs text-[#4A433C] leading-relaxed m-0 mt-1">{{ a.body }}</p>
            <p class="text-[10.5px] font-semibold text-[#6E6257] m-0 mt-1.5">{{ formatDateID(a.date.slice(0, 10)) }}</p>
          </article>
        </div>
      </section>
    </div>

    <DailyLogFormModal :open="showLogForm" :date="editingDate" @close="showLogForm = false" />
    <GuideCaptureModal
      :open="showCapture"
      :date="today"
      :default-kind="captureDefaultKind"
      @close="showCapture = false"
      @attach="(att) => { const res = store.addAttachment(today, att); if (res.ok) showCapture = false }"
    />
    <FinalLogbookModal
      :open="showFinalPdfModal"
      :profile="profile"
      :logs="store.state.value.logs"
      :today="today"
      @close="showFinalPdfModal = false"
      @print-request="printFinal"
    />
    </div>

    <FinalLogbookPrintSheet
      v-if="printTarget === 'logbook'"
      :profile="profile"
      :logs="printableLogs"
      :scope-label="printScopeLabel"
      :generated-date="today"
    />
    <PerformanceEvaluationPrintSheet
      v-else
      :mode="printTarget === 'eval-blank' ? 'blank' : 'filled'"
      :evaluation="printEvaluationTarget"
      :profile="profile"
      :generated-date="today"
    />
  </div>
</template>
