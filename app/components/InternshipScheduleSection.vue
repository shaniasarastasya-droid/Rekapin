<script setup lang="ts">
import {
  addDays,
  addMonthsISO,
  addWorkingDaysISO,
  computeScheduleStatus,
  formatCountdownID,
  formatDateID,
  toISO,
  type FinalReportStatus,
  type FinalReportSubmission,
  type PerformanceEvaluation,
  type Role,
} from '#shared/types/internship'
import { parseDocxBytes, type DocxBlock } from '~/utils/docxPreview'

const props = defineProps<{
  role: Role
}>()

const store = useRekapinStore()
const { profile, today, loggedCount, approvedCount, targetWorkingDays } = store
const { setTab } = useDashboardTab(props.role)

// SSR-safe reference date (hydrated to actual client date on mount)
const referenceDate = ref(today.value)
const realDateActive = ref(false)

// Schedule editor state
const editingSchedule = ref(false)
const scheduleSaving = ref(false)
const scheduleError = ref('')
const scheduleToast = ref('')

const schedForm = reactive({
  startDate: '',
  endDate: '',
  finalReportDeadline: '',
  evaluationDeadline: '',
  scheduleNotes: '',
})

// Final reports + cross-checked evaluation status from TiDB
const reports = ref<FinalReportSubmission[]>([])
const evaluations = ref<PerformanceEvaluation[]>([])
const internEvalSubmission = ref<PerformanceEvaluation | null>(null)
const loadingData = ref(false)
const reportError = ref('')

// Intern upload state
const replacingReport = ref(false)
const reportReading = ref(false)
const reportSaving = ref(false)
const reportFileInputRef = ref<HTMLInputElement | null>(null)
const reportForm = reactive({
  id: '',
  title: '',
  summary: '',
  fileName: '',
  mimeType: '',
  fileData: '',
  confirmed: false,
})

// Supervisor review state keyed by report ID
const reviewDrafts = reactive<Record<string, { status: FinalReportStatus; feedback: string }>>({})
const savingReviewId = ref('')

// Preview modal (PDF, Image, DOCX) + Delete confirmation modal
interface PreviewItem {
  title: string
  fileName: string
  mimeType: string
  viewUrl: string
  downloadUrl: string
}
const preview = ref<PreviewItem | null>(null)
const previewPanelRef = ref<HTMLElement | null>(null)
const previewDocxBlocks = ref<DocxBlock[] | null>(null)
const previewDocxLoading = ref(false)

const deleteTarget = ref<FinalReportSubmission | null>(null)
const deletePanelRef = ref<HTMLElement | null>(null)
const deleting = ref(false)

const scheduleStatus = computed(() => computeScheduleStatus(profile.value, referenceDate.value))
const latestReport = computed(() => reports.value[0] ?? null)

const evalReadiness = computed(() => {
  const finalEv = evaluations.value.find((e) => e.status === 'Final')
  const submittedEv =
    internEvalSubmission.value?.hasSubmittedDocument
      ? internEvalSubmission.value
      : evaluations.value.find((e) => e.hasSubmittedDocument)
  if (finalEv) {
    return {
      done: true,
      badge: `Final · ${finalEv.finalScore.toFixed(1)}`,
      detail: `${finalEv.predicate} — sudah disahkan pembimbing.`,
    }
  }
  if (submittedEv) {
    return {
      done: true,
      badge: 'Dokumen Diunggah ✓',
      detail: `${submittedEv.submittedFileName || 'Lembar bertanda tangan'} tersimpan di database.`,
    }
  }
  return {
    done: false,
    badge: 'Belum Diunggah',
    detail: 'Cetak template penilaian, minta tanda tangan instansi, lalu unggah di bagian Penilaian Kinerja.',
  }
})

const canSubmitReport = computed(
  () => Boolean(reportForm.title.trim() && reportForm.fileData && reportForm.confirmed) && !reportReading.value,
)

function flash(msg: string) {
  scheduleToast.value = msg
  if (import.meta.client) {
    window.setTimeout(() => {
      if (scheduleToast.value === msg) scheduleToast.value = ''
    }, 3400)
  }
}

function isPdfMime(mime: string, name: string) {
  return mime === 'application/pdf' || name.toLowerCase().endsWith('.pdf')
}

function isImageMime(mime: string, name: string) {
  return mime.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(name.toLowerCase())
}

function isDocxMime(mime: string, name: string) {
  return (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    name.toLowerCase().endsWith('.docx')
  )
}

function syncScheduleForm() {
  const end = profile.value.endDate
  schedForm.startDate = profile.value.startDate
  schedForm.endDate = end
  schedForm.finalReportDeadline = profile.value.finalReportDeadline || addDays(end, 7)
  schedForm.evaluationDeadline = profile.value.evaluationDeadline || addDays(end, 3)
  schedForm.scheduleNotes = profile.value.scheduleNotes ?? ''
}

function openScheduleEditor() {
  syncScheduleForm()
  scheduleError.value = ''
  editingSchedule.value = true
}

function applyPresetStartToday() {
  const start = toISO(new Date())
  const end = addMonthsISO(start, 3)
  schedForm.startDate = start
  schedForm.endDate = end
  schedForm.evaluationDeadline = addDays(end, 3)
  schedForm.finalReportDeadline = addDays(end, 7)
}

function applyPresetThreeMonths() {
  if (!schedForm.startDate) return
  const end = addMonthsISO(schedForm.startDate, 3)
  schedForm.endDate = end
  schedForm.evaluationDeadline = addDays(end, 3)
  schedForm.finalReportDeadline = addDays(end, 7)
}

function applyPresetSixtyWorkingDays() {
  if (!schedForm.startDate) return
  const end = addWorkingDaysISO(schedForm.startDate, 60)
  schedForm.endDate = end
  schedForm.evaluationDeadline = addDays(end, 3)
  schedForm.finalReportDeadline = addDays(end, 7)
}

async function submitSchedule() {
  scheduleError.value = ''
  if (!schedForm.startDate || !schedForm.endDate) {
    scheduleError.value = 'Tanggal mulai dan selesai magang wajib diisi.'
    return
  }
  if (schedForm.endDate < schedForm.startDate) {
    scheduleError.value = 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.'
    return
  }

  scheduleSaving.value = true
  try {
    const res = await store.saveSchedule({
      startDate: schedForm.startDate,
      endDate: schedForm.endDate,
      finalReportDeadline: schedForm.finalReportDeadline || addDays(schedForm.endDate, 7),
      evaluationDeadline: schedForm.evaluationDeadline || addDays(schedForm.endDate, 3),
      scheduleNotes: schedForm.scheduleNotes.trim(),
    })
    if (!res.ok) {
      scheduleError.value = res.error || 'Gagal menyimpan jadwal magang.'
      return
    }
    editingSchedule.value = false
    flash('Jadwal magang & tenggat akhir berhasil diperbarui dan tersimpan di TiDB Cloud.')
  } finally {
    scheduleSaving.value = false
  }
}

function syncReviewDrafts(list: FinalReportSubmission[]) {
  for (const r of list) {
    if (!reviewDrafts[r.id]) {
      reviewDrafts[r.id] = { status: r.status, feedback: r.supervisorFeedback }
    } else {
      reviewDrafts[r.id]!.status = r.status
      reviewDrafts[r.id]!.feedback = r.supervisorFeedback
    }
  }
}

async function loadFinalData() {
  loadingData.value = true
  reportError.value = ''
  try {
    const [repRes, evalRes] = await Promise.all([
      $fetch<{ ok: boolean; reports: FinalReportSubmission[] }>('/api/final-reports'),
      $fetch<{
        ok: boolean
        evaluations: PerformanceEvaluation[]
        internSubmission?: PerformanceEvaluation | null
      }>('/api/evaluations', { query: props.role === 'magang' ? { role: 'magang' } : {} }),
    ])
    reports.value = repRes.reports ?? []
    evaluations.value = evalRes.evaluations ?? []
    internEvalSubmission.value = evalRes.internSubmission ?? null
    syncReviewDrafts(reports.value)
  } catch {
    reportError.value = 'Gagal memuat status laporan akhir & penilaian kinerja dari TiDB.'
  } finally {
    loadingData.value = false
  }
}

function resetReportForm() {
  reportForm.id = ''
  reportForm.title = `Laporan Akhir Magang — ${profile.value.divisiPosisi.split('·')[0]?.trim() || 'Magang 3 Bulan'}`
  reportForm.summary = ''
  reportForm.fileName = ''
  reportForm.mimeType = ''
  reportForm.fileData = ''
  reportForm.confirmed = false
  reportReading.value = false
  if (reportFileInputRef.value) reportFileInputRef.value.value = ''
}

function startReplaceReport(item: FinalReportSubmission) {
  reportForm.id = item.id
  reportForm.title = item.title
  reportForm.summary = item.summary
  reportForm.fileName = ''
  reportForm.mimeType = ''
  reportForm.fileData = ''
  reportForm.confirmed = false
  replacingReport.value = true
  reportError.value = ''
}

function onReportFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  reportError.value = ''

  const lower = file.name.toLowerCase()
  if (!/\.(pdf|docx?|png|jpe?g|webp)$/i.test(lower)) {
    reportError.value = 'Format Laporan Akhir harus PDF, DOCX, JPG, atau PNG.'
    input.value = ''
    return
  }
  if (file.size > 6 * 1024 * 1024) {
    reportError.value = 'Ukuran berkas Laporan Akhir maksimal 6 MB.'
    input.value = ''
    return
  }

  reportReading.value = true
  reportForm.fileName = file.name
  reportForm.mimeType = file.type || (lower.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream')
  if (!reportForm.title.trim()) {
    reportForm.title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
  }

  const reader = new FileReader()
  reader.onload = () => {
    reportForm.fileData = String(reader.result ?? '')
    reportReading.value = false
  }
  reader.onerror = () => {
    reportReading.value = false
    reportError.value = 'Gagal membaca berkas Laporan Akhir.'
  }
  reader.readAsDataURL(file)
}

async function submitFinalReport() {
  reportError.value = ''
  if (!reportForm.title.trim()) {
    reportError.value = 'Judul Laporan Akhir wajib diisi.'
    return
  }
  if (!reportForm.fileData) {
    reportError.value = 'Unggah berkas Laporan Akhir (PDF, DOCX, JPG, atau PNG) terlebih dahulu.'
    return
  }
  if (!reportForm.confirmed) {
    reportError.value = 'Centang kotak konfirmasi penyerahan Laporan Akhir.'
    return
  }

  reportSaving.value = true
  try {
    const res = await $fetch<{ ok: boolean; report: FinalReportSubmission | null }>('/api/final-reports', {
      method: 'POST',
      body: {
        id: reportForm.id || latestReport.value?.id || '',
        internName: profile.value.namaLengkap,
        internNim: profile.value.nimInstansi,
        title: reportForm.title.trim(),
        summary: reportForm.summary.trim(),
        fileName: reportForm.fileName,
        mimeType: reportForm.mimeType,
        fileData: reportForm.fileData,
        confirmed: reportForm.confirmed,
      },
    })
    if (res.report) {
      const idx = reports.value.findIndex((r) => r.id === res.report!.id)
      if (idx >= 0) reports.value[idx] = res.report
      else reports.value = [res.report, ...reports.value]
      syncReviewDrafts(reports.value)
    }
    replacingReport.value = false
    resetReportForm()
    flash('Laporan Akhir Magang berhasil diserahkan dan tersimpan permanen di TiDB Cloud.')
  } catch (err: unknown) {
    const fetchErr = err as { data?: { statusMessage?: string }; message?: string }
    reportError.value = fetchErr?.data?.statusMessage || fetchErr?.message || 'Gagal menyerahkan Laporan Akhir.'
  } finally {
    reportSaving.value = false
  }
}

async function submitSupervisorReview(item: FinalReportSubmission) {
  const draft = reviewDrafts[item.id]
  if (!draft) return
  savingReviewId.value = item.id
  reportError.value = ''
  try {
    const res = await $fetch<{ ok: boolean; report: FinalReportSubmission | null }>(
      `/api/final-reports/${encodeURIComponent(item.id)}`,
      {
        method: 'PUT',
        body: {
          status: draft.status,
          supervisorFeedback: draft.feedback.trim(),
        },
      },
    )
    if (res.report) {
      const idx = reports.value.findIndex((r) => r.id === res.report!.id)
      if (idx >= 0) reports.value[idx] = res.report
      syncReviewDrafts(reports.value)
    }
    flash(`Status Laporan Akhir "${item.title}" diperbarui menjadi ${draft.status}.`)
  } catch {
    reportError.value = 'Gagal menyimpan review Laporan Akhir.'
  } finally {
    savingReviewId.value = ''
  }
}

async function confirmDeleteReport() {
  if (!deleteTarget.value) return
  deleting.value = true
  try {
    const id = deleteTarget.value.id
    await $fetch(`/api/final-reports/${encodeURIComponent(id)}`, { method: 'DELETE' })
    reports.value = reports.value.filter((r) => r.id !== id)
    deleteTarget.value = null
    replacingReport.value = false
    resetReportForm()
    flash('Berkas Laporan Akhir Magang berhasil dihapus dari database.')
  } catch {
    reportError.value = 'Gagal menghapus berkas Laporan Akhir.'
  } finally {
    deleting.value = false
  }
}

async function openPreview(item: FinalReportSubmission) {
  const viewUrl = `/api/final-reports/${encodeURIComponent(item.id)}/file`
  preview.value = {
    title: item.title,
    fileName: item.fileName,
    mimeType: item.mimeType,
    viewUrl,
    downloadUrl: `${viewUrl}?download=1`,
  }
  previewDocxBlocks.value = null
  previewDocxLoading.value = false
  if (isDocxMime(item.mimeType, item.fileName) && import.meta.client) {
    previewDocxLoading.value = true
    try {
      const buf = await fetch(viewUrl).then((r) => r.arrayBuffer())
      const parsed = await parseDocxBytes(new Uint8Array(buf))
      previewDocxBlocks.value = parsed?.blocks ?? null
    } catch {
      previewDocxBlocks.value = null
    } finally {
      previewDocxLoading.value = false
    }
  }
}

function reportStatusChip(status: FinalReportStatus): string {
  if (status === 'Disetujui') return 'chip-ink'
  if (status === 'Perlu Revisi') return 'chip-outline'
  return 'chip-accent'
}

useModalA11y(computed(() => !!preview.value), () => (preview.value = null), previewPanelRef)
useModalA11y(computed(() => !!deleteTarget.value), () => (deleteTarget.value = null), deletePanelRef)

onMounted(() => {
  referenceDate.value = toISO(new Date())
  realDateActive.value = true
  syncScheduleForm()
  resetReportForm()
  void loadFinalData()
})
</script>

<template>
  <section id="jadwal-magang" class="space-y-4">
    <!-- Toast & Errors -->
    <div
      v-if="scheduleToast"
      class="toast-pill rise-in rounded-full bg-[#1E1B18] text-[#FAF7F2] px-4 py-2 font-bold text-xs inline-flex items-center gap-2 no-print"
    >
      <span>✓</span>
      <span>{{ scheduleToast }}</span>
    </div>

    <!-- CARD A: Pengaturan Jadwal Magang & Countdown Tanggal Selesai -->
    <div class="rounded-[22px] bg-[#FAF7F2] border border-[#DFD1C2] shadow-[0_6px_18px_rgba(42,38,35,0.04)] p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-2.5 mb-3.5">
        <div>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="chip chip-ink">🗓️ JADWAL &amp; TENGGAT MAGANG</span>
            <span
              class="chip"
              :class="
                scheduleStatus.phase === 'selesai'
                  ? 'chip-ink'
                  : scheduleStatus.phase === 'mendekati-selesai'
                    ? 'chip-outline'
                    : 'chip-accent'
              "
            >
              {{ scheduleStatus.phaseLabel }}
            </span>
          </div>
          <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">
            Pelacakan Jadwal Selesai &amp; Agenda Penutupan
          </h2>
        </div>

        <div class="flex flex-wrap gap-1.5 no-print">
          <button
            class="btn btn-sm"
            :class="editingSchedule ? 'btn-quiet' : 'btn-primary'"
            type="button"
            @click="editingSchedule ? (editingSchedule = false) : openScheduleEditor()"
          >
            {{ editingSchedule ? '✕ Tutup Pengaturan' : '✏️ Atur Jadwal Magang' }}
          </button>
        </div>
      </div>

      <!-- Progress Bar Periode Magang -->
      <div class="rounded-[16px] bg-[#FFFFFF] border border-[#DFD1C2] px-4 py-3 mb-3">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
          <span class="font-black text-[#1E1B18]">
            Periode: {{ formatDateID(profile.startDate, true) }} — {{ formatDateID(profile.endDate, true) }}
          </span>
          <span class="font-bold text-[#5C534A] text-[11px]">
            {{ scheduleStatus.progressPercent }}% berjalan · {{ scheduleStatus.totalWorkingDays }} hari kerja
            <template v-if="realDateActive"> · Hari ini: {{ formatDateID(referenceDate) }}</template>
          </span>
        </div>
        <div class="h-2.5 rounded-full border border-[#DFD1C2] bg-[#EFE6DC] overflow-hidden">
          <div
            class="progress-fill h-full rounded-full bg-[#1E1B18] transition-all duration-500"
            :style="{ width: `${scheduleStatus.progressPercent}%` }"
          ></div>
        </div>
        <p v-if="profile.scheduleNotes" class="text-[11.5px] text-[#4A433C] m-0 mt-2 leading-snug">
          📌 <strong>Agenda Penutupan:</strong> {{ profile.scheduleNotes }}
        </p>
      </div>

      <!-- 4 Key Schedule Milestone Cards -->
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div class="rounded-[16px] bg-[#EDF4EF] border border-[#C5D9CC] p-3">
          <p class="m-0 text-[9.5px] font-extrabold tracking-wider text-[#2F4A39] uppercase">🌱 Mulai Magang</p>
          <p class="m-0 mt-1 font-black text-sm text-[#1E1B18]">{{ formatDateID(profile.startDate, true) }}</p>
          <p class="m-0 mt-0.5 text-[11px] font-semibold text-[#4A433C]">
            Durasi {{ scheduleStatus.totalCalendarDays }} hari kalender
          </p>
        </div>

        <div class="rounded-[16px] bg-[#FBF4E3] border border-[#E5D4A9] p-3">
          <p class="m-0 text-[9.5px] font-extrabold tracking-wider text-[#5B4720] uppercase">🏁 Tanggal Selesai</p>
          <p class="m-0 mt-1 font-black text-sm text-[#1E1B18]">{{ formatDateID(profile.endDate, true) }}</p>
          <p class="m-0 mt-0.5 text-[11px] font-bold text-[#5B4720]">
            {{
              scheduleStatus.remainingDays > 0
                ? formatCountdownID(scheduleStatus.remainingDays)
                : scheduleStatus.remainingDays === 0
                  ? 'Hari terakhir magang!'
                  : `Selesai ${Math.abs(scheduleStatus.remainingDays)} hari lalu`
            }}
          </p>
        </div>

        <div class="rounded-[16px] bg-[#EDF4F8] border border-[#C3D6E2] p-3">
          <p class="m-0 text-[9.5px] font-extrabold tracking-wider text-[#2E4A5E] uppercase">📘 Batas Laporan Akhir</p>
          <p class="m-0 mt-1 font-black text-sm text-[#1E1B18]">
            {{ formatDateID(scheduleStatus.finalReportDeadline, true) }}
          </p>
          <p class="m-0 mt-0.5 text-[11px] font-bold text-[#2E4A5E]">
            {{ latestReport ? 'Sudah diserahkan ✓' : formatCountdownID(scheduleStatus.finalReportDaysLeft) }}
          </p>
        </div>

        <div class="rounded-[16px] bg-[#FAF0E8] border border-[#E4C8B4] p-3">
          <p class="m-0 text-[9.5px] font-extrabold tracking-wider text-[#6B422E] uppercase">⭐ Batas Penilaian Kinerja</p>
          <p class="m-0 mt-1 font-black text-sm text-[#1E1B18]">
            {{ formatDateID(scheduleStatus.evaluationDeadline, true) }}
          </p>
          <p class="m-0 mt-0.5 text-[11px] font-bold text-[#6B422E]">
            {{ evalReadiness.done ? evalReadiness.badge : formatCountdownID(scheduleStatus.evaluationDaysLeft) }}
          </p>
        </div>
      </div>

      <!-- Collapsible Schedule Editor Form -->
      <div
        v-if="editingSchedule"
        class="mt-3.5 rounded-[18px] bg-[#F3ECE4] border border-[#DFD1C2] p-4 rise-in no-print"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <p class="font-black text-sm text-[#1E1B18] m-0">✏️ Pengaturan Jadwal &amp; Tenggat Magang</p>
          <div class="flex flex-wrap gap-1.5">
            <button class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px]" type="button" @click="applyPresetStartToday">
              ✨ Mulai Hari Ini (+3 Bln)
            </button>
            <button class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px]" type="button" @click="applyPresetThreeMonths">
              +3 Bulan
            </button>
            <button class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px]" type="button" @click="applyPresetSixtyWorkingDays">
              +60 Hari Kerja
            </button>
          </div>
        </div>

        <p
          v-if="scheduleError"
          class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-xl px-3 py-2 mb-3"
        >
          ⚠️ {{ scheduleError }}
        </p>

        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label class="field-label" for="sched-start">Tanggal Mulai Magang</label>
            <input id="sched-start" v-model="schedForm.startDate" type="date" class="field" />
          </div>
          <div>
            <label class="field-label" for="sched-end">Tanggal Selesai Magang</label>
            <input id="sched-end" v-model="schedForm.endDate" type="date" class="field" />
          </div>
          <div>
            <label class="field-label" for="sched-report-due">Tenggat Laporan Akhir</label>
            <input id="sched-report-due" v-model="schedForm.finalReportDeadline" type="date" class="field" />
          </div>
          <div>
            <label class="field-label" for="sched-eval-due">Tenggat Penilaian Kinerja</label>
            <input id="sched-eval-due" v-model="schedForm.evaluationDeadline" type="date" class="field" />
          </div>
        </div>

        <label class="field-label mt-3 block" for="sched-notes">Catatan Jadwal / Agenda Penutupan (opsional)</label>
        <input
          id="sched-notes"
          v-model="schedForm.scheduleNotes"
          class="field"
          placeholder="Contoh: Presentasi akhir tanggal 30 Maret, serah terima laporan akhir & lembar penilaian ke pembimbing."
        />

        <div class="flex flex-wrap justify-end gap-2 mt-3.5">
          <button class="btn btn-sm btn-quiet" type="button" @click="editingSchedule = false">Batal</button>
          <button class="btn btn-sm btn-primary" type="button" :disabled="scheduleSaving" @click="submitSchedule">
            {{ scheduleSaving ? 'Menyimpan ke TiDB…' : 'Simpan Jadwal Magang →' }}
          </button>
        </div>
      </div>
    </div>

    <!-- CARD B: Checklist Penyelesaian & Penyerahan Laporan Akhir Magang -->
    <div class="rounded-[22px] bg-[#FAF7F2] border border-[#DFD1C2] shadow-[0_6px_18px_rgba(42,38,35,0.04)] p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-2.5 mb-3.5">
        <div>
          <span class="chip chip-accent">📘 PENYERAHAN AKHIR MAGANG</span>
          <h3 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">
            {{ role === 'magang' ? 'Serahkan Laporan Akhir & Pantau Kelengkapan' : 'Verifikasi Laporan Akhir & Kelengkapan Pemagang' }}
          </h3>
        </div>
        <button class="btn btn-sm btn-quiet no-print" type="button" :disabled="loadingData" @click="loadFinalData">
          {{ loadingData ? 'Memuat…' : '↻ Perbarui Status' }}
        </button>
      </div>

      <!-- 3-Deliverable Readiness Strip -->
      <div class="grid md:grid-cols-3 gap-3 mb-4">
        <div class="rounded-[16px] bg-[#FFFFFF] border border-[#DFD1C2] p-3.5 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="font-black text-xs sm:text-sm text-[#1E1B18]">1. 📚 Logbook Harian</span>
              <span class="chip" :class="loggedCount >= targetWorkingDays && targetWorkingDays > 0 ? 'chip-ink' : 'chip-accent'">
                {{ loggedCount }}/{{ targetWorkingDays }} hari
              </span>
            </div>
            <p class="text-[11.5px] text-[#4A433C] m-0 leading-snug">
              {{ approvedCount }} catatan sudah disetujui pembimbing pada periode ini.
            </p>
          </div>
          <button
            type="button"
            class="text-left text-xs font-black text-[#1E1B18] bg-transparent border-0 p-0 cursor-pointer hover:underline mt-2 no-print"
            @click="setTab(role === 'magang' ? 'riwayat' : 'review-log')"
          >
            {{ role === 'magang' ? 'Buka Riwayat Logbook →' : 'Buka Antrian Review →' }}
          </button>
        </div>

        <div class="rounded-[16px] bg-[#FFFFFF] border border-[#DFD1C2] p-3.5 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="font-black text-xs sm:text-sm text-[#1E1B18]">2. 📘 Laporan Akhir</span>
              <span class="chip" :class="latestReport ? reportStatusChip(latestReport.status) : 'chip'">
                {{ latestReport ? latestReport.status : 'Belum Diserahkan' }}
              </span>
            </div>
            <p class="text-[11.5px] text-[#4A433C] m-0 leading-snug">
              {{
                latestReport
                  ? `${latestReport.fileName} (${formatDateID(latestReport.submittedAt.slice(0, 10))})`
                  : `Batas penyerahan: ${formatDateID(scheduleStatus.finalReportDeadline, true)}.`
              }}
            </p>
          </div>
          <span class="text-[11px] font-bold text-[#6E6257] mt-2">
            Tenggat: {{ formatDateID(scheduleStatus.finalReportDeadline) }}
          </span>
        </div>

        <div class="rounded-[16px] bg-[#FFFFFF] border border-[#DFD1C2] p-3.5 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-2 mb-1">
              <span class="font-black text-xs sm:text-sm text-[#1E1B18]">3. ⭐ Penilaian Kinerja</span>
              <span class="chip" :class="evalReadiness.done ? 'chip-ink' : 'chip'">
                {{ evalReadiness.badge }}
              </span>
            </div>
            <p class="text-[11.5px] text-[#4A433C] m-0 leading-snug">
              {{ evalReadiness.detail }}
            </p>
          </div>
          <button
            type="button"
            class="text-left text-xs font-black text-[#1E1B18] bg-transparent border-0 p-0 cursor-pointer hover:underline mt-2 no-print"
            @click="setTab('penilaian-kinerja')"
          >
            Buka Penilaian Kinerja →
          </button>
        </div>
      </div>

      <p
        v-if="reportError"
        class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border-2 border-[#CFC0AE] rounded-2xl px-4 py-3 mb-4"
      >
        ⚠️ {{ reportError }}
      </p>

      <!-- ROLE: MAGANG — Upload / Manage Final Report Submission -->
      <div v-if="role === 'magang'">
        <div
          v-if="latestReport && !replacingReport"
          class="rounded-[24px] bg-[#FFFFFF] border-2 border-[#DFD1C2] p-5"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 mb-2">
                <span class="chip" :class="reportStatusChip(latestReport.status)">{{ latestReport.status }}</span>
                <span class="text-xs font-semibold text-[#6E6257]">
                  Diserahkan {{ formatDateID(latestReport.submittedAt.slice(0, 10), true) }}
                </span>
              </div>
              <h4 class="font-black text-lg text-[#1E1B18] m-0">{{ latestReport.title }}</h4>
              <p v-if="latestReport.summary" class="text-xs sm:text-sm text-[#4A433C] m-0 mt-1 leading-relaxed">
                {{ latestReport.summary }}
              </p>
              <p class="text-xs font-bold text-[#3B332C] m-0 mt-2 break-all">
                📎 {{ latestReport.fileName }}
              </p>
            </div>

            <div class="flex flex-wrap gap-2 no-print">
              <button class="btn btn-sm btn-quiet" type="button" @click="openPreview(latestReport)">
                👁️ Lihat
              </button>
              <a
                class="btn btn-sm btn-secondary"
                :href="`/api/final-reports/${encodeURIComponent(latestReport.id)}/file?download=1`"
                download
              >
                ⬇️ Unduh
              </a>
              <button class="btn btn-sm btn-quiet" type="button" @click="startReplaceReport(latestReport)">
                🔄 Ganti Berkas
              </button>
              <button class="btn btn-sm btn-quiet" type="button" @click="deleteTarget = latestReport">
                🗑️ Hapus
              </button>
            </div>
          </div>

          <div
            v-if="latestReport.supervisorFeedback"
            class="mt-4 rounded-2xl bg-[#F3ECE4] border border-[#DFD1C2] p-3.5 text-xs text-[#1E1B18]"
          >
            <p class="font-black m-0 mb-1">💬 Catatan Pembimbing:</p>
            <p class="m-0 whitespace-pre-line leading-relaxed">{{ latestReport.supervisorFeedback }}</p>
          </div>
        </div>

        <!-- Upload Form for Intern -->
        <div v-else class="rounded-[24px] bg-[#FFFFFF] border border-[#DFD1C2] p-5 space-y-4">
          <div class="grid md:grid-cols-2 gap-4">
            <div>
              <label class="field-label" for="final-report-title">Judul Laporan Akhir Magang</label>
              <input
                id="final-report-title"
                v-model="reportForm.title"
                class="field"
                placeholder="Laporan Akhir Magang 3 Bulan — Divisi Produk Digital"
              />

              <label class="field-label mt-3 block" for="final-report-summary">Ringkasan / Catatan Penyerahan (opsional)</label>
              <textarea
                id="final-report-summary"
                v-model="reportForm.summary"
                class="field !min-h-[84px]"
                placeholder="Ringkasan capaian akhir, tautan repositori/lampiran, atau catatan untuk pembimbing..."
              ></textarea>
            </div>

            <div>
              <label class="field-label">Berkas Laporan Akhir (PDF, DOCX, JPG, atau PNG · maks. 6 MB)</label>
              <label class="dashed-drop block p-5 text-center cursor-pointer">
                <span class="text-3xl block">📘</span>
                <span class="font-black text-sm text-[#1E1B18] block mt-1.5">Pilih File Laporan Akhir</span>
                <span class="text-xs text-[#6E6257] block mt-0.5">Tersimpan permanen di database TiDB Cloud</span>
                <input
                  ref="reportFileInputRef"
                  type="file"
                  accept="application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.doc,.docx,image/jpeg,image/png,image/webp"
                  class="hidden"
                  @change="onReportFileChange"
                />
              </label>

              <div
                v-if="reportForm.fileName"
                class="mt-3 rounded-2xl bg-[#EFE6DC] border border-[#DFD1C2] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <span class="font-bold text-[#1E1B18] truncate">📎 {{ reportForm.fileName }}</span>
                <button
                  class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px]"
                  type="button"
                  @click="reportForm.fileName = ''; reportForm.fileData = ''; if (reportFileInputRef) reportFileInputRef.value = ''"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>

          <label class="flex items-start gap-2.5 rounded-2xl bg-[#F3ECE4] border border-[#DFD1C2] p-3.5 text-xs font-bold text-[#1E1B18] cursor-pointer">
            <button
              type="button"
              class="checkbox-box mt-0.5"
              :class="{ 'checkbox-box--done': reportForm.confirmed }"
              :aria-pressed="reportForm.confirmed"
              @click="reportForm.confirmed = !reportForm.confirmed"
            >
              {{ reportForm.confirmed ? '✓' : '' }}
            </button>
            <span class="leading-relaxed">
              Saya memastikan berkas ini adalah Laporan Akhir Magang versi final yang siap diperiksa pembimbing.
            </span>
          </label>

          <div class="flex flex-wrap items-center gap-2 no-print">
            <button
              class="btn btn-sm btn-primary"
              type="button"
              :disabled="!canSubmitReport || reportSaving"
              @click="submitFinalReport"
            >
              {{ reportSaving ? 'Menyerahkan…' : reportReading ? 'Memproses berkas…' : 'Serahkan Laporan Akhir →' }}
            </button>
            <button
              v-if="replacingReport"
              class="btn btn-sm btn-quiet"
              type="button"
              @click="replacingReport = false; resetReportForm()"
            >
              Batal Ganti
            </button>
          </div>
        </div>
      </div>

      <!-- ROLE: PEMBIMBING — Review Submitted Final Reports -->
      <div v-else>
        <div
          v-if="!reports.length"
          class="rounded-[22px] bg-[#FFFFFF] border border-[#DFD1C2] p-7 text-center"
        >
          <p class="font-black text-base text-[#1E1B18] m-0">Belum ada Laporan Akhir Magang yang diserahkan</p>
          <p class="text-xs text-[#6E6257] mt-1 mb-0">
            Setelah mahasiswa mengunggah berkas Laporan Akhir di halaman <code>/magang</code>, berkas akan langsung tampil di sini untuk diperiksa dan disetujui.
          </p>
        </div>

        <div v-else class="space-y-4">
          <article
            v-for="rep in reports"
            :key="rep.id"
            class="rounded-[24px] bg-[#FFFFFF] border-2 border-[#DFD1C2] p-5"
          >
            <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                  <span class="chip" :class="reportStatusChip(rep.status)">{{ rep.status }}</span>
                  <span class="text-xs font-semibold text-[#6E6257]">
                    Diserahkan {{ formatDateID(rep.submittedAt.slice(0, 10), true) }}
                  </span>
                </div>
                <h4 class="font-black text-lg text-[#1E1B18] m-0">{{ rep.title }}</h4>
                <p class="text-xs text-[#4A433C] m-0 mt-0.5">
                  {{ rep.internName }}<template v-if="rep.internNim"> · {{ rep.internNim }}</template>
                </p>
                <p v-if="rep.summary" class="text-xs text-[#2A2623] m-0 mt-2 leading-relaxed">
                  {{ rep.summary }}
                </p>
              </div>

              <div class="flex flex-wrap gap-1.5 no-print">
                <button class="btn btn-sm btn-quiet" type="button" @click="openPreview(rep)">
                  👁️ Lihat &amp; Periksa
                </button>
                <a
                  class="btn btn-sm btn-secondary"
                  :href="`/api/final-reports/${encodeURIComponent(rep.id)}/file?download=1`"
                  download
                >
                  ⬇️ Unduh
                </a>
                <button class="btn btn-sm btn-quiet" type="button" @click="deleteTarget = rep">
                  🗑️ Hapus
                </button>
              </div>
            </div>

            <!-- Inline Supervisor Review Panel -->
            <div v-if="reviewDrafts[rep.id]" class="rounded-2xl bg-[#F3ECE4] border border-[#DFD1C2] p-4 mt-3 no-print">
              <div class="grid md:grid-cols-12 gap-3 items-end">
                <div class="md:col-span-4">
                  <label class="field-label" :for="`rep-status-${rep.id}`">Keputusan Review</label>
                  <select :id="`rep-status-${rep.id}`" v-model="reviewDrafts[rep.id]!.status" class="field">
                    <option value="Menunggu Review">Menunggu Review</option>
                    <option value="Perlu Revisi">Perlu Revisi</option>
                    <option value="Disetujui">Disetujui ✓</option>
                  </select>
                </div>
                <div class="md:col-span-6">
                  <label class="field-label" :for="`rep-fb-${rep.id}`">Catatan / Feedback Pembimbing</label>
                  <input
                    :id="`rep-fb-${rep.id}`"
                    v-model="reviewDrafts[rep.id]!.feedback"
                    class="field"
                    placeholder="Contoh: Laporan akhir rapi dan lengkap, disetujui untuk pengumpulan akhir."
                  />
                </div>
                <div class="md:col-span-2">
                  <button
                    class="btn btn-sm btn-primary w-full"
                    type="button"
                    :disabled="savingReviewId === rep.id"
                    @click="submitSupervisorReview(rep)"
                  >
                    {{ savingReviewId === rep.id ? 'Menyimpan…' : 'Simpan' }}
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>

    <!-- Lightbox Pratinjau Laporan Akhir -->
    <ClientOnly>
      <Teleport to="body">
        <div
          v-if="preview"
          class="modal-backdrop modal-backdrop--top no-print"
          role="dialog"
          aria-modal="true"
          :aria-label="`Pratinjau ${preview.fileName}`"
          @click.self="preview = null"
        >
          <div ref="previewPanelRef" tabindex="-1" class="modal-panel modal-panel--wide rounded-[32px] bg-[#FAF7F2] border-2 border-[#DFD1C2] p-5 sm:p-6 rise-in">
            <div class="flex items-start justify-between gap-3 mb-4">
              <div class="min-w-0">
                <span class="chip chip-ink">📘 LAPORAN AKHIR MAGANG</span>
                <h3 class="font-black text-lg text-[#1E1B18] m-0 mt-1.5 break-all">{{ preview.title }}</h3>
                <p class="text-xs text-[#6E6257] m-0 mt-0.5 truncate">{{ preview.fileName }}</p>
              </div>
              <button class="btn btn-sm btn-quiet shrink-0" type="button" aria-label="Tutup" @click="preview = null">✕</button>
            </div>

            <div class="rounded-[24px] border-2 border-[#DFD1C2] bg-[#FFFFFF] p-3 mb-4 overflow-hidden">
              <iframe
                v-if="isPdfMime(preview.mimeType, preview.fileName)"
                :src="`${preview.viewUrl}#toolbar=1&navpanes=0&view=FitH`"
                :title="preview.fileName"
                class="w-full h-[64vh] rounded-2xl border-0 bg-[#FAF7F2]"
              />
              <img
                v-else-if="isImageMime(preview.mimeType, preview.fileName)"
                :src="preview.viewUrl"
                :alt="preview.fileName"
                class="w-full max-h-[65vh] object-contain rounded-2xl bg-[#FAF7F2]"
              />
              <div v-else-if="isDocxMime(preview.mimeType, preview.fileName)" class="max-h-[62vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] p-5">
                <p v-if="previewDocxLoading" class="text-center text-sm font-bold text-[#4A433C] py-10">Memuat pratinjau dokumen Word…</p>
                <div
                  v-else-if="previewDocxBlocks?.length"
                  class="mx-auto max-w-2xl rounded-[20px] bg-[#FFFFFF] border border-[#E2D4C5] p-6 space-y-2.5 text-sm text-[#1E1B18]"
                >
                  <template v-for="(block, idx) in previewDocxBlocks" :key="idx">
                    <h4 v-if="block.type === 'heading'" class="font-black text-base m-0">{{ block.runs.map((r) => r.text).join('') }}</h4>
                    <p v-else-if="block.type === 'list-item'" class="m-0 pl-3">• {{ block.runs.map((r) => r.text).join('') }}</p>
                    <div v-else-if="block.type === 'table'" class="overflow-x-auto">
                      <table class="w-full border-collapse text-xs">
                        <tbody>
                          <tr v-for="(row, rIdx) in block.rows" :key="rIdx">
                            <td v-for="(cell, cIdx) in row" :key="cIdx" class="border border-[#DFD1C2] px-2.5 py-1.5">{{ cell }}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <p v-else class="m-0 leading-relaxed">{{ block.runs.map((r) => r.text).join('') }}</p>
                  </template>
                </div>
                <p v-else class="text-center text-xs text-[#6E6257] py-8">Gunakan tombol Unduh di bawah untuk membuka dokumen Word.</p>
              </div>
              <div v-else class="py-10 text-center text-xs text-[#6E6257]">
                Pratinjau tidak tersedia. Gunakan tombol <strong>Unduh</strong> di bawah.
              </div>
            </div>

            <div class="flex flex-wrap justify-end gap-2">
              <a class="btn btn-sm btn-primary" :href="preview.downloadUrl" download>⬇️ Unduh Laporan Akhir</a>
              <button class="btn btn-sm btn-secondary" type="button" @click="preview = null">Tutup</button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- Delete Confirmation Modal -->
      <Teleport to="body">
        <div
          v-if="deleteTarget"
          class="modal-backdrop modal-backdrop--top no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-final-report-title"
          @click.self="deleteTarget = null"
        >
          <div ref="deletePanelRef" tabindex="-1" class="modal-panel !max-w-md rounded-[28px] bg-[#FAF7F2] border-2 border-[#DFD1C2] p-6 rise-in">
            <span class="chip chip-outline">Konfirmasi Hapus</span>
            <h3 id="del-final-report-title" class="font-black text-xl text-[#1E1B18] mt-3 mb-2">
              Hapus berkas Laporan Akhir ini?
            </h3>
            <p class="text-sm text-[#4A433C] m-0 leading-relaxed">
              <strong>{{ deleteTarget.title }}</strong> ({{ deleteTarget.fileName }}) akan dihapus permanen dari database TiDB Cloud.
            </p>
            <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-[#EAE0D5]">
              <button class="btn btn-sm btn-quiet" type="button" :disabled="deleting" @click="deleteTarget = null">Batal</button>
              <button class="btn btn-sm btn-primary" type="button" :disabled="deleting" @click="confirmDeleteReport">
                {{ deleting ? 'Menghapus…' : 'Ya, Hapus Permanen' }}
              </button>
            </div>
          </div>
        </div>
      </Teleport>
    </ClientOnly>
  </section>
</template>
