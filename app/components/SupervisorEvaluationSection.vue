<script setup lang="ts">
import {
  EVALUATION_CRITERIA,
  computeEvaluationResult,
  formatDateID,
  type EvaluationScores,
  type EvaluationStatus,
  type EvaluationTemplate,
  type InternProfile,
  type PerformanceEvaluation,
} from '#shared/types/internship'
import { parseDocxBytes, type DocxBlock } from '~/utils/docxPreview'

const props = defineProps<{
  profile: InternProfile
}>()

const emit = defineEmits<{
  printBlank: []
  printFilled: [evaluation: PerformanceEvaluation]
}>()

// --- Shared state ---
const templates = ref<EvaluationTemplate[]>([])
const evaluations = ref<PerformanceEvaluation[]>([])
const loading = ref(false)
const toastMsg = ref('')
const errorMsg = ref('')

// --- Card A: Lecturer Template CRUD ---
const tplSaving = ref(false)
const tplReading = ref(false)
const tplInputRef = ref<HTMLInputElement | null>(null)
const tplForm = reactive({
  id: '',
  title: '',
  notes: '',
  existingFileName: '',
  fileName: '',
  mimeType: '',
  fileData: '',
})

// --- Card B: Evaluation Records CRUD ---
const evalSaving = ref(false)
const evalReading = ref(false)
const evalDocInputRef = ref<HTMLInputElement | null>(null)
const evalForm = reactive({
  id: '',
  internName: '',
  internNim: '',
  companyName: '',
  periodLabel: 'Bulan 1–3',
  scores: {
    kedisiplinan: 85,
    kualitasKerja: 85,
    inisiatif: 82,
    kerjaSama: 88,
    etikaProfesional: 90,
  } as EvaluationScores,
  notes: '',
  status: 'Draft' as EvaluationStatus,
  existingDocumentName: '',
  existingDocumentMime: '',
  existingHasDocument: false,
  removeDocument: false,
  newDocumentName: '',
  newDocumentMime: '',
  newDocumentDataUrl: '',
})

const liveResult = computed(() => computeEvaluationResult(evalForm.scores))

// --- Lightbox Preview (Template, Intern Submission, or Lecturer Doc) ---
interface PreviewState {
  badge: string
  title: string
  fileName: string
  mimeType: string
  viewUrl: string
  downloadUrl: string
}
const preview = ref<PreviewState | null>(null)
const previewPanelRef = ref<HTMLElement | null>(null)
const previewDocxBlocks = ref<DocxBlock[] | null>(null)
const previewDocxLoading = ref(false)

// --- Delete Confirmation Dialog (Template or Evaluation) ---
interface DeleteConfirmState {
  kind: 'template' | 'evaluation'
  id: string
  label: string
}
const deleteConfirm = ref<DeleteConfirmState | null>(null)
const deletePanelRef = ref<HTMLElement | null>(null)
const deleting = ref(false)

function flash(msg: string) {
  toastMsg.value = msg
  if (import.meta.client) {
    window.setTimeout(() => {
      if (toastMsg.value === msg) toastMsg.value = ''
    }, 3200)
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

function resetTemplateForm() {
  Object.assign(tplForm, {
    id: '',
    title: '',
    notes: '',
    existingFileName: '',
    fileName: '',
    mimeType: '',
    fileData: '',
  })
  if (tplInputRef.value) tplInputRef.value.value = ''
}

function startEditTemplate(tpl: EvaluationTemplate) {
  Object.assign(tplForm, {
    id: tpl.id,
    title: tpl.title,
    notes: tpl.notes,
    existingFileName: tpl.fileName,
    fileName: '',
    mimeType: '',
    fileData: '',
  })
  if (tplInputRef.value) tplInputRef.value.value = ''
  errorMsg.value = ''
  flash(`Mode edit template: ${tpl.title}`)
}

function onTemplateFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  errorMsg.value = ''

  const lower = file.name.toLowerCase()
  const ok = /\.(pdf|docx?|png|jpe?g|webp)$/i.test(lower)
  if (!ok) {
    errorMsg.value = 'Format template harus PDF, DOCX, JPG, atau PNG.'
    input.value = ''
    return
  }
  if (file.size > 4 * 1024 * 1024) {
    errorMsg.value = 'Ukuran file template maksimal 4 MB.'
    input.value = ''
    return
  }

  tplReading.value = true
  tplForm.fileName = file.name
  tplForm.mimeType = file.type || (lower.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream')
  if (!tplForm.title.trim()) {
    tplForm.title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')
  }

  const reader = new FileReader()
  reader.onload = () => {
    const raw = String(reader.result ?? '')
    if (file.type.startsWith('image/')) {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, 1400 / img.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          tplForm.fileData = canvas.toDataURL('image/jpeg', 0.85)
          tplForm.mimeType = 'image/jpeg'
        } else {
          tplForm.fileData = raw
        }
        tplReading.value = false
      }
      img.onerror = () => {
        tplForm.fileData = raw
        tplReading.value = false
      }
      img.src = raw
    } else {
      tplForm.fileData = raw
      tplReading.value = false
    }
  }
  reader.onerror = () => {
    tplReading.value = false
    errorMsg.value = 'Gagal membaca file template.'
  }
  reader.readAsDataURL(file)
}

async function submitTemplate() {
  errorMsg.value = ''
  if (!tplForm.title.trim()) {
    errorMsg.value = 'Judul template penilaian wajib diisi.'
    return
  }
  if (!tplForm.id && !tplForm.fileData) {
    errorMsg.value = 'Unggah berkas template (PDF, DOCX, JPG, atau PNG) terlebih dahulu.'
    return
  }
  if (tplReading.value) return

  tplSaving.value = true
  try {
    if (tplForm.id) {
      const res = await $fetch<{ ok: boolean; template: EvaluationTemplate }>(
        `/api/evaluation-templates/${encodeURIComponent(tplForm.id)}`,
        {
          method: 'PUT',
          body: {
            title: tplForm.title.trim(),
            notes: tplForm.notes.trim(),
            ...(tplForm.fileData
              ? { fileName: tplForm.fileName, mimeType: tplForm.mimeType, fileData: tplForm.fileData }
              : {}),
          },
        },
      )
      if (res.template) {
        const idx = templates.value.findIndex((t) => t.id === res.template.id)
        if (idx >= 0) templates.value[idx] = res.template
        else templates.value = [res.template, ...templates.value]
      }
      resetTemplateForm()
      flash('Template dokumen penilaian berhasil diperbarui.')
    } else {
      const res = await $fetch<{ ok: boolean; template: EvaluationTemplate }>('/api/evaluation-templates', {
        method: 'POST',
        body: {
          title: tplForm.title.trim(),
          notes: tplForm.notes.trim(),
          fileName: tplForm.fileName,
          mimeType: tplForm.mimeType,
          fileData: tplForm.fileData,
        },
      })
      if (res.template) {
        templates.value = [res.template, ...templates.value]
      }
      resetTemplateForm()
      flash('Template dokumen penilaian berhasil diunggah dan kini tersedia bagi pemagang.')
    }
  } catch (err: unknown) {
    const fetchErr = err as { data?: { statusMessage?: string }; message?: string }
    errorMsg.value = fetchErr?.data?.statusMessage || fetchErr?.message || 'Gagal menyimpan template penilaian.'
  } finally {
    tplSaving.value = false
  }
}

function resetEvalForm() {
  Object.assign(evalForm, {
    id: '',
    internName: props.profile.namaLengkap,
    internNim: props.profile.nimInstansi,
    companyName: props.profile.divisiPosisi.split('·')[0]?.trim() || 'Divisi Produk Digital',
    periodLabel: 'Bulan 1–3',
    scores: {
      kedisiplinan: 85,
      kualitasKerja: 85,
      inisiatif: 82,
      kerjaSama: 88,
      etikaProfesional: 90,
    },
    notes: '',
    status: 'Draft' as EvaluationStatus,
    existingDocumentName: '',
    existingDocumentMime: '',
    existingHasDocument: false,
    removeDocument: false,
    newDocumentName: '',
    newDocumentMime: '',
    newDocumentDataUrl: '',
  })
  if (evalDocInputRef.value) evalDocInputRef.value.value = ''
}

function startEditEval(item: PerformanceEvaluation) {
  Object.assign(evalForm, {
    id: item.id,
    internName: item.internName,
    internNim: item.internNim,
    companyName: item.companyName,
    periodLabel: item.periodLabel,
    scores: { ...item.scores },
    notes: item.notes,
    status: item.status,
    existingDocumentName: item.documentName,
    existingDocumentMime: item.documentMime,
    existingHasDocument: Boolean(item.hasDocument),
    removeDocument: false,
    newDocumentName: '',
    newDocumentMime: '',
    newDocumentDataUrl: '',
  })
  if (evalDocInputRef.value) evalDocInputRef.value.value = ''
  errorMsg.value = ''
  flash(`Mode edit penilaian: ${item.internName}`)
}

function onEvalDocFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  errorMsg.value = ''

  const lower = file.name.toLowerCase()
  const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf')
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lower)
  if (!isPdf && !isImage) {
    errorMsg.value = 'Dokumen penilaian harus berformat PDF, JPG, atau PNG.'
    input.value = ''
    return
  }
  if (file.size > 4 * 1024 * 1024) {
    errorMsg.value = 'Ukuran dokumen penilaian maksimal 4 MB.'
    input.value = ''
    return
  }

  evalReading.value = true
  evalForm.removeDocument = false
  evalForm.newDocumentName = file.name
  evalForm.newDocumentMime = file.type || (isPdf ? 'application/pdf' : 'image/jpeg')

  const reader = new FileReader()
  reader.onload = () => {
    const raw = String(reader.result ?? '')
    if (isImage) {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, 1400 / img.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          evalForm.newDocumentDataUrl = canvas.toDataURL('image/jpeg', 0.84)
          evalForm.newDocumentMime = 'image/jpeg'
        } else {
          evalForm.newDocumentDataUrl = raw
        }
        evalReading.value = false
      }
      img.onerror = () => {
        evalForm.newDocumentDataUrl = raw
        evalReading.value = false
      }
      img.src = raw
    } else {
      evalForm.newDocumentDataUrl = raw
      evalReading.value = false
    }
  }
  reader.onerror = () => {
    evalReading.value = false
    errorMsg.value = 'Gagal membaca berkas dokumen penilaian.'
  }
  reader.readAsDataURL(file)
}

function clearEvalDocument() {
  evalForm.newDocumentName = ''
  evalForm.newDocumentMime = ''
  evalForm.newDocumentDataUrl = ''
  if (evalForm.existingHasDocument) evalForm.removeDocument = true
  if (evalDocInputRef.value) evalDocInputRef.value.value = ''
}

async function submitEvaluation() {
  errorMsg.value = ''
  if (!evalForm.internName.trim() || !evalForm.companyName.trim()) {
    errorMsg.value = 'Nama mahasiswa dan nama perusahaan/instansi wajib diisi.'
    return
  }
  if (evalReading.value) return

  evalSaving.value = true
  try {
    if (evalForm.id) {
      const res = await $fetch<{ ok: boolean; evaluation: PerformanceEvaluation }>(
        `/api/evaluations/${encodeURIComponent(evalForm.id)}`,
        {
          method: 'PUT',
          body: {
            internName: evalForm.internName.trim(),
            internNim: evalForm.internNim.trim(),
            companyName: evalForm.companyName.trim(),
            periodLabel: evalForm.periodLabel.trim() || 'Bulan 1–3',
            scores: evalForm.scores,
            notes: evalForm.notes.trim(),
            status: evalForm.status,
            removeDocument: evalForm.removeDocument,
            ...(evalForm.newDocumentDataUrl
              ? {
                  documentName: evalForm.newDocumentName,
                  documentMime: evalForm.newDocumentMime,
                  documentDataUrl: evalForm.newDocumentDataUrl,
                }
              : {}),
          },
        },
      )
      if (res.evaluation) {
        const idx = evaluations.value.findIndex((e) => e.id === res.evaluation.id)
        if (idx >= 0) evaluations.value[idx] = res.evaluation
        else evaluations.value = [res.evaluation, ...evaluations.value]
      }
      resetEvalForm()
      flash('Penilaian kinerja berhasil diperbarui dan tersimpan permanen di TiDB.')
    } else {
      const res = await $fetch<{ ok: boolean; evaluation: PerformanceEvaluation }>('/api/evaluations', {
        method: 'POST',
        body: {
          internName: evalForm.internName.trim(),
          internNim: evalForm.internNim.trim(),
          companyName: evalForm.companyName.trim(),
          periodLabel: evalForm.periodLabel.trim() || 'Bulan 1–3',
          scores: evalForm.scores,
          notes: evalForm.notes.trim(),
          status: evalForm.status,
          documentName: evalForm.newDocumentName,
          documentMime: evalForm.newDocumentMime,
          documentDataUrl: evalForm.newDocumentDataUrl,
        },
      })
      if (res.evaluation) {
        evaluations.value = [res.evaluation, ...evaluations.value]
      }
      resetEvalForm()
      flash('Penilaian kinerja baru berhasil disimpan di database TiDB.')
    }
  } catch (err: unknown) {
    const fetchErr = err as { data?: { statusMessage?: string }; message?: string }
    errorMsg.value = fetchErr?.data?.statusMessage || fetchErr?.message || 'Gagal menyimpan penilaian kinerja.'
  } finally {
    evalSaving.value = false
  }
}

async function openPreview(item: PreviewState) {
  preview.value = item
  previewDocxBlocks.value = null
  previewDocxLoading.value = false
  if (isDocxMime(item.mimeType, item.fileName) && import.meta.client) {
    previewDocxLoading.value = true
    try {
      const buf = await fetch(item.viewUrl).then((r) => r.arrayBuffer())
      const parsed = await parseDocxBytes(new Uint8Array(buf))
      previewDocxBlocks.value = parsed?.blocks ?? null
    } catch {
      previewDocxBlocks.value = null
    } finally {
      previewDocxLoading.value = false
    }
  }
}

const { openPdfFromAssetUrl } = usePdfPrintModal()

function printTemplateFile(tpl: EvaluationTemplate) {
  if (!import.meta.client) return
  const url = `/api/evaluation-templates/${encodeURIComponent(tpl.id)}/file`
  if (isPdfMime(tpl.mimeType, tpl.fileName) || isImageMime(tpl.mimeType, tpl.fileName)) {
    void openPdfFromAssetUrl(url, {
      title: tpl.title,
      subtitle: `Template Dokumen Penilaian · ${tpl.fileName}`,
      filename: tpl.fileName,
      isImage: isImageMime(tpl.mimeType, tpl.fileName),
    })
    return
  }
  void openPreview({
    badge: '📄 Template Penilaian (Word)',
    title: tpl.title,
    fileName: tpl.fileName,
    mimeType: tpl.mimeType,
    viewUrl: url,
    downloadUrl: `${url}?download=1`,
  })
}

async function handleConfirmDelete() {
  if (!deleteConfirm.value) return
  deleting.value = true
  try {
    const target = deleteConfirm.value
    if (target.kind === 'template') {
      await $fetch(`/api/evaluation-templates/${encodeURIComponent(target.id)}`, { method: 'DELETE' })
      templates.value = templates.value.filter((t) => t.id !== target.id)
      if (tplForm.id === target.id) resetTemplateForm()
      flash('Template dokumen penilaian telah dihapus permanen.')
    } else {
      await $fetch(`/api/evaluations/${encodeURIComponent(target.id)}`, { method: 'DELETE' })
      evaluations.value = evaluations.value.filter((e) => e.id !== target.id)
      if (evalForm.id === target.id) resetEvalForm()
      flash('Data penilaian kinerja beserta dokumennya telah dihapus permanen.')
    }
    deleteConfirm.value = null
  } catch {
    errorMsg.value = 'Gagal menghapus data dari database.'
  } finally {
    deleting.value = false
  }
}

async function loadAll() {
  loading.value = true
  errorMsg.value = ''
  try {
    const [tplRes, evalRes] = await Promise.all([
      $fetch<{ ok: boolean; templates: EvaluationTemplate[] }>('/api/evaluation-templates'),
      $fetch<{ ok: boolean; evaluations: PerformanceEvaluation[] }>('/api/evaluations'),
    ])
    templates.value = tplRes.templates ?? []
    evaluations.value = evalRes.evaluations ?? []
  } catch {
    errorMsg.value = 'Gagal memuat data penilaian kinerja dari TiDB Cloud.'
  } finally {
    loading.value = false
  }
}

useModalA11y(computed(() => !!preview.value), () => (preview.value = null), previewPanelRef)
useModalA11y(computed(() => !!deleteConfirm.value), () => (deleteConfirm.value = null), deletePanelRef)

onMounted(() => {
  resetEvalForm()
  void loadAll()
})
</script>

<template>
  <section id="penilaian-kinerja" class="space-y-4">
    <!-- Toast & Error -->
    <div
      v-if="toastMsg"
      class="toast-pill rise-in rounded-full bg-[#1E1B18] text-[#FAF7F2] px-4 py-2 font-bold text-xs inline-flex items-center gap-2 no-print"
    >
      <span>✓</span>
      <span>{{ toastMsg }}</span>
    </div>

    <p
      v-if="errorMsg"
      class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-xl px-3.5 py-2.5 m-0"
    >
      ⚠️ {{ errorMsg }}
    </p>

    <!-- CARD A: Template Dokumen Penilaian (Dari Dosen — CRUD & Upload) -->
    <div class="rounded-[22px] bg-[#FAF7F2] border border-[#DFD1C2] shadow-[0_6px_18px_rgba(42,38,35,0.04)] p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-2.5 mb-3.5">
        <div>
          <span class="chip chip-ink">📄 TEMPLATE DOKUMEN PENILAIAN</span>
          <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">
            Template Lembar Penilaian dari Dosen
          </h2>
        </div>
        <button class="btn btn-sm btn-secondary no-print" type="button" @click="emit('printBlank')">
          🖨️ Cetak Template Bawaan
        </button>
      </div>

      <div class="grid lg:grid-cols-12 gap-4 items-start">
        <!-- Upload / Edit Template Form -->
        <div class="lg:col-span-5 rounded-[18px] bg-[#F3ECE4] border border-[#DFD1C2] p-4">
          <div class="flex items-center justify-between gap-2 mb-3.5">
            <p class="font-black text-sm text-[#1E1B18] m-0">
              {{ tplForm.id ? '✏️ Ganti / Edit Template' : '➕ Unggah Template Baru' }}
            </p>
            <span v-if="tplForm.id" class="chip chip-ink">Mode Edit</span>
          </div>

          <label class="field-label" for="tpl-title">Judul template</label>
          <input
            id="tpl-title"
            v-model="tplForm.title"
            class="field"
            placeholder="Template Lembar Penilaian Magang 3 Bulan"
          />

          <label class="field-label mt-3 block" for="tpl-notes">Catatan singkat untuk mahasiswa</label>
          <textarea
            id="tpl-notes"
            v-model="tplForm.notes"
            class="field !min-h-[76px]"
            placeholder="Contoh: Cetak lembar ini, minta pembimbing lapangan mengisi nilai & stempel, lalu unggah kembali scan PDF/fotonya."
          ></textarea>

          <label class="field-label mt-3 block" for="tpl-file">
            {{ tplForm.id ? 'Ganti berkas template (opsional)' : 'Unggah berkas template (PDF, DOCX, JPG, PNG · maks. 4 MB)' }}
          </label>
          <input
            id="tpl-file"
            ref="tplInputRef"
            type="file"
            accept="application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.doc,.docx,image/jpeg,image/png,image/webp"
            class="field !py-2"
            @change="onTemplateFileChange"
          />

          <p v-if="tplForm.fileName || tplForm.existingFileName" class="text-xs font-bold text-[#3B332C] mt-2 mb-0 truncate">
            📎 {{ tplForm.fileName || tplForm.existingFileName }}
          </p>

          <div class="flex flex-wrap gap-2 mt-4">
            <button class="btn btn-sm btn-primary" type="button" :disabled="tplSaving || tplReading" @click="submitTemplate">
              {{
                tplSaving
                  ? 'Menyimpan…'
                  : tplReading
                    ? 'Memproses berkas…'
                    : tplForm.id
                      ? 'Simpan Perubahan →'
                      : 'Unggah Template →'
              }}
            </button>
            <button class="btn btn-sm btn-quiet" type="button" @click="resetTemplateForm">
              {{ tplForm.id ? 'Batal Edit' : 'Bersihkan' }}
            </button>
          </div>
        </div>

        <!-- Active Templates List -->
        <div class="lg:col-span-7">
          <div class="flex items-center justify-between gap-2 mb-3">
            <p class="field-label m-0">Template Aktif di Database ({{ templates.length }})</p>
            <button class="btn btn-sm btn-quiet no-print" type="button" :disabled="loading" @click="loadAll">
              {{ loading ? 'Memuat…' : '↻ Muat Ulang' }}
            </button>
          </div>

          <div v-if="!templates.length" class="rounded-[22px] bg-[#FFFFFF] border border-[#DFD1C2] p-6 text-center">
            <p class="font-black text-sm text-[#1E1B18] m-0">Belum ada template khusus dari dosen</p>
            <p class="text-xs text-[#6E6257] mt-1 mb-0">
              Unggah file template di sebelah kiri agar mahasiswa bisa langsung mengunduh &amp; mencetaknya, atau gunakan <strong>Cetak Template Bawaan</strong>.
            </p>
          </div>

          <div v-else class="space-y-3">
            <article
              v-for="tpl in templates"
              :key="tpl.id"
              class="rounded-[22px] bg-[#FFFFFF] border border-[#DFD1C2] p-4 sm:p-5"
            >
              <div class="flex flex-wrap items-start justify-between gap-2 mb-2">
                <div>
                  <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span class="chip chip-ink">Aktif untuk Mahasiswa</span>
                    <span class="chip chip-accent">
                      {{ isPdfMime(tpl.mimeType, tpl.fileName) ? 'PDF' : isDocxMime(tpl.mimeType, tpl.fileName) ? 'DOCX' : 'Gambar' }}
                    </span>
                  </div>
                  <h3 class="font-black text-base text-[#1E1B18] m-0">{{ tpl.title }}</h3>
                  <p v-if="tpl.notes" class="text-xs text-[#4A433C] leading-relaxed m-0 mt-1">{{ tpl.notes }}</p>
                </div>
                <span class="text-[11px] font-semibold text-[#6E6257]">
                  {{ formatDateID(tpl.updatedAt.slice(0, 10), true) }}
                </span>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-[#EAE0D5] no-print">
                <span class="text-xs font-bold text-[#4A433C] truncate max-w-[230px]">📎 {{ tpl.fileName }}</span>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    class="btn btn-sm btn-quiet"
                    type="button"
                    @click="
                      openPreview({
                        badge: '📄 Template Dokumen Penilaian',
                        title: tpl.title,
                        fileName: tpl.fileName,
                        mimeType: tpl.mimeType,
                        viewUrl: `/api/evaluation-templates/${encodeURIComponent(tpl.id)}/file`,
                        downloadUrl: `/api/evaluation-templates/${encodeURIComponent(tpl.id)}/file?download=1`,
                      })
                    "
                  >
                    👁️ Lihat
                  </button>
                  <a
                    class="btn btn-sm btn-secondary"
                    :href="`/api/evaluation-templates/${encodeURIComponent(tpl.id)}/file?download=1`"
                    download
                  >
                    ⬇️ Unduh
                  </a>
                  <button class="btn btn-sm btn-quiet" type="button" @click="printTemplateFile(tpl)">🖨️ Cetak</button>
                  <button class="btn btn-sm btn-quiet" type="button" @click="startEditTemplate(tpl)">✏️ Edit</button>
                  <button
                    class="btn btn-sm btn-quiet"
                    type="button"
                    @click="deleteConfirm = { kind: 'template', id: tpl.id, label: tpl.title }"
                  >
                    🗑️ Hapus
                  </button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </div>

    <!-- CARD B: Daftar Penilaian & Dokumen Hasil dari Pemagang (Full CRUD) -->
    <div class="rounded-[22px] bg-[#FAF7F2] border border-[#DFD1C2] shadow-[0_6px_18px_rgba(42,38,35,0.04)] p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-2.5 mb-3.5">
        <div>
          <span class="chip chip-accent">⭐ PENILAIAN &amp; HASIL DARI PEMAGANG</span>
          <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">
            Daftar Penilaian Kinerja &amp; Verifikasi Dokumen Pemagang
          </h2>
        </div>
        <span class="chip chip-ink">{{ evaluations.length }} catatan penilaian</span>
      </div>

      <div class="grid lg:grid-cols-12 gap-4 items-start">
        <!-- Form Create / Edit Evaluation -->
        <div class="lg:col-span-5 rounded-[18px] bg-[#F3ECE4] border border-[#DFD1C2] p-4">
          <div class="flex items-center justify-between gap-2 mb-4">
            <p class="font-black text-base text-[#1E1B18] m-0">
              {{ evalForm.id ? '✏️ Edit Penilaian Kinerja' : '➕ Buat Penilaian Kinerja' }}
            </p>
            <span v-if="evalForm.id" class="chip chip-ink">Mode Edit</span>
          </div>

          <div class="grid sm:grid-cols-2 gap-3">
            <div>
              <label class="field-label" for="eval-name">Nama Mahasiswa</label>
              <input id="eval-name" v-model="evalForm.internName" class="field" placeholder="Nadia Putri Ramadhani" />
            </div>
            <div>
              <label class="field-label" for="eval-nim">NIM / ID</label>
              <input id="eval-nim" v-model="evalForm.internNim" class="field" placeholder="2110411032" />
            </div>
          </div>

          <div class="grid sm:grid-cols-2 gap-3 mt-3">
            <div>
              <label class="field-label" for="eval-company">Perusahaan / Instansi</label>
              <input id="eval-company" v-model="evalForm.companyName" class="field" placeholder="Divisi Produk Digital" />
            </div>
            <div>
              <label class="field-label" for="eval-period">Periode Evaluasi</label>
              <input id="eval-period" v-model="evalForm.periodLabel" class="field" placeholder="Bulan 1–3" />
            </div>
          </div>

          <!-- 5-Aspect Rubric -->
          <div class="mt-4 rounded-[20px] bg-[#FAF7F2] border border-[#DFD1C2] p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <p class="field-label m-0">Rubrik Penilaian (0 – 100)</p>
              <span class="chip chip-ink">{{ liveResult.finalScore.toFixed(1) }} · {{ liveResult.predicate }}</span>
            </div>

            <div v-for="item in EVALUATION_CRITERIA" :key="item.key" class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <label :for="`score-${item.key}`" class="block text-xs font-bold text-[#1E1B18] leading-snug">
                  {{ item.label }}
                </label>
                <span class="block text-[10px] text-[#6E6257]">{{ item.hint }}</span>
              </div>
              <input
                :id="`score-${item.key}`"
                v-model.number="evalForm.scores[item.key]"
                type="number"
                min="0"
                max="100"
                class="field !w-20 !py-1.5 !px-2.5 text-center font-black shrink-0"
              />
            </div>
          </div>

          <label class="field-label mt-4 block" for="eval-notes">Catatan &amp; Rekomendasi Akhir</label>
          <textarea
            id="eval-notes"
            v-model="evalForm.notes"
            class="field"
            placeholder="Ringkasan pencapaian mahasiswa, kekuatan utama, dan rekomendasi pengembangan..."
          ></textarea>

          <label class="field-label mt-3 block" for="eval-status">Status Publikasi</label>
          <select id="eval-status" v-model="evalForm.status" class="field">
            <option value="Draft">Draft (hanya terlihat di dashboard pembimbing)</option>
            <option value="Final">Final (Tampilkan ke Mahasiswa di /magang)</option>
          </select>

          <div class="mt-4 rounded-[20px] bg-[#FAF7F2] border border-[#DFD1C2] p-4">
            <label class="field-label m-0" for="eval-doc-file">Dokumen Penilaian dari Pembimbing (opsional)</label>
            <p class="text-[11px] text-[#6E6257] m-0 mt-0.5 mb-2.5">
              Opsional: unggah lembar penilaian versi pembimbing/dosen (PDF, JPG, PNG · maks. 4 MB).
            </p>
            <input
              id="eval-doc-file"
              ref="evalDocInputRef"
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              class="field !py-2"
              @change="onEvalDocFileChange"
            />
            <div
              v-if="evalForm.newDocumentName || (evalForm.existingHasDocument && !evalForm.removeDocument)"
              class="flex flex-wrap items-center justify-between gap-2 mt-2.5 rounded-2xl bg-[#EFE6DC] px-3 py-2 text-xs"
            >
              <span class="font-bold text-[#1E1B18] truncate max-w-[210px]">
                📎 {{ evalForm.newDocumentName || evalForm.existingDocumentName }}
              </span>
              <button class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px]" type="button" @click="clearEvalDocument">
                Hapus berkas
              </button>
            </div>
          </div>

          <div class="flex flex-wrap gap-2 mt-5">
            <button class="btn btn-sm btn-primary" type="button" :disabled="evalSaving || evalReading" @click="submitEvaluation">
              {{
                evalSaving
                  ? 'Menyimpan…'
                  : evalReading
                    ? 'Memproses berkas…'
                    : evalForm.id
                      ? 'Simpan Perubahan →'
                      : 'Simpan Penilaian →'
              }}
            </button>
            <button class="btn btn-sm btn-quiet" type="button" @click="resetEvalForm">
              {{ evalForm.id ? 'Batal Edit' : 'Bersihkan' }}
            </button>
          </div>
        </div>

        <!-- Saved Evaluations List -->
        <div class="lg:col-span-7 space-y-4">
          <div v-if="!evaluations.length" class="rounded-[22px] bg-[#FFFFFF] border border-[#DFD1C2] p-7 text-center">
            <p class="font-black text-base text-[#1E1B18] m-0">Belum ada data penilaian kinerja</p>
            <p class="text-xs text-[#6E6257] mt-1 mb-0">
              Data akan muncul saat pembimbing menyimpan penilaian baru atau ketika mahasiswa mengunggah kembali dokumen penilaian bertanda tangan.
            </p>
          </div>

          <article
            v-for="ev in evaluations"
            :key="ev.id"
            class="rounded-[24px] bg-[#FFFFFF] border border-[#DFD1C2] p-5"
          >
            <div class="flex flex-wrap items-start justify-between gap-3 mb-3">
              <div>
                <div class="flex flex-wrap items-center gap-1.5 mb-2">
                  <span class="chip" :class="ev.status === 'Final' ? 'chip-ink' : 'chip-accent'">
                    {{ ev.status === 'Final' ? '✓ Final · Tampil di /magang' : '✏️ Draft' }}
                  </span>
                  <span class="chip">{{ ev.periodLabel }}</span>
                </div>
                <h3 class="font-black text-lg text-[#1E1B18] m-0">{{ ev.internName }}</h3>
                <p class="text-xs text-[#4A433C] m-0 mt-0.5">
                  {{ ev.internNim ? `${ev.internNim} · ` : '' }}{{ ev.companyName }}
                </p>
              </div>

              <div class="rounded-2xl bg-[#F3ECE4] border border-[#DFD1C2] px-4 py-2 text-right shrink-0">
                <p class="text-[10px] font-extrabold text-[#6E6257] m-0">NILAI AKHIR</p>
                <p class="font-black text-2xl text-[#1E1B18] m-0 leading-tight">{{ ev.finalScore.toFixed(1) }}</p>
                <p class="text-[11px] font-bold text-[#3B332C] m-0">{{ ev.predicate }}</p>
              </div>
            </div>

            <!-- Intern's Re-Uploaded Signed Evaluation Document (Prominent for Verification) -->
            <div
              v-if="ev.hasSubmittedDocument"
              class="rounded-2xl bg-[#EFE6DC] border-2 border-[#CFC0AE] p-3.5 mb-3"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5 mb-1">
                    <span class="chip chip-ink">✍️ Dokumen Hasil dari Pemagang ✓</span>
                    <span v-if="ev.submittedAt" class="text-[11px] font-semibold text-[#5C534A]">
                      Diunggah {{ formatDateID(ev.submittedAt.slice(0, 10), true) }}
                    </span>
                  </div>
                  <p class="text-xs font-black text-[#1E1B18] m-0 truncate">{{ ev.submittedFileName }}</p>
                </div>
                <div class="flex flex-wrap gap-1.5 no-print">
                  <button
                    class="btn btn-sm btn-quiet !py-1 !px-3 !text-xs"
                    type="button"
                    @click="
                      openPreview({
                        badge: '✍️ Dokumen Penilaian Bertanda Tangan (Dari Pemagang)',
                        title: ev.internName,
                        fileName: ev.submittedFileName,
                        mimeType: ev.submittedMimeType,
                        viewUrl: `/api/evaluations/${encodeURIComponent(ev.id)}/submitted-document`,
                        downloadUrl: `/api/evaluations/${encodeURIComponent(ev.id)}/submitted-document?download=1`,
                      })
                    "
                  >
                    👁️ Lihat &amp; Verifikasi
                  </button>
                  <a
                    class="btn btn-sm btn-primary !py-1 !px-3 !text-xs"
                    :href="`/api/evaluations/${encodeURIComponent(ev.id)}/submitted-document?download=1`"
                    download
                  >
                    ⬇️ Unduh
                  </a>
                </div>
              </div>
            </div>
            <div v-else class="rounded-2xl bg-[#FAF7F2] border border-dashed border-[#DFD1C2] px-3.5 py-2.5 mb-3 text-xs text-[#6E6257]">
              Menunggu pemagang mengunggah kembali lembar penilaian bertanda tangan dari tempat magang.
            </div>

            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-3">
              <div
                v-for="c in EVALUATION_CRITERIA"
                :key="c.key"
                class="rounded-xl bg-[#FAF7F2] border border-[#EAE0D5] px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <span class="text-[#4A433C] truncate">{{ c.label }}</span>
                <strong class="text-[#1E1B18] shrink-0">{{ ev.scores[c.key] }}</strong>
              </div>
            </div>

            <p v-if="ev.notes" class="text-xs text-[#2A2623] bg-[#FAF7F2] border border-[#EAE0D5] rounded-2xl p-3 m-0 mb-3 whitespace-pre-line">
              <strong>Catatan Akhir:</strong> {{ ev.notes }}
            </p>

            <!-- Lecturer's Own Attached Signed Document (if any) -->
            <div
              v-if="ev.hasDocument"
              class="rounded-2xl bg-[#F3ECE4] border border-[#DFD1C2] p-3 mb-3 flex flex-wrap items-center justify-between gap-2"
            >
              <span class="text-xs font-bold text-[#1E1B18] truncate max-w-[260px]">
                📎 Lampiran Pembimbing: {{ ev.documentName }}
              </span>
              <div class="flex flex-wrap gap-1.5 no-print">
                <button
                  class="btn btn-sm btn-quiet !py-1 !px-3 !text-xs"
                  type="button"
                  @click="
                    openPreview({
                      badge: '📎 Dokumen Penilaian (Lampiran Pembimbing)',
                      title: ev.internName,
                      fileName: ev.documentName,
                      mimeType: ev.documentMime,
                      viewUrl: `/api/evaluations/${encodeURIComponent(ev.id)}/document`,
                      downloadUrl: `/api/evaluations/${encodeURIComponent(ev.id)}/document?download=1`,
                    })
                  "
                >
                  👁️ Lihat
                </button>
                <a class="btn btn-sm btn-secondary !py-1 !px-3 !text-xs" :href="`/api/evaluations/${encodeURIComponent(ev.id)}/document?download=1`" download>
                  ⬇️ Unduh
                </a>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EAE0D5]">
              <span class="text-[11px] font-semibold text-[#6E6257]">
                Diperbarui: {{ formatDateID(ev.updatedAt.slice(0, 10), true) }}
              </span>
              <div class="flex flex-wrap gap-1.5 no-print">
                <button class="btn btn-sm btn-secondary" type="button" @click="emit('printFilled', ev)">
                  🖨️ Cetak Hasil Penilaian
                </button>
                <button class="btn btn-sm btn-quiet" type="button" @click="startEditEval(ev)">✏️ Edit</button>
                <button
                  class="btn btn-sm btn-quiet"
                  type="button"
                  @click="deleteConfirm = { kind: 'evaluation', id: ev.id, label: ev.internName }"
                >
                  🗑️ Hapus
                </button>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>

    <!-- Lightbox Pratinjau Dokumen / Template -->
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
                <span class="chip chip-ink">{{ preview.badge }}</span>
                <h3 class="font-black text-lg text-[#1E1B18] m-0 mt-1.5 break-all">{{ preview.fileName || preview.title }}</h3>
              </div>
              <button class="btn btn-sm btn-quiet shrink-0" type="button" aria-label="Tutup" @click="preview = null">✕</button>
            </div>

            <div class="rounded-[24px] border-2 border-[#DFD1C2] bg-[#FFFFFF] p-3 mb-4 overflow-hidden">
              <iframe
                v-if="isPdfMime(preview.mimeType, preview.fileName)"
                :src="preview.viewUrl"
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
                <p v-else class="text-center text-xs text-[#6E6257] py-8">Gunakan tombol Unduh di bawah untuk membuka dokumen Word ini.</p>
              </div>
              <div v-else class="py-10 text-center text-xs text-[#6E6257]">
                Pratinjau tidak tersedia. Gunakan tombol <strong>Unduh</strong> di bawah.
              </div>
            </div>

            <div class="flex flex-wrap justify-end gap-2">
              <a
                v-if="isPdfMime(preview.mimeType, preview.fileName) || isImageMime(preview.mimeType, preview.fileName)"
                class="btn btn-sm btn-quiet"
                :href="preview.viewUrl"
                target="_blank"
                rel="noopener noreferrer"
              >
                ↗️ Buka di Tab Baru
              </a>
              <a class="btn btn-sm btn-primary" :href="preview.downloadUrl" download>⬇️ Unduh Dokumen</a>
              <button class="btn btn-sm btn-secondary" type="button" @click="preview = null">Tutup</button>
            </div>
          </div>
        </div>
      </Teleport>

      <!-- Delete Confirmation Dialog -->
      <Teleport to="body">
        <div
          v-if="deleteConfirm"
          class="modal-backdrop modal-backdrop--top no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          @click.self="deleteConfirm = null"
        >
          <div ref="deletePanelRef" tabindex="-1" class="modal-panel !max-w-md rounded-[28px] bg-[#FAF7F2] border-2 border-[#DFD1C2] p-6 rise-in">
            <span class="chip chip-outline">Konfirmasi Hapus</span>
            <h3 id="delete-confirm-title" class="font-black text-xl text-[#1E1B18] mt-3 mb-2">
              {{ deleteConfirm.kind === 'template' ? 'Hapus template penilaian ini?' : 'Hapus data penilaian kinerja ini?' }}
            </h3>
            <p class="text-sm text-[#4A433C] m-0 leading-relaxed">
              <strong>{{ deleteConfirm.label }}</strong> beserta berkas yang terhubung akan dihapus permanen dari database TiDB.
            </p>
            <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-[#EAE0D5]">
              <button class="btn btn-sm btn-quiet" type="button" :disabled="deleting" @click="deleteConfirm = null">Batal</button>
              <button class="btn btn-sm btn-primary" type="button" :disabled="deleting" @click="handleConfirmDelete">
                {{ deleting ? 'Menghapus…' : 'Ya, Hapus Permanen' }}
              </button>
            </div>
          </div>
        </div>
      </Teleport>
    </ClientOnly>
  </section>
</template>
