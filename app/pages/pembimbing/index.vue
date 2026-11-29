<script setup lang="ts">
import {
  DOCUMENT_CATEGORIES,
  MONTH_INFO,
  formatDateID,
  type Attachment,
  type DailyGuide,
  type DailyLog,
  type DocumentCategory,
  type DocumentMonthScope,
  type GuideFile,
  type InternshipMonth,
  type LogStatus,
  type NotificationTarget,
  type NotificationType,
  type PerformanceEvaluation,
  type ReferenceDocument,
} from '#shared/types/internship'
import { buildFinalLogbookPdf, prepareLogbookPdfImages } from '~/utils/logbookPdf'
import { buildEvaluationPdf } from '~/utils/evaluationPdf'
import { makePdfFilename } from '~/utils/printHelper'

definePageMeta({ layout: 'dashboard' })

const store = useRekapinStore()
const router = useRouter()
const { activeTab } = useDashboardTab('pembimbing')
const {
  session,
  profile,
  today,
  submittedCount,
  revisionCount,
  reviewCount,
  approvedCount,
  targetWorkingDays,
  currentMonth,
  guides,
  documents,
  storageWarning,
} = store

const selectedMonth = ref<'Semua' | InternshipMonth>('Semua')
const selectedStatus = ref<'Semua' | LogStatus>('Semua')
const selectedDocCategory = ref<'Semua' | DocumentCategory>('Semua')
const selectedLog = ref<DailyLog | null>(null)
const showFinalPdfModal = ref(false)
const printTarget = ref<'logbook' | 'eval-blank' | 'eval-filled'>('logbook')
const printEvaluationTarget = ref<PerformanceEvaluation | null>(null)
const printLogsOverride = ref<DailyLog[] | null>(null)
const printScopeLabel = ref('Semua Bulan (Bulan 1-3) · Semua Status')
const previewDocId = ref<string | null>(null)
const confirmDeleteDocId = ref<string | null>(null)
const confirmDeleteGuideId = ref<string | null>(null)
const docFileInput = ref<HTMLInputElement | null>(null)
const toast = ref('')
const months = [1, 2, 3] as InternshipMonth[]
const statuses: LogStatus[] = ['Draft', 'Menunggu Review', 'Perlu Revisi', 'Disetujui']

const guideForm = reactive({
  id: '',
  month: 1 as InternshipMonth,
  scope: 'global' as DailyGuide['scope'],
  scopeValue: '',
  title: '',
  instructions: '',
  checklistText: '',
  attachmentName: '',
  guideFile: null as GuideFile | null,
  guideFileError: '',
})

const docForm = reactive({
  id: '',
  title: '',
  category: 'Template' as DocumentCategory,
  month: 'Semua' as DocumentMonthScope,
  description: '',
  content: '',
  fileName: '',
  file: null as GuideFile | null,
  fileError: '',
})

const notifForm = reactive({
  type: 'revisi' as NotificationType,
  title: 'Revisi Catatan & Bukti',
  body: '',
  targetType: 'all' as NotificationTarget['type'],
  targetValue: '',
})

const annForm = reactive({ title: '', body: '' })

const selectedLeaveId = ref<string | null>(null)
const leaveReviewNote = ref('')
const leaveReviewError = ref('')
const allLeaveRequests = computed(() => [...store.leaveRequests.value].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))

function openLeaveReview(id: string) {
  selectedLeaveId.value = id
  leaveReviewNote.value = ''
  leaveReviewError.value = ''
}

function decideLeave(status: 'Disetujui' | 'Ditolak') {
  if (!selectedLeaveId.value) return
  const result = store.reviewLeave(selectedLeaveId.value, status, leaveReviewNote.value)
  if (!result.ok) {
    leaveReviewError.value = result.error ?? 'Keputusan belum bisa disimpan.'
    return
  }
  flash(`Pengajuan izin ${status.toLowerCase()}.`)
  selectedLeaveId.value = null
  leaveReviewNote.value = ''
  leaveReviewError.value = ''
}

onMounted(() => {
  store.hydrate()
  if (store.session.value?.role !== 'pembimbing') router.replace('/login?role=pembimbing')
})

const filteredLogs = computed(() =>
  [...store.state.value.logs]
    .filter((l) => (selectedMonth.value === 'Semua' || l.month === selectedMonth.value) && (selectedStatus.value === 'Semua' || l.status === selectedStatus.value))
    .sort((a, b) => b.date.localeCompare(a.date)),
)

const filteredDocuments = computed(() =>
  documents.value.filter((d) => selectedDocCategory.value === 'Semua' || d.category === selectedDocCategory.value),
)

const printableLogs = computed(() => printLogsOverride.value ?? filteredLogs.value)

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

async function printFinal(payload: { logs: DailyLog[]; scopeLabel: string }) {
  if (!import.meta.client) return
  printTarget.value = 'logbook'
  printLogsOverride.value = payload.logs
  printScopeLabel.value = payload.scopeLabel
  showFinalPdfModal.value = false

  const imageMap = await prepareLogbookPdfImages(payload.logs)
  const pdfBytes = buildFinalLogbookPdf({
    profile: profile.value,
    logs: payload.logs,
    scopeLabel: payload.scopeLabel,
    generatedDate: today.value,
    imageMap,
  })
  openPdfFromBytes(pdfBytes, {
    title: 'Logbook Harian Final Magang',
    subtitle: `${payload.scopeLabel} · ${payload.logs.length} catatan`,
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
    title: `Hasil Penilaian Kinerja — ${evaluation.internName}`,
    subtitle: `Nilai Akhir ${evaluation.finalScore.toFixed(1)} (${evaluation.predicate}) · ${evaluation.periodLabel}`,
    filename: makePdfFilename('Rekapin-Penilaian-Kinerja', evaluation.internName, today.value),
    onPrint: runCleanSheetPrint,
  })
}

const milestonePercent = computed(() => Math.round((approvedCount.value / Math.max(1, targetWorkingDays.value)) * 100))
const statusChip: Record<LogStatus, string> = {
  Draft: 'chip',
  'Menunggu Review': 'chip-accent',
  'Perlu Revisi': 'chip-outline',
  Disetujui: 'chip-ink',
}

function flash(message: string) {
  toast.value = message
  if (import.meta.client) window.setTimeout(() => (toast.value = ''), 2800)
}

function openReview(log: DailyLog) {
  selectedLog.value = log
}

// --- CRUD Dokumen Template, SOP & Referensi ---
function resetDocForm() {
  Object.assign(docForm, {
    id: '',
    title: '',
    category: 'Template' as DocumentCategory,
    month: 'Semua' as DocumentMonthScope,
    description: '',
    content: '',
    fileName: '',
    file: null,
    fileError: '',
  })
  if (docFileInput.value) docFileInput.value.value = ''
}

function editDocument(doc: ReferenceDocument) {
  Object.assign(docForm, {
    id: doc.id,
    title: doc.title,
    category: doc.category,
    month: doc.month,
    description: doc.description,
    content: doc.content,
    fileName: doc.fileName,
    file: doc.file ?? null,
    fileError: '',
  })
  if (docFileInput.value) docFileInput.value.value = ''
  confirmDeleteDocId.value = null
  flash(`Mengubah dokumen: ${doc.title}`)
}

function onDocFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  docForm.fileError = ''
  docForm.file = null

  if (file.size > 1.5 * 1024 * 1024) {
    docForm.fileError = 'Ukuran berkas maksimal 1,5 MB agar tetap muat di penyimpanan demo.'
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    const raw = String(reader.result ?? '')
    if (file.type.startsWith('image/')) {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, 1024 / img.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          docForm.file = { name: file.name, mime: 'image/jpeg', dataUrl: canvas.toDataURL('image/jpeg', 0.8) }
          if (!docForm.fileName.trim()) docForm.fileName = file.name
        }
      }
      img.src = raw
    } else {
      docForm.file = { name: file.name, mime: file.type || 'application/octet-stream', dataUrl: raw }
      if (!docForm.fileName.trim()) docForm.fileName = file.name
    }
  }
  reader.readAsDataURL(file)
}

function clearDocFile() {
  docForm.file = null
  docForm.fileError = ''
  if (docFileInput.value) docFileInput.value.value = ''
}

function submitDocument() {
  if (!docForm.title.trim()) {
    flash('Judul dokumen wajib diisi.')
    return
  }
  if (!docForm.description.trim() && !docForm.content.trim() && !docForm.file) {
    flash('Isi deskripsi, konten dokumen, atau unggah berkas terlebih dahulu.')
    return
  }

  const isUpdate = !!docForm.id
  const payload: ReferenceDocument = {
    id: docForm.id || `doc-${Date.now()}`,
    title: docForm.title.trim(),
    category: docForm.category,
    month: docForm.month,
    description: docForm.description.trim(),
    content: docForm.content.trim(),
    fileName: docForm.fileName.trim() || docForm.file?.name || `${docForm.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`,
    file: docForm.file,
    updatedAt: new Date().toISOString(),
  }

  store.saveDocument(payload)
  resetDocForm()
  flash(isUpdate ? 'Dokumen berhasil diperbarui dan langsung tersedia untuk pemagang.' : 'Dokumen baru berhasil ditambahkan untuk pemagang.')
}

function removeDocument(id: string) {
  store.deleteDocument(id)
  if (docForm.id === id) resetDocForm()
  if (previewDocId.value === id) previewDocId.value = null
  confirmDeleteDocId.value = null
  flash('Dokumen telah dihapus.')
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

// --- CRUD Panduan Harian ---
function editGuide(guide: DailyGuide) {
  Object.assign(guideForm, {
    id: guide.id,
    month: guide.month,
    scope: guide.scope,
    scopeValue: guide.scopeValue,
    title: guide.title,
    instructions: guide.instructions,
    checklistText: guide.checklist.map((c) => c.label).join('\n'),
    attachmentName: guide.attachmentName,
    guideFile: guide.guideFile ?? null,
    guideFileError: '',
  })
  confirmDeleteGuideId.value = null
  flash(`Mengubah panduan: ${guide.title}`)
}

function resetGuideForm() {
  Object.assign(guideForm, {
    id: '',
    month: 1 as InternshipMonth,
    scope: 'global' as DailyGuide['scope'],
    scopeValue: '',
    title: '',
    instructions: '',
    checklistText: '',
    attachmentName: '',
    guideFile: null,
    guideFileError: '',
  })
}

function removeGuide(id: string) {
  store.deleteGuide(id)
  if (guideForm.id === id) resetGuideForm()
  confirmDeleteGuideId.value = null
  flash('Panduan harian berhasil dihapus.')
}

function onGuideFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  guideForm.guideFileError = ''
  guideForm.guideFile = null
  if (file.size > 1.5 * 1024 * 1024) {
    guideForm.guideFileError = 'Berkas panduan maksimal 1,5 MB agar tetap muat di penyimpanan demo.'
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const raw = String(reader.result ?? '')
    if (file.type.startsWith('image/')) {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, 1024 / img.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          guideForm.guideFile = { name: file.name, mime: 'image/jpeg', dataUrl: canvas.toDataURL('image/jpeg', 0.8) }
        }
      }
      img.src = raw
    } else {
      guideForm.guideFile = { name: file.name, mime: 'application/pdf', dataUrl: raw }
    }
  }
  reader.readAsDataURL(file)
}

function downloadGuideFile(guide: DailyGuide) {
  if (!guide.guideFile?.dataUrl) {
    flash('Panduan ini tidak memiliki berkas yang bisa diunduh.')
    return
  }
  const a = document.createElement('a')
  a.href = guide.guideFile.dataUrl
  a.download = guide.guideFile.name
  a.click()
}

function publishGuide() {
  if (!guideForm.title.trim()) {
    flash('Judul panduan wajib diisi.')
    return
  }
  const checklist = guideForm.checklistText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((label, i) => ({ id: `${Date.now()}-${i}`, label, done: false }))
  const guide: DailyGuide = {
    id: guideForm.id || `guide-${Date.now()}`,
    month: guideForm.month,
    scope: guideForm.scope,
    scopeValue: guideForm.scopeValue || (guideForm.scope === 'global' ? 'Semua divisi' : ''),
    title: guideForm.title.trim(),
    instructions: guideForm.instructions.trim(),
    checklist,
    attachmentName: guideForm.attachmentName.trim() || guideForm.guideFile?.name || '',
    guideFile: guideForm.guideFile,
    updatedAt: new Date().toISOString(),
  }
  store.publishGuide(guide)
  resetGuideForm()
  flash('Panduan harian berhasil dipublikasikan! 🎉')
}

function setNotifType(type: NotificationType) {
  notifForm.type = type
  notifForm.title = type === 'revisi' ? 'Revisi Catatan & Bukti' : 'Jadwal Briefing & Evaluasi'
}

function sendNotif() {
  if (!notifForm.body.trim()) {
    flash('Isi pesan notifikasi dulu ya.')
    return
  }
  if (notifForm.targetType !== 'all' && !notifForm.targetValue.trim()) {
    flash('Pilih mahasiswa/divisi tujuan atau ubah menjadi "Semua magang".')
    return
  }
  const target: NotificationTarget =
    notifForm.targetType === 'all'
      ? { type: 'all' }
      : { type: notifForm.targetType, value: notifForm.targetValue.trim() }
  store.sendNotification({ type: notifForm.type, title: notifForm.title, body: notifForm.body.trim(), target })
  notifForm.body = ''
  notifForm.targetValue = ''
  flash('Notifikasi terkirim ke inbox mahasiswa magang! 📨')
}

function sendAnnouncement() {
  if (!annForm.title.trim() || !annForm.body.trim()) {
    flash('Judul dan isi pengumuman wajib diisi.')
    return
  }
  store.publishAnnouncement({ title: annForm.title.trim(), body: annForm.body.trim() })
  annForm.title = ''
  annForm.body = ''
  flash('Pengumuman berhasil diterbitkan! 📢')
}

function previewAttachment(att: Attachment): string {
  return att.dataUrl || ''
}
</script>

<template>
  <div v-if="session?.role === 'pembimbing'">
    <div class="screen-only">
    <!-- Compact Top Summary + Inline KPI Strip -->
    <div
      class="rounded-[22px] bg-[#FAF7F2] border border-[#E2D4C5] shadow-[0_6px_18px_rgba(42,38,35,0.04)] px-4 py-3.5 sm:px-5 mb-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
        <div>
          <div class="flex flex-wrap items-center gap-1.5">
            <h1 class="font-black text-xl sm:text-2xl text-[#1E1B18] m-0 leading-tight">
              Halo, {{ profile.namaPembimbing }}! 🌟
            </h1>
            <span class="chip chip-accent">📋 PEMBIMBING</span>
          </div>
          <p class="m-0 text-xs text-[#4A433C] mt-0.5">
            Pantau progres, review logbook, kelola jadwal &amp; penilaian, serta terbitkan panduan.
          </p>
        </div>

        <!-- Inline Compact KPI Pills -->
        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          <div class="rounded-xl bg-[#F3ECE4] border border-[#DFD1C2] px-2.5 py-1 flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-[#6E6257]">SUBMIT</span>
            <strong class="text-[#1E1B18]">{{ submittedCount }}/{{ targetWorkingDays }}</strong>
          </div>
          <div class="rounded-xl bg-[#EFE6DC] border border-[#DFD1C2] px-2.5 py-1 flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-[#6E6257]">TINDAKAN</span>
            <strong class="text-[#1E1B18]">{{ revisionCount + reviewCount }}</strong>
          </div>
          <div class="rounded-xl bg-[#F3ECE4] border border-[#DFD1C2] px-2.5 py-1 flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-[#6E6257]">DOKUMEN</span>
            <strong class="text-[#1E1B18]">{{ documents.length }}</strong>
          </div>
          <div class="rounded-xl bg-[#EFE6DC] border border-[#DFD1C2] px-2.5 py-1 flex items-center gap-1.5">
            <span class="text-[10px] font-bold text-[#6E6257]">{{ MONTH_INFO[currentMonth].label.toUpperCase() }}</span>
            <strong class="text-[#1E1B18]">{{ milestonePercent }}%</strong>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 no-print">
        <button class="btn btn-sm btn-primary" type="button" @click="showFinalPdfModal = true">
          📄 Cetak &amp; PDF Final
        </button>
        <button class="btn btn-sm btn-secondary" type="button" @click="store.resetDemo()">↺ Reset</button>
      </div>
    </div>

    <div
      v-if="storageWarning"
      class="rounded-[18px] bg-[#EFE6DC] border border-[#CFC0AE] px-4 py-2.5 mb-3 text-xs font-bold text-[#1E1B18] no-print"
    >
      ⚠️ {{ storageWarning }}
    </div>
    <div
      v-if="toast"
      class="toast-pill rise-in rounded-full bg-[#1E1B18] text-[#FAF7F2] px-4 py-2 mb-3 font-bold text-xs inline-flex items-center gap-2 no-print"
    >
      <span>✓</span>
      <span>{{ toast }}</span>
    </div>

    <!-- TAB 1: REVIEW LOGBOOK -->
    <section v-if="activeTab === 'review-log'" id="review-log" class="rise-in notebook-card notebook-card--static p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div class="flex flex-wrap items-center gap-2">
          <span class="chip chip-accent">🔍 ANTRIAN REVIEW</span>
          <h2 class="font-black text-base sm:text-lg text-[#1E1B18] m-0">Catatan Harian Magang ({{ filteredLogs.length }})</h2>
        </div>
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
        </div>
      </div>

      <div class="grid md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[640px] overflow-y-auto pr-1">
        <article
          v-for="log in filteredLogs"
          :key="log.id"
          class="notebook-card notebook-card--flat bg-[#FFFFFF] p-3.5 flex flex-col justify-between"
        >
          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <p class="font-black text-xs sm:text-sm text-[#1E1B18] m-0">{{ formatDateID(log.date, true) }}</p>
              <span class="chip" :class="statusChip[log.status]">{{ log.status }}</span>
            </div>
            <p class="text-xs text-[#2A2623] leading-snug m-0 line-clamp-2">{{ log.aktivitas || 'Belum ada aktivitas.' }}</p>
            <div class="flex flex-wrap items-center gap-1.5 mt-2">
              <button
                v-for="att in log.attachments.filter((a) => a.dataUrl && a.mime.startsWith('image/')).slice(0, 3)"
                :key="att.id"
                type="button"
                class="p-0 border-0 bg-transparent cursor-pointer"
                :title="`Tinjau ${att.name}`"
                @click="openReview(log)"
              >
                <img
                  :src="previewAttachment(att)"
                  :alt="att.name"
                  class="w-9 h-9 object-cover rounded-lg border border-[#DFD1C2] transition-transform hover:scale-105"
                />
              </button>
              <span v-if="log.attachments.some((a) => a.kind === 'bukti')" class="chip chip-ink">Bertanda Tangan ✓</span>
              <span v-else class="chip">✍️ 0 berkas</span>
              <span v-if="log.attachments.some((a) => a.kind === 'pendukung')" class="chip chip-accent">
                📄 {{ log.attachments.filter((a) => a.kind === 'pendukung').length }}
              </span>
            </div>
          </div>
          <div class="mt-2.5 pt-2 border-t border-[#EAE0D5]">
            <button class="btn btn-sm btn-primary no-print" type="button" @click="openReview(log)">
              🔍 Tinjau &amp; Feedback
            </button>
          </div>
        </article>
        <p v-if="!filteredLogs.length" class="text-sm text-[#4A433C]">Tidak ada logbook yang cocok dengan filter.</p>
      </div>
    </section>

    <!-- TAB 2: PERSETUJUAN IZIN -->
    <section v-else-if="activeTab === 'persetujuan-izin'" id="persetujuan-izin" class="rise-in notebook-card notebook-card--static p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div class="flex flex-wrap items-center gap-2">
          <span class="chip chip-accent">📝 PERSETUJUAN IZIN</span>
          <h2 class="font-black text-base sm:text-lg text-[#1E1B18] m-0">Pengajuan Mahasiswa ({{ allLeaveRequests.length }})</h2>
        </div>
        <span class="chip chip-ink">{{ store.pendingLeaves.value.length }} menunggu</span>
      </div>
      <div class="grid lg:grid-cols-2 gap-3.5">
        <article
          v-for="leave in allLeaveRequests"
          :key="leave.id"
          class="notebook-card notebook-card--flat bg-[#FFFFFF] p-4"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-black text-sm text-[#1E1B18] m-0">
              {{ leave.type }} · {{ formatDateID(leave.startDate) }}
              <span v-if="leave.endDate !== leave.startDate">s.d. {{ formatDateID(leave.endDate) }}</span>
            </p>
            <span class="chip" :class="leave.status === 'Disetujui' ? 'chip-ink' : leave.status === 'Ditolak' ? 'chip-outline' : 'chip-accent'">
              {{ leave.status }}
            </span>
          </div>
          <p class="text-xs text-[#2A2623] leading-relaxed m-0 mt-2">{{ leave.reason }}</p>
          <p v-if="leave.reviewNote" class="text-[11px] font-semibold text-[#6E6257] m-0 mt-1.5">💬 {{ leave.reviewNote }}</p>
          <div v-if="leave.status === 'Diajukan'" class="mt-3 pt-3 border-t border-[#EAE0D5] no-print">
            <template v-if="selectedLeaveId === leave.id">
              <label class="field-label" :for="`leave-note-${leave.id}`">Catatan keputusan (wajib untuk menolak)</label>
              <textarea :id="`leave-note-${leave.id}`" v-model="leaveReviewNote" class="field !py-2" placeholder="Tulis catatan untuk mahasiswa..."></textarea>
              <p v-if="leaveReviewError" class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-xl px-3 py-2 mt-2 mb-0">{{ leaveReviewError }}</p>
              <div class="flex flex-wrap gap-2 mt-2">
                <button class="btn btn-sm btn-primary" type="button" @click="decideLeave('Disetujui')">✅ Setujui</button>
                <button class="btn btn-sm btn-secondary" type="button" @click="decideLeave('Ditolak')">↩️ Tolak</button>
                <button class="btn btn-sm btn-quiet" type="button" @click="selectedLeaveId = null">Batal</button>
              </div>
            </template>
            <button v-else class="btn btn-sm btn-primary" type="button" @click="openLeaveReview(leave.id)">Tinjau Pengajuan →</button>
          </div>
        </article>
        <p v-if="!allLeaveRequests.length" class="text-sm text-[#4A433C] m-0">Belum ada pengajuan izin.</p>
      </div>
    </section>

    <!-- TAB 3: JADWAL & LAPORAN AKHIR -->
    <div v-else-if="activeTab === 'jadwal-magang'" class="rise-in">
      <InternshipScheduleSection role="pembimbing" />
    </div>

    <!-- TAB 3: PENILAIAN KINERJA -->
    <div v-else-if="activeTab === 'penilaian-kinerja'" class="rise-in">
      <SupervisorEvaluationSection
        :profile="profile"
        @print-blank="printEvaluationBlank"
        @print-filled="printEvaluationFilled"
      />
    </div>

    <!-- TAB 4: KELOLA DOKUMEN & SOP -->
    <section v-else-if="activeTab === 'kelola-dokumen'" id="kelola-dokumen" class="rise-in notebook-card notebook-card--static p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div>
          <span class="chip chip-accent">📂 DOKUMEN LAPORAN HARIAN</span>
          <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">Kelola Dokumen Template, SOP &amp; Referensi</h2>
        </div>
        <span class="chip chip-ink">{{ documents.length }} dokumen aktif</span>
      </div>

      <div class="grid lg:grid-cols-12 gap-4 items-start">
        <!-- Form Create / Edit Dokumen -->
        <div class="lg:col-span-5 rounded-[20px] bg-[#F3ECE4] border border-[#DFD1C2] p-4">
          <div class="flex items-center justify-between gap-2 mb-3">
            <p class="font-black text-sm text-[#1E1B18] m-0">
              {{ docForm.id ? '✏️ Edit Dokumen' : '➕ Tambah Dokumen Baru' }}
            </p>
            <span v-if="docForm.id" class="chip chip-ink">Mode Edit</span>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="field-label" for="doc-category">Kategori</label>
              <select id="doc-category" v-model="docForm.category" class="field">
                <option v-for="cat in DOCUMENT_CATEGORIES" :key="cat" :value="cat">{{ cat }}</option>
              </select>
            </div>
            <div>
              <label class="field-label" for="doc-month">Berlaku untuk</label>
              <select id="doc-month" v-model="docForm.month" class="field">
                <option value="Semua">Semua Bulan</option>
                <option v-for="m in months" :key="m" :value="m">{{ MONTH_INFO[m].label }}</option>
              </select>
            </div>
          </div>

          <label class="field-label mt-2.5 block" for="doc-title">Judul dokumen</label>
          <input id="doc-title" v-model="docForm.title" class="field" placeholder="Contoh: Template Laporan Harian / SOP" />

          <label class="field-label mt-2.5 block" for="doc-desc">Deskripsi singkat</label>
          <input id="doc-desc" v-model="docForm.description" class="field" placeholder="Kapan dan bagaimana pemagang menggunakan dokumen ini" />

          <label class="field-label mt-2.5 block" for="doc-content">Isi template / poin SOP (opsional)</label>
          <textarea
            id="doc-content"
            v-model="docForm.content"
            class="field !min-h-[90px]"
            placeholder="Tulis struktur template atau langkah SOP..."
          ></textarea>

          <div class="grid sm:grid-cols-2 gap-2.5 mt-2.5">
            <div>
              <label class="field-label" for="doc-filename">Nama berkas tampilan</label>
              <input id="doc-filename" v-model="docForm.fileName" class="field" placeholder="SOP-Logbook.pdf" />
            </div>
            <div>
              <label class="field-label" for="doc-file">Unggah berkas (maks. 1,5 MB)</label>
              <input
                id="doc-file"
                ref="docFileInput"
                class="field !py-1.5"
                type="file"
                accept="application/pdf,image/png,image/jpeg,text/plain,.doc,.docx"
                @change="onDocFileChange"
              />
            </div>
          </div>
          <p v-if="docForm.fileError" class="text-xs font-bold text-[#1E1B18] mt-1.5">{{ docForm.fileError }}</p>
          <div v-if="docForm.file" class="flex flex-wrap items-center gap-2 mt-2">
            <span class="chip chip-accent">📎 {{ docForm.file.name }}</span>
            <button class="btn btn-sm btn-quiet" type="button" @click="clearDocFile">Hapus</button>
          </div>

          <div class="flex flex-wrap gap-2 mt-3.5">
            <button class="btn btn-sm btn-primary" type="button" @click="submitDocument">
              {{ docForm.id ? 'Simpan Perubahan' : 'Simpan Dokumen' }} →
            </button>
            <button class="btn btn-sm btn-quiet" type="button" @click="resetDocForm">
              {{ docForm.id ? 'Batal Edit' : 'Bersihkan' }}
            </button>
          </div>
        </div>

        <!-- Daftar Dokumen -->
        <div class="lg:col-span-7">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div class="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-full bg-[#EFE6DC] border border-[#DFD1C2]">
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
            <span class="text-xs font-semibold text-[#6E6257]">{{ filteredDocuments.length }} ditampilkan</span>
          </div>

          <div class="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            <article
              v-for="doc in filteredDocuments"
              :key="doc.id"
              class="notebook-card notebook-card--flat bg-[#FFFFFF] p-4"
            >
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div class="flex flex-wrap items-center gap-1 mb-1.5">
                    <span class="chip chip-ink">{{ doc.category }}</span>
                    <span class="chip chip-accent">{{ doc.month === 'Semua' ? 'Semua' : `Bln ${doc.month}` }}</span>
                    <span v-if="doc.file?.dataUrl" class="chip">📎 Berkas</span>
                  </div>
                  <h3 class="font-black text-sm sm:text-base text-[#1E1B18] m-0">{{ doc.title }}</h3>
                  <p v-if="doc.description" class="text-xs text-[#4A433C] leading-snug m-0 mt-0.5">{{ doc.description }}</p>
                </div>
                <span class="text-[10.5px] font-semibold text-[#6E6257]">{{ formatDateID(doc.updatedAt.slice(0, 10)) }}</span>
              </div>

              <div v-if="previewDocId === doc.id" class="mt-2.5 pt-2.5 border-t border-[#EAE0D5]">
                <img
                  v-if="doc.file?.dataUrl && doc.file.mime.startsWith('image/')"
                  :src="doc.file.dataUrl"
                  :alt="doc.title"
                  class="w-full max-h-48 object-contain rounded-xl border border-[#DFD1C2] bg-[#FAF7F2] mb-2"
                />
                <pre
                  v-if="doc.content"
                  class="m-0 rounded-xl bg-[#FAF7F2] border border-[#E2D4C5] p-3 text-xs text-[#1E1B18] whitespace-pre-wrap font-round leading-relaxed"
                >{{ doc.content }}</pre>
                <p v-else-if="!doc.file?.dataUrl" class="text-xs text-[#6E6257] m-0">Tidak ada pratinjau teks tambahan.</p>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[#EAE0D5] no-print">
                <span class="text-[11px] font-bold text-[#6E6257] truncate max-w-[200px]">📄 {{ doc.fileName || 'Dokumen teks' }}</span>
                <div class="flex flex-wrap items-center gap-1">
                  <button
                    class="btn btn-sm btn-quiet"
                    type="button"
                    @click="previewDocId = previewDocId === doc.id ? null : doc.id"
                  >
                    {{ previewDocId === doc.id ? 'Tutup' : 'Lihat' }}
                  </button>
                  <button class="btn btn-sm btn-secondary" type="button" @click="downloadDocument(doc)">⬇️ Unduh</button>
                  <button class="btn btn-sm btn-quiet" type="button" @click="editDocument(doc)">✏️ Edit</button>
                  <template v-if="confirmDeleteDocId === doc.id">
                    <button class="btn btn-sm btn-primary" type="button" @click="removeDocument(doc.id)">Yakin?</button>
                    <button class="btn btn-sm btn-quiet" type="button" @click="confirmDeleteDocId = null">Batal</button>
                  </template>
                  <button
                    v-else
                    class="btn btn-sm btn-quiet"
                    type="button"
                    @click="confirmDeleteDocId = doc.id"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </article>

            <div
              v-if="!filteredDocuments.length"
              class="rounded-[18px] bg-[#FAF7F2] border border-[#E2D4C5] p-5 text-center text-xs text-[#4A433C]"
            >
              Belum ada dokumen pada kategori ini. Tambahkan melalui formulir di samping.
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- TAB 5: PANDUAN HARIAN (Side-by-side Builder + Daftar Terbit) -->
    <section v-else-if="activeTab === 'panduan-harian'" id="panduan-harian" class="rise-in notebook-card notebook-card--static p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <span class="chip chip-accent">📝 PANDUAN HARIAN</span>
          <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">Builder &amp; Daftar Panduan Harian</h2>
        </div>
        <span class="chip chip-ink">{{ guides.length }} panduan terbit</span>
      </div>

      <div class="grid lg:grid-cols-12 gap-4 items-start">
        <div class="lg:col-span-5 rounded-[20px] bg-[#F3ECE4] border border-[#DFD1C2] p-4">
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="field-label">Bulan</label>
              <select v-model="guideForm.month" class="field">
                <option v-for="m in months" :key="m" :value="m">{{ MONTH_INFO[m].label }}</option>
              </select>
            </div>
            <div>
              <label class="field-label">Cakupan</label>
              <select v-model="guideForm.scope" class="field">
                <option value="global">Semua divisi</option>
                <option value="division">Divisi tertentu</option>
                <option value="week">Minggu tertentu</option>
                <option value="date">Tanggal tertentu</option>
              </select>
            </div>
          </div>
          <label class="field-label mt-2.5 block">Nilai cakupan (divisi/minggu/tanggal)</label>
          <input v-model="guideForm.scopeValue" class="field" placeholder="Contoh: 7 atau 2026-02-16" />

          <label class="field-label mt-2.5 block">Judul panduan</label>
          <input v-model="guideForm.title" class="field" placeholder="Contoh: Fokus Minggu 7 — Koordinasi" />

          <label class="field-label mt-2.5 block">Instruksi / SOP singkat</label>
          <textarea v-model="guideForm.instructions" class="field" placeholder="Tuliskan langkah dan hal yang perlu diperhatikan..."></textarea>

          <label class="field-label mt-2.5 block">Checklist (satu per baris)</label>
          <textarea v-model="guideForm.checklistText" class="field" placeholder="Petakan tugas&#10;Konfirmasi ke tim&#10;Lampirkan dokumen"></textarea>

          <div class="grid sm:grid-cols-2 gap-2.5 mt-2.5">
            <div>
              <label class="field-label">Nama berkas panduan</label>
              <input v-model="guideForm.attachmentName" class="field" placeholder="Panduan-Minggu-7.pdf" />
            </div>
            <div>
              <label class="field-label" for="guide-file">Unggah berkas (maks. 1,5 MB)</label>
              <input id="guide-file" class="field !py-1.5" type="file" accept="application/pdf,image/png,image/jpeg" @change="onGuideFileChange" />
            </div>
          </div>
          <p v-if="guideForm.guideFileError" class="text-xs font-bold text-[#1E1B18] mt-1.5">{{ guideForm.guideFileError }}</p>
          <div v-if="guideForm.guideFile" class="chip chip-accent mt-2">📎 {{ guideForm.guideFile.name }} siap dipublikasikan</div>

          <div class="flex flex-wrap gap-2 mt-3.5">
            <button class="btn btn-sm btn-primary" type="button" @click="publishGuide">
              {{ guideForm.id ? 'Perbarui Panduan' : 'Terbitkan Panduan' }} →
            </button>
            <button class="btn btn-sm btn-quiet" type="button" @click="resetGuideForm">Bersihkan</button>
          </div>
        </div>

        <div class="lg:col-span-7 space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
          <div v-for="g in guides" :key="g.id" class="notebook-card notebook-card--flat p-3.5 bg-[#FFFFFF]">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="font-black text-sm text-[#1E1B18] m-0">{{ g.title }}</p>
                <p class="text-[11px] font-semibold text-[#6E6257] m-0 mt-0.5">
                  {{ MONTH_INFO[g.month].label }} · {{ g.scope }} · {{ g.scopeValue }}
                </p>
                <p v-if="g.instructions" class="text-xs text-[#4A433C] m-0 mt-1 line-clamp-2">{{ g.instructions }}</p>
                <p v-if="g.attachmentName" class="text-[11px] text-[#5C534A] m-0 mt-1">📎 {{ g.attachmentName }}</p>
              </div>
              <div class="flex flex-wrap justify-end gap-1 shrink-0 no-print">
                <button v-if="g.guideFile?.dataUrl" class="btn btn-sm btn-quiet" type="button" @click="downloadGuideFile(g)">
                  Unduh
                </button>
                <button class="btn btn-sm btn-quiet" type="button" @click="editGuide(g)">Edit</button>
                <template v-if="confirmDeleteGuideId === g.id">
                  <button class="btn btn-sm btn-primary" type="button" @click="removeGuide(g.id)">Hapus?</button>
                  <button class="btn btn-sm btn-quiet" type="button" @click="confirmDeleteGuideId = null">Batal</button>
                </template>
                <button v-else class="btn btn-sm btn-quiet" type="button" @click="confirmDeleteGuideId = g.id">Hapus</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- TAB 6: NOTIFIKASI & PENGUMUMAN (Side-by-side 2 Columns) -->
    <div v-else-if="activeTab === 'kirim-notifikasi'" class="rise-in grid lg:grid-cols-2 gap-4 items-start">
      <section id="kirim-notifikasi" class="notebook-card notebook-card--static p-4 sm:p-5 bg-[#F3ECE4]">
        <span class="chip chip-outline">📨 NOTIFIKASI</span>
        <h2 class="font-black text-lg text-[#1E1B18] mt-1.5 mb-1">Kirim Notifikasi ke /magang</h2>
        <p class="text-xs text-[#4A433C] mb-3">Pilih jenis notifikasi agar mahasiswa langsung tahu langkah berikutnya.</p>

        <div class="grid grid-cols-2 gap-1 p-0.5 rounded-full bg-[#EFE6DC] border border-[#DFD1C2] mb-3">
          <button
            type="button"
            class="tab-btn w-full"
            :class="notifForm.type === 'revisi' ? 'tab-btn--active' : ''"
            @click="setNotifType('revisi')"
          >
            ↩️ Revisi Catatan &amp; Bukti
          </button>
          <button
            type="button"
            class="tab-btn w-full"
            :class="notifForm.type === 'briefing' ? 'tab-btn--active' : ''"
            @click="setNotifType('briefing')"
          >
            🗓️ Briefing &amp; Evaluasi
          </button>
        </div>

        <label class="field-label block" for="notif-target">Tujuan</label>
        <select id="notif-target" v-model="notifForm.targetType" class="field">
          <option value="all">Semua magang</option>
          <option value="intern">Mahasiswa tertentu</option>
          <option value="division">Divisi tertentu</option>
        </select>
        <div v-if="notifForm.targetType !== 'all'">
          <label class="field-label mt-2.5 block" for="notif-target-value">Nilai tujuan</label>
          <div class="flex gap-2">
            <input
              id="notif-target-value"
              v-model="notifForm.targetValue"
              class="field"
              :placeholder="notifForm.targetType === 'intern' ? profile.namaLengkap : profile.divisiPosisi"
            />
            <button
              class="btn btn-sm btn-quiet shrink-0"
              type="button"
              @click="notifForm.targetValue = notifForm.targetType === 'intern' ? profile.namaLengkap : profile.divisiPosisi"
            >
              Isi demo
            </button>
          </div>
        </div>

        <label class="field-label mt-2.5 block" for="notif-title">Judul</label>
        <input id="notif-title" v-model="notifForm.title" class="field" />
        <label class="field-label mt-2.5 block" for="notif-body">Pesan</label>
        <textarea id="notif-body" v-model="notifForm.body" class="field" placeholder="Tulis instruksi atau jadwal briefing..."></textarea>
        <button class="btn btn-sm btn-primary mt-3 no-print" type="button" @click="sendNotif">
          Kirim ke Inbox Magang →
        </button>
      </section>

      <section class="notebook-card notebook-card--static p-4 sm:p-5 bg-[#EFE6DC]">
        <span class="chip chip-accent">📢 PENGUMUMAN</span>
        <h2 class="font-black text-lg text-[#1E1B18] mt-1.5 mb-1">Pengumuman Kohort</h2>
        <p class="text-xs text-[#4A433C] mb-3">Terbitkan pengumuman yang tampil di dashboard mahasiswa magang.</p>
        <label class="field-label">Judul</label>
        <input v-model="annForm.title" class="field" placeholder="Contoh: Checkpoint Bulan 2" />
        <label class="field-label mt-2.5 block">Isi pengumuman</label>
        <textarea v-model="annForm.body" class="field !min-h-[116px]" placeholder="Informasi untuk seluruh mahasiswa magang..."></textarea>
        <button class="btn btn-sm btn-primary mt-3 no-print" type="button" @click="sendAnnouncement">
          Terbitkan Pengumuman →
        </button>
      </section>
    </div>

    <SupervisorReviewModal :open="!!selectedLog" :log="selectedLog" @close="selectedLog = null" />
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
