<script setup lang="ts">
import {
  EVALUATION_CRITERIA,
  formatDateID,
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
  printEvaluation: [evaluation: PerformanceEvaluation]
}>()

const templates = ref<EvaluationTemplate[]>([])
const finalEvaluations = ref<PerformanceEvaluation[]>([])
const internSubmission = ref<PerformanceEvaluation | null>(null)
const loading = ref(false)
const toastMsg = ref('')
const errorMsg = ref('')

// Step 2: Re-upload completed signed evaluation document
const replacingDoc = ref(false)
const confirmedSigned = ref(false)
const uploading = ref(false)
const readingFile = ref(false)
const selectedFileName = ref('')
const selectedMimeType = ref('')
const selectedFileData = ref('')
const fileInputRef = ref<HTMLInputElement | null>(null)

// Optional camera capture for photographing signed evaluation sheet
const showCamera = ref(false)
const { videoRef, active: camActive, captured: camCaptured, error: camError, starting: camStarting, supported: camSupported, start: startCam, capture: captureCam, retake: retakeCam, stopTracks } = useGuideCamera()

// Lightbox & delete confirm modal
interface PreviewState {
  badge: string
  fileName: string
  mimeType: string
  viewUrl: string
  downloadUrl: string
}
const preview = ref<PreviewState | null>(null)
const previewPanelRef = ref<HTMLElement | null>(null)
const previewDocxBlocks = ref<DocxBlock[] | null>(null)
const previewDocxLoading = ref(false)
const showDeleteConfirm = ref(false)
const deletePanelRef = ref<HTMLElement | null>(null)
const deletingDoc = ref(false)

const activeTemplate = computed(() => templates.value[0] ?? null)
const canUploadSubmission = computed(() => Boolean(selectedFileData.value) && confirmedSigned.value && !readingFile.value)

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

async function loadData() {
  loading.value = true
  try {
    const [tplRes, evalRes] = await Promise.all([
      $fetch<{ ok: boolean; templates: EvaluationTemplate[] }>('/api/evaluation-templates'),
      $fetch<{
        ok: boolean
        evaluations: PerformanceEvaluation[]
        internSubmission: PerformanceEvaluation | null
      }>('/api/evaluations', { query: { role: 'magang' } }),
    ])
    templates.value = tplRes.templates ?? []
    finalEvaluations.value = evalRes.evaluations ?? []
    internSubmission.value = evalRes.internSubmission ?? null
  } catch {
    errorMsg.value = 'Gagal memuat data penilaian kinerja dari database.'
  } finally {
    loading.value = false
  }
}

function resetUploadSelection() {
  selectedFileName.value = ''
  selectedMimeType.value = ''
  selectedFileData.value = ''
  confirmedSigned.value = false
  readingFile.value = false
  showCamera.value = false
  stopTracks()
  if (fileInputRef.value) fileInputRef.value.value = ''
}

function onSubmissionFileChange(event: Event) {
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
    errorMsg.value = 'Ukuran dokumen maksimal 4 MB.'
    input.value = ''
    return
  }

  readingFile.value = true
  selectedFileName.value = file.name
  selectedMimeType.value = file.type || (isPdf ? 'application/pdf' : 'image/jpeg')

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
          selectedFileData.value = canvas.toDataURL('image/jpeg', 0.84)
          selectedMimeType.value = 'image/jpeg'
        } else {
          selectedFileData.value = raw
        }
        readingFile.value = false
      }
      img.onerror = () => {
        selectedFileData.value = raw
        readingFile.value = false
      }
      img.src = raw
    } else {
      selectedFileData.value = raw
      readingFile.value = false
    }
  }
  reader.onerror = () => {
    readingFile.value = false
    errorMsg.value = 'Gagal membaca berkas dokumen.'
  }
  reader.readAsDataURL(file)
}

function useCapturedPhoto() {
  if (!camCaptured.value) return
  selectedFileName.value = `penilaian-bertanda-tangan-${new Date().toISOString().slice(0, 10)}.jpg`
  selectedMimeType.value = 'image/jpeg'
  selectedFileData.value = camCaptured.value
  showCamera.value = false
  stopTracks()
}

async function submitSignedEvaluationDoc() {
  errorMsg.value = ''
  if (!selectedFileData.value) {
    errorMsg.value = 'Pilih atau foto dokumen penilaian bertanda tangan terlebih dahulu.'
    return
  }
  if (!confirmedSigned.value) {
    errorMsg.value = 'Centang kotak konfirmasi bahwa dokumen sudah diisi dan ditandatangani pihak tempat magang.'
    return
  }

  uploading.value = true
  try {
    const res = await $fetch<{ ok: boolean; evaluation: PerformanceEvaluation | null }>('/api/evaluations/submit-document', {
      method: 'POST',
      body: {
        evaluationId: internSubmission.value?.id || finalEvaluations.value[0]?.id || '',
        internName: props.profile.namaLengkap,
        internNim: props.profile.nimInstansi,
        companyName: props.profile.divisiPosisi.split('·')[0]?.trim() || 'Tempat Magang',
        periodLabel: 'Bulan 1–3',
        fileName: selectedFileName.value,
        mimeType: selectedMimeType.value,
        fileData: selectedFileData.value,
        confirmed: confirmedSigned.value,
      },
    })
    if (res.evaluation) {
      internSubmission.value = res.evaluation
    }
    replacingDoc.value = false
    resetUploadSelection()
    flash('Dokumen penilaian bertanda tangan berhasil diunggah dan tersimpan permanen di database.')
  } catch (err: unknown) {
    const fetchErr = err as { data?: { statusMessage?: string }; message?: string }
    errorMsg.value = fetchErr?.data?.statusMessage || fetchErr?.message || 'Gagal mengunggah dokumen penilaian.'
  } finally {
    uploading.value = false
  }
}

async function deleteSubmittedDoc() {
  if (!internSubmission.value) return
  deletingDoc.value = true
  try {
    await $fetch(`/api/evaluations/${encodeURIComponent(internSubmission.value.id)}/submit-document`, {
      method: 'DELETE',
    })
    internSubmission.value = null
    showDeleteConfirm.value = false
    replacingDoc.value = false
    resetUploadSelection()
    flash('Dokumen penilaian yang diunggah telah dihapus.')
  } catch {
    errorMsg.value = 'Gagal menghapus dokumen.'
  } finally {
    deletingDoc.value = false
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

function printActiveTemplate() {
  if (!import.meta.client) return
  const tpl = activeTemplate.value
  if (!tpl) {
    emit('printBlank')
    return
  }
  const url = `/api/evaluation-templates/${encodeURIComponent(tpl.id)}/file`
  if (isPdfMime(tpl.mimeType, tpl.fileName) || isImageMime(tpl.mimeType, tpl.fileName)) {
    void openPdfFromAssetUrl(url, {
      title: tpl.title,
      subtitle: `Template Dokumen Penilaian dari Dosen · ${tpl.fileName}`,
      filename: tpl.fileName,
      isImage: isImageMime(tpl.mimeType, tpl.fileName),
    })
    return
  }
  void openPreview({
    badge: '📄 Template Penilaian dari Dosen',
    fileName: tpl.fileName,
    mimeType: tpl.mimeType,
    viewUrl: url,
    downloadUrl: `${url}?download=1`,
  })
}

useModalA11y(computed(() => !!preview.value), () => (preview.value = null), previewPanelRef)
useModalA11y(computed(() => showDeleteConfirm.value), () => (showDeleteConfirm.value = false), deletePanelRef)

onMounted(() => {
  void loadData()
})

onBeforeUnmount(stopTracks)
</script>

<template>
  <section id="penilaian-kinerja" class="space-y-4">
    <!-- UNIFIED CARD: Step 1 & Step 2 Side-by-Side on Desktop -->
    <div class="rounded-[22px] bg-[#FAF7F2] border border-[#DFD1C2] shadow-[0_6px_18px_rgba(42,38,35,0.04)] p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-2.5 mb-3.5">
        <div>
          <span class="chip chip-ink">⭐ PENILAIAN KINERJA</span>
          <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5">
            Template &amp; Pengumpulan Dokumen Penilaian Kinerja
          </h2>
          <p class="text-xs text-[#4A433C] m-0 mt-0.5 max-w-2xl leading-snug">
            Unduh/cetak template dari dosen, minta pembimbing tempat magang mengisi &amp; menandatanganinya, lalu unggah kembali di sebelah kanan.
          </p>
        </div>
        <button class="btn btn-sm btn-quiet no-print" type="button" :disabled="loading" @click="loadData">
          {{ loading ? 'Memuat…' : '↻ Perbarui' }}
        </button>
      </div>

      <div
        v-if="toastMsg"
        class="toast-pill rise-in rounded-full bg-[#1E1B18] text-[#FAF7F2] px-4 py-2 mb-3 font-bold text-xs inline-flex items-center gap-2 no-print"
      >
        <span>✓</span>
        <span>{{ toastMsg }}</span>
      </div>

      <p
        v-if="errorMsg"
        class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-xl px-3.5 py-2.5 mb-3"
      >
        ⚠️ {{ errorMsg }}
      </p>

      <div class="grid lg:grid-cols-12 gap-4 items-start">
      <!-- STEP 1: Akses & Cetak Template Penilaian dari Dosen -->
      <div class="lg:col-span-5">
        <span class="chip chip-accent mb-2.5">LANGKAH 1 · TEMPLATE DARI DOSEN</span>

        <div v-if="activeTemplate" class="rounded-[18px] bg-[#FFFFFF] border border-[#DFD1C2] p-4">
          <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span class="chip chip-ink">Template Resmi</span>
            <span class="chip truncate max-w-[190px]">{{ activeTemplate.fileName }}</span>
          </div>
          <h3 class="font-black text-sm sm:text-base text-[#1E1B18] m-0">{{ activeTemplate.title }}</h3>
          <p v-if="activeTemplate.notes" class="text-xs text-[#4A433C] leading-snug m-0 mt-1">
            {{ activeTemplate.notes }}
          </p>
          <p class="text-[10.5px] font-semibold text-[#6E6257] m-0 mt-1.5">
            Diperbarui: {{ formatDateID(activeTemplate.updatedAt.slice(0, 10), true) }}
          </p>

          <div class="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-[#EAE0D5] no-print">
            <button
              class="btn btn-sm btn-quiet"
              type="button"
              @click="
                openPreview({
                  badge: '📄 Template Penilaian dari Dosen',
                  fileName: activeTemplate.fileName,
                  mimeType: activeTemplate.mimeType,
                  viewUrl: `/api/evaluation-templates/${encodeURIComponent(activeTemplate.id)}/file`,
                  downloadUrl: `/api/evaluation-templates/${encodeURIComponent(activeTemplate.id)}/file?download=1`,
                })
              "
            >
              👁️ Lihat
            </button>
            <a
              class="btn btn-sm btn-primary"
              :href="`/api/evaluation-templates/${encodeURIComponent(activeTemplate.id)}/file?download=1`"
              download
            >
              ⬇️ Unduh
            </a>
            <button class="btn btn-sm btn-secondary" type="button" @click="printActiveTemplate">
              🖨️ Cetak
            </button>
          </div>
        </div>

        <div v-else class="rounded-[18px] bg-[#F3ECE4] border border-[#DFD1C2] p-4 space-y-3">
          <div>
            <p class="font-black text-sm text-[#1E1B18] m-0">Belum ada template khusus dari dosen</p>
            <p class="text-xs text-[#4A433C] m-0 mt-1 leading-snug">
              Kamu tetap bisa mencetak <strong>Template Penilaian Bawaan</strong> (lengkap dengan rubrik dan kolom tanda tangan + stempel instansi).
            </p>
          </div>
          <button class="btn btn-sm btn-secondary no-print" type="button" @click="emit('printBlank')">
            🖨️ Cetak Template Bawaan
          </button>
        </div>
      </div>

      <!-- STEP 2: Unggah Kembali Dokumen Penilaian yang Sudah Diisi & Ditandatangani -->
      <div class="lg:col-span-7">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span class="chip chip-accent">LANGKAH 2 · UNGGAH DOKUMEN BERTANDA TANGAN</span>
          <span v-if="internSubmission?.hasSubmittedDocument" class="chip chip-ink">Sudah Diunggah ✓</span>
        </div>

        <!-- Saved Uploaded Document Card -->
        <div
          v-if="internSubmission?.hasSubmittedDocument && !replacingDoc"
          class="rounded-[18px] bg-[#FFFFFF] border border-[#DFD1C2] p-4"
        >
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 mb-1">
                <span class="chip chip-ink">Sudah Diunggah ✓</span>
                <span v-if="internSubmission.submittedAt" class="text-[11px] font-semibold text-[#6E6257]">
                  {{ formatDateID(internSubmission.submittedAt.slice(0, 10), true) }}
                </span>
              </div>
              <p class="font-black text-sm text-[#1E1B18] m-0 break-all">
                {{ isPdfMime(internSubmission.submittedMimeType, internSubmission.submittedFileName) ? '📑' : '📸' }}
                {{ internSubmission.submittedFileName }}
              </p>
              <p class="text-[11.5px] text-[#4A433C] m-0 mt-1">
                Tersimpan permanen di TiDB dan langsung dapat diperiksa pembimbing.
              </p>
            </div>

            <div class="flex flex-wrap gap-1.5 no-print">
              <button
                class="btn btn-sm btn-quiet"
                type="button"
                @click="
                  openPreview({
                    badge: '✍️ Dokumen Penilaian Bertanda Tangan (Unggahanmu)',
                    fileName: internSubmission.submittedFileName,
                    mimeType: internSubmission.submittedMimeType,
                    viewUrl: `/api/evaluations/${encodeURIComponent(internSubmission.id)}/submitted-document`,
                    downloadUrl: `/api/evaluations/${encodeURIComponent(internSubmission.id)}/submitted-document?download=1`,
                  })
                "
              >
                👁️ Lihat
              </button>
              <a
                class="btn btn-sm btn-secondary"
                :href="`/api/evaluations/${encodeURIComponent(internSubmission.id)}/submitted-document?download=1`"
                download
              >
                ⬇️ Unduh
              </a>
              <button class="btn btn-sm btn-quiet" type="button" @click="replacingDoc = true">🔄 Ganti</button>
              <button class="btn btn-sm btn-quiet" type="button" @click="showDeleteConfirm = true">🗑️ Hapus</button>
            </div>
          </div>
        </div>

        <!-- Upload / Replace Form -->
        <div v-else class="rounded-[18px] bg-[#FFFFFF] border border-[#DFD1C2] p-4 space-y-3">
          <p class="text-xs text-[#4A433C] m-0 leading-snug">
            Unggah scan PDF atau foto jelas lembar penilaian yang sudah <strong>diisi, ditandatangani, dan distempel</strong> tempat magang (PDF/JPG/PNG · maks. 4 MB).
          </p>

          <div class="grid sm:grid-cols-2 gap-3 items-start">
            <div>
              <label class="dashed-drop block p-3.5 text-center cursor-pointer">
                <span class="text-2xl block">📂</span>
                <span class="font-black text-xs text-[#1E1B18] block mt-1">Pilih File PDF, JPG, atau PNG</span>
                <span class="text-[11px] text-[#6E6257] block mt-0.5">Maksimal 4 MB · Tersimpan permanen</span>
                <input
                  ref="fileInputRef"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  class="hidden"
                  @change="onSubmissionFileChange"
                />
              </label>

              <div v-if="selectedFileName" class="mt-2 rounded-xl bg-[#EFE6DC] border border-[#DFD1C2] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span class="font-bold text-[#1E1B18] truncate">📎 {{ selectedFileName }}</span>
                <button class="btn btn-sm btn-quiet !py-0.5 !px-2 !text-[11px]" type="button" @click="resetUploadSelection">
                  ✕
                </button>
              </div>
            </div>

            <!-- Optional Camera Capture -->
            <div class="rounded-[16px] bg-[#F3ECE4] border border-[#DFD1C2] p-3">
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <p class="field-label m-0">Foto via kamera</p>
                <button
                  class="btn btn-sm btn-quiet !py-1 !px-2.5 !text-[11px]"
                  type="button"
                  @click="showCamera = !showCamera; if (!showCamera) stopTracks()"
                >
                  {{ showCamera ? 'Tutup' : '📷 Kamera' }}
                </button>
              </div>

              <div v-if="showCamera" class="space-y-2">
                <div class="camera-stage relative rounded-xl border border-[#DFD1C2] bg-[#1E1B18] overflow-hidden aspect-[4/3] grid place-items-center">
                  <video v-show="!camCaptured && camSupported && camActive" ref="videoRef" class="w-full h-full object-cover" autoplay playsinline muted></video>
                  <img v-if="camCaptured" :src="camCaptured" alt="Hasil foto dokumen penilaian" class="w-full h-full object-cover" />
                  <p v-if="!camCaptured && !camActive" class="text-[11px] text-[#FAF7F2] px-3 text-center m-0">
                    {{ camSupported ? 'Tekan Nyalakan Kamera untuk memotret dokumen.' : 'Kamera tidak tersedia.' }}
                  </p>
                </div>
                <p v-if="camError" class="text-xs font-bold text-[#1E1B18] m-0">{{ camError }}</p>
                <div class="flex flex-wrap gap-1.5">
                  <button v-if="!camCaptured && !camActive" class="btn btn-sm btn-primary" type="button" :disabled="camStarting" @click="startCam">
                    {{ camStarting ? 'Menyalakan…' : 'Nyalakan' }}
                  </button>
                  <button v-if="!camCaptured && camActive" class="btn btn-sm btn-quiet" type="button" @click="stopTracks">Matikan</button>
                  <button v-if="!camCaptured && camActive" class="btn btn-sm btn-primary" type="button" @click="captureCam">Ambil Foto</button>
                  <button v-if="camCaptured" class="btn btn-sm btn-quiet" type="button" @click="retakeCam">Ulang</button>
                  <button v-if="camCaptured" class="btn btn-sm btn-primary" type="button" @click="useCapturedPhoto">Gunakan</button>
                </div>
              </div>
              <p v-else class="text-[11px] text-[#6E6257] m-0 leading-snug">
                Potret langsung lembar penilaian kertas yang sudah ditandatangani.
              </p>
            </div>
          </div>

          <!-- Required Confirmation Checkbox -->
          <label class="flex items-start gap-2 rounded-xl bg-[#F3ECE4] border border-[#DFD1C2] p-2.5 text-xs font-bold text-[#1E1B18] cursor-pointer">
            <button
              type="button"
              class="checkbox-box !w-5 !h-5 !flex-[0_0_20px] mt-0.5"
              :class="{ 'checkbox-box--done': confirmedSigned }"
              :aria-pressed="confirmedSigned"
              @click="confirmedSigned = !confirmedSigned"
            >
              {{ confirmedSigned ? '✓' : '' }}
            </button>
            <span class="leading-snug">
              Saya memastikan dokumen penilaian ini sudah diisi dan ditandatangani oleh pihak tempat magang.
            </span>
          </label>

          <div class="flex flex-wrap items-center gap-2 no-print">
            <button
              class="btn btn-sm btn-primary"
              type="button"
              :disabled="!canUploadSubmission || uploading"
              @click="submitSignedEvaluationDoc"
            >
              {{ uploading ? 'Mengunggah…' : readingFile ? 'Memproses…' : 'Unggah Dokumen Penilaian →' }}
            </button>
            <button
              v-if="replacingDoc"
              class="btn btn-sm btn-quiet"
              type="button"
              @click="replacingDoc = false; resetUploadSelection()"
            >
              Batal
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>

    <!-- FINAL EVALUATION RESULT CARD -->
    <div class="rounded-[22px] bg-[#FAF7F2] border border-[#DFD1C2] shadow-[0_6px_18px_rgba(42,38,35,0.04)] p-4 sm:p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <span class="chip chip-accent">📊 HASIL PENILAIAN AKHIR</span>
          <h3 class="font-black text-base sm:text-lg text-[#1E1B18] m-0 mt-1">Rekap Nilai &amp; Catatan Pembimbing</h3>
        </div>
      </div>

      <div v-if="!finalEvaluations.length" class="rounded-[18px] bg-[#F3ECE4] border border-[#DFD1C2] p-5 text-center">
        <p class="font-black text-sm text-[#1E1B18] m-0">📋 Penilaian kinerja sedang disiapkan oleh pembimbing</p>
        <p class="text-xs text-[#4A433C] max-w-lg mx-auto mt-1 mb-0 leading-snug">
          Setelah pembimbing memverifikasi dokumen dan menandai penilaian sebagai <strong>Final</strong>, rincian nilai akhir dan predikatmu akan tampil di sini.
        </p>
      </div>

      <div v-else class="space-y-4">
        <article
          v-for="ev in finalEvaluations"
          :key="ev.id"
          class="rounded-[20px] bg-[#FFFFFF] border border-[#DFD1C2] p-4"
        >
          <div class="flex flex-wrap items-start justify-between gap-3 mb-3.5">
            <div>
              <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
                <span class="chip chip-ink">✓ Penilaian Final</span>
                <span class="chip chip-accent">{{ ev.periodLabel }}</span>
              </div>
              <h4 class="font-black text-lg text-[#1E1B18] m-0">{{ ev.internName }}</h4>
              <p class="text-xs text-[#4A433C] m-0 mt-0.5">
                {{ ev.internNim ? `${ev.internNim} · ` : '' }}{{ ev.companyName }}
              </p>
            </div>

            <div class="rounded-[16px] bg-[#F3ECE4] border border-[#DFD1C2] px-4 py-2 text-center shrink-0">
              <p class="text-[9.5px] font-extrabold tracking-wider text-[#6E6257] m-0">NILAI AKHIR</p>
              <p class="font-black text-2xl text-[#1E1B18] m-0 leading-tight">{{ ev.finalScore.toFixed(1) }}</p>
              <span class="chip chip-ink mt-1">{{ ev.predicate }}</span>
            </div>
          </div>

          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-3.5">
            <div
              v-for="item in EVALUATION_CRITERIA"
              :key="item.key"
              class="rounded-xl bg-[#FAF7F2] border border-[#E2D4C5] p-2.5"
            >
              <div class="flex items-center justify-between gap-2 text-xs font-bold text-[#1E1B18] mb-1">
                <span class="truncate">{{ item.label }}</span>
                <span class="font-black shrink-0">{{ ev.scores[item.key] }}</span>
              </div>
              <div class="h-2 rounded-full bg-[#EFE6DC] border border-[#DFD1C2] overflow-hidden">
                <div class="progress-fill h-full rounded-full bg-[#1E1B18]" :style="{ width: `${ev.scores[item.key]}%` }"></div>
              </div>
            </div>
          </div>

          <div v-if="ev.notes" class="rounded-xl bg-[#F3ECE4] border border-[#DFD1C2] p-3 mb-3.5">
            <p class="field-label m-0 mb-0.5">💬 Catatan &amp; Rekomendasi Pembimbing</p>
            <p class="text-xs text-[#1E1B18] whitespace-pre-line m-0 leading-relaxed">{{ ev.notes }}</p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EAE0D5] no-print">
            <span class="text-xs font-semibold text-[#6E6257]">
              Disahkan pada {{ formatDateID(ev.updatedAt.slice(0, 10), true) }}
            </span>
            <div class="flex flex-wrap gap-1.5">
              <button class="btn btn-sm btn-secondary" type="button" @click="emit('printEvaluation', ev)">
                🖨️ Cetak Rekap Penilaian
              </button>
              <a
                v-if="ev.hasDocument"
                class="btn btn-sm btn-primary"
                :href="`/api/evaluations/${encodeURIComponent(ev.id)}/document?download=1`"
                download
              >
                ⬇️ Unduh Lampiran Dosen
              </a>
            </div>
          </div>
        </article>
      </div>
    </div>

    <!-- Lightbox Pratinjau Template / Dokumen -->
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
                <h3 class="font-black text-lg text-[#1E1B18] m-0 mt-1.5 break-all">{{ preview.fileName }}</h3>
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
                <p v-else class="text-center text-xs text-[#6E6257] py-8">Gunakan tombol Unduh di bawah untuk membuka file Word.</p>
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

      <!-- Delete Confirmation Modal for Intern's Uploaded Document -->
      <Teleport to="body">
        <div
          v-if="showDeleteConfirm && internSubmission"
          class="modal-backdrop modal-backdrop--top no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="del-sub-title"
          @click.self="showDeleteConfirm = false"
        >
          <div ref="deletePanelRef" tabindex="-1" class="modal-panel !max-w-md rounded-[28px] bg-[#FAF7F2] border-2 border-[#DFD1C2] p-6 rise-in">
            <span class="chip chip-outline">Konfirmasi Hapus</span>
            <h3 id="del-sub-title" class="font-black text-xl text-[#1E1B18] mt-3 mb-2">
              Hapus dokumen penilaian yang diunggah?
            </h3>
            <p class="text-sm text-[#4A433C] m-0 leading-relaxed">
              Berkas <strong>{{ internSubmission.submittedFileName }}</strong> akan dihapus dari database. Kamu dapat mengunggah dokumen baru kapan saja.
            </p>
            <div class="flex justify-end gap-2 mt-6 pt-4 border-t border-[#EAE0D5]">
              <button class="btn btn-sm btn-quiet" type="button" :disabled="deletingDoc" @click="showDeleteConfirm = false">Batal</button>
              <button class="btn btn-sm btn-primary" type="button" :disabled="deletingDoc" @click="deleteSubmittedDoc">
                {{ deletingDoc ? 'Menghapus…' : 'Ya, Hapus Dokumen' }}
              </button>
            </div>
          </div>
        </div>
      </Teleport>
    </ClientOnly>
  </section>
</template>
