<script setup lang="ts">
import { formatDateID, STATUS_OPTIONS, type Attachment, type DailyLog, type LogStatus } from '#shared/types/internship'
import { parseDocxBytes, type DocxBlock } from '~/utils/docxPreview'

const props = defineProps<{ open: boolean; log: DailyLog | null }>()
const emit = defineEmits<{ close: [] }>()

const store = useRekapinStore()
const status = ref<LogStatus>('Menunggu Review')
const feedback = ref('')
const reviewError = ref('')
const commentDraft = ref('')
const comments = computed(() => (props.log ? store.commentsForLog(props.log.id) : []))
const revisions = computed(() => (props.log ? store.revisionsForLog(props.log.id) : []))
const panelRef = ref<HTMLElement | null>(null)
const previewPanelRef = ref<HTMLElement | null>(null)
const previewAtt = ref<Attachment | null>(null)
const previewBlobUrl = ref('')
const previewText = ref('')
const previewDocxBlocks = ref<DocxBlock[] | null>(null)
const previewLoading = ref(false)
const previewError = ref('')
const downloadNotice = ref('')

function revokePreviewBlob() {
  if (previewBlobUrl.value && import.meta.client) {
    URL.revokeObjectURL(previewBlobUrl.value)
  }
  previewBlobUrl.value = ''
  previewText.value = ''
  previewDocxBlocks.value = null
  previewLoading.value = false
  previewError.value = ''
}

function isImageAttachment(att: Attachment): boolean {
  return att.mime.startsWith('image/') || att.dataUrl.startsWith('data:image/')
}

function isPdfAttachment(att: Attachment): boolean {
  return (
    att.mime === 'application/pdf' ||
    att.dataUrl.startsWith('data:application/pdf') ||
    att.name.toLowerCase().endsWith('.pdf')
  )
}

function isDocxAttachment(att: Attachment): boolean {
  return (
    att.mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    att.name.toLowerCase().endsWith('.docx')
  )
}

function isTextAttachment(att: Attachment): boolean {
  return (
    att.mime.startsWith('text/') ||
    att.dataUrl.startsWith('data:text/') ||
    att.name.toLowerCase().endsWith('.txt')
  )
}

function canOpenInlineInTab(att: Attachment): boolean {
  return !!att.dataUrl && (isImageAttachment(att) || isPdfAttachment(att))
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } | null {
  if (!dataUrl.startsWith('data:')) return null
  const commaIdx = dataUrl.indexOf(',')
  if (commaIdx < 0) return null
  const header = dataUrl.slice(5, commaIdx)
  const payload = dataUrl.slice(commaIdx + 1)
  const mime = header.split(';')[0] || 'application/octet-stream'

  try {
    if (header.includes(';base64')) {
      const binary = globalThis.atob(payload)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      return { bytes, mime }
    }
    const decoded = new TextEncoder().encode(decodeURIComponent(payload))
    return { bytes: decoded, mime }
  } catch {
    return null
  }
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob | null {
  const parsed = dataUrlToBytes(dataUrl)
  if (!parsed) return null
  const copy = new Uint8Array(parsed.bytes.byteLength)
  copy.set(parsed.bytes)
  return new Blob([copy.buffer], { type: parsed.mime || fallbackMime })
}

async function openAttachmentPreview(att: Attachment) {
  revokePreviewBlob()
  downloadNotice.value = ''
  previewAtt.value = att
  await nextTick()
  if (previewPanelRef.value) {
    previewPanelRef.value.scrollTop = 0
    previewPanelRef.value.focus({ preventScroll: true })
  }

  if (!att.dataUrl || !import.meta.client) return

  if (isDocxAttachment(att)) {
    previewLoading.value = true
    try {
      const parsed = dataUrlToBytes(att.dataUrl)
      if (!parsed) {
        previewError.value = 'Gagal membaca isi berkas Word.'
        return
      }
      const docx = await parseDocxBytes(parsed.bytes)
      if (docx && docx.blocks.length) {
        previewDocxBlocks.value = docx.blocks
      } else {
        previewError.value = 'Dokumen Word tidak memiliki teks yang dapat dipratinjau atau formatnya terproteksi.'
      }
    } catch {
      previewError.value = 'Gagal memuat pratinjau dokumen Word.'
    } finally {
      previewLoading.value = false
    }
    return
  }

  const blob = dataUrlToBlob(att.dataUrl, att.mime)
  if (blob) {
    previewBlobUrl.value = URL.createObjectURL(blob)
    if (isTextAttachment(att)) {
      previewText.value = await blob.text().catch(() => '')
    }
  }
}

function closeAttachmentPreview() {
  revokePreviewBlob()
  previewAtt.value = null
}

function downloadAttachment(att: Attachment) {
  if (!import.meta.client) return
  if (!att.dataUrl) {
    downloadNotice.value = `Isi berkas "${att.name}" tidak tersedia untuk diunduh (hanya metadata tersimpan).`
    return
  }

  const blob = dataUrlToBlob(att.dataUrl, att.mime)
  const href = blob ? URL.createObjectURL(blob) : att.dataUrl
  const a = document.createElement('a')
  a.href = href
  a.download = att.name || 'lampiran'
  a.click()
  if (blob) {
    window.setTimeout(() => URL.revokeObjectURL(href), 1000)
  }
  downloadNotice.value = `Mengunduh "${att.name}"…`
  window.setTimeout(() => {
    downloadNotice.value = ''
  }, 2400)
}

function openInNewTab(att: Attachment) {
  if (!import.meta.client || !canOpenInlineInTab(att)) return
  const blob = dataUrlToBlob(att.dataUrl, att.mime)
  if (!blob) return
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank', 'noopener,noreferrer')
  window.setTimeout(() => URL.revokeObjectURL(url), 60000)
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      closeAttachmentPreview()
      downloadNotice.value = ''
      return
    }
    if (!props.log) return
    status.value = props.log.status
    feedback.value = props.log.feedback
    reviewError.value = ''
    commentDraft.value = ''
    downloadNotice.value = ''
  },
  { immediate: true },
)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && previewAtt.value) {
    event.stopPropagation()
    closeAttachmentPreview()
  }
}

onMounted(() => {
  if (import.meta.client) window.addEventListener('keydown', onKeydown, true)
})

onBeforeUnmount(() => {
  revokePreviewBlob()
  if (import.meta.client) window.removeEventListener('keydown', onKeydown, true)
})

const REVISION_TEMPLATES = [
  'Tanda tangan tempat magang belum terlihat jelas, mohon unggah ulang.',
  'Foto atau scan berkas harian kurang jelas/terpotong, mohon unggah ulang yang lebih tajam.',
  'Mohon lengkapi rincian hasil kerja serta kendala dan solusinya hari ini.',
]

function applyRevisionTemplate(text: string) {
  status.value = 'Perlu Revisi'
  if (!feedback.value.trim()) {
    feedback.value = text
  } else if (!feedback.value.includes(text)) {
    feedback.value = `${feedback.value.trim()}\n${text}`
  }
}

function submit() {
  if (!props.log) return
  const result = store.reviewLog(props.log.id, status.value, feedback.value)
  if (!result.ok) {
    reviewError.value = result.error ?? 'Review belum bisa disimpan.'
    return
  }
  emit('close')
}

function submitComment() {
  if (!props.log) return
  const result = store.addLogComment(props.log.id, commentDraft.value)
  if (!result.ok) return
  commentDraft.value = ''
}

function statusClass(s: LogStatus) {
  return s === 'Disetujui' ? 'btn-primary' : s === 'Perlu Revisi' || s === 'Menunggu Review' ? 'btn-secondary' : 'btn-quiet'
}

useModalA11y(toRef(props, 'open'), () => emit('close'), panelRef, () => props.open && !previewAtt.value)
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <div v-if="open && log" class="modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="review-title" @click.self="emit('close')">
        <div ref="panelRef" tabindex="-1" class="modal-panel notebook-card notebook-card--static !rounded-[32px] p-6 md:p-7 rise-in">
      <div class="flex items-start justify-between gap-3 mb-5">
        <div>
          <span class="chip chip-accent">🔍 REVIEW LOGBOOK</span>
          <h2 id="review-title" class="font-black text-2xl text-[#1E1B18] mt-2 mb-1">{{ formatDateID(log.date, true) }}</h2>
          <p class="text-sm text-[#4A433C] m-0">Status saat ini: <strong class="text-[#1E1B18]">{{ log.status }}</strong></p>
        </div>
        <button class="btn btn-sm btn-quiet" type="button" aria-label="Tutup" @click="emit('close')">✕</button>
      </div>

      <div class="grid md:grid-cols-2 gap-3.5 text-sm mb-5">
        <div class="notebook-card notebook-card--flat bg-[#F3EAE0] p-4">
          <p class="field-label m-0">Aktivitas</p>
          <p class="whitespace-pre-line text-[#1E1B18] m-0 mt-1">{{ log.aktivitas || '—' }}</p>
        </div>
        <div class="notebook-card notebook-card--flat bg-[#EFE6DC] p-4">
          <p class="field-label m-0">Hasil / Output</p>
          <p class="whitespace-pre-line text-[#1E1B18] m-0 mt-1">{{ log.hasil || '—' }}</p>
        </div>
        <div class="notebook-card notebook-card--flat bg-[#F3ECE4] p-4">
          <p class="field-label m-0">Kendala &amp; Solusi</p>
          <p class="whitespace-pre-line text-[#1E1B18] m-0 mt-1">{{ log.kendalaSolusi || '—' }}</p>
        </div>
        <div class="notebook-card notebook-card--flat bg-[#FFFFFF] p-4">
          <p class="field-label m-0">Jam Kerja &amp; Checklist</p>
          <p class="m-0 mt-1 font-bold text-[#1E1B18]">{{ log.jamKerja || '—' }}</p>
          <p v-for="item in log.checklist" :key="item.id" class="m-0 mt-1 text-xs text-[#4A433C]">
            {{ item.done ? '☑' : '☐' }} {{ item.label }}
          </p>
        </div>
      </div>

      <div>
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div class="flex flex-wrap items-center gap-2">
            <p class="field-label m-0">✍️ Berkas Harian Bertanda Tangan &amp; Lampiran ({{ log.attachments.length }})</p>
            <span
              v-if="log.attachments.some((a) => a.kind === 'bukti')"
              class="chip chip-ink"
            >
              Berkas Bertanda Tangan ✓
            </span>
            <span v-else class="chip chip-outline">Belum ada berkas bertanda tangan</span>
          </div>
          <span v-if="log.attachments.length" class="text-[11px] font-semibold text-[#6E6257]">
            Klik <strong>Lihat</strong> untuk verifikasi tanda tangan atau <strong>Unduh</strong>
          </span>
        </div>

        <p
          v-if="downloadNotice"
          class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-2xl px-3.5 py-2 mb-3"
        >
          {{ downloadNotice }}
        </p>

        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          <div
            v-for="att in log.attachments"
            :key="att.id"
            class="notebook-card notebook-card--flat bg-[#FFFFFF] p-3 flex flex-col justify-between"
          >
            <div>
              <button
                type="button"
                class="w-full p-0 border-0 bg-transparent cursor-pointer block text-left group"
                :aria-label="`Lihat pratinjau ${att.name}`"
                @click="openAttachmentPreview(att)"
              >
                <div class="relative overflow-hidden rounded-2xl border border-[#DFD1C2] bg-[#FAF7F2]">
                  <img
                    v-if="att.dataUrl && isImageAttachment(att)"
                    :src="att.dataUrl"
                    :alt="att.name"
                    class="w-full h-28 object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  <div v-else class="h-28 border-2 border-dashed border-[#CFC0AE] rounded-2xl grid place-items-center text-center px-2">
                    <div>
                      <span class="text-3xl block">{{ isPdfAttachment(att) ? '📑' : isDocxAttachment(att) ? '📝' : '📄' }}</span>
                      <span class="text-[10px] font-bold text-[#6E6257]">
                        {{ isPdfAttachment(att) ? 'Dokumen PDF' : isDocxAttachment(att) ? 'Dokumen Word (.docx)' : 'Dokumen' }}
                      </span>
                    </div>
                  </div>
                </div>
              </button>

              <span class="inline-block mt-2 rounded-full bg-[#EFE6DC] px-2.5 py-0.5 text-[10px] font-bold text-[#3B332C]">
                {{ att.kind === 'bukti' ? '✍️ Berkas Bertanda Tangan' : '📄 Dok. Pendukung' }}
              </span>
              <p class="text-[11px] font-black text-[#1E1B18] mt-1 truncate m-0" :title="att.name">
                {{ att.source === 'camera' ? '📷' : '📂' }} {{ att.name }}
              </p>
            </div>

            <div class="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-[#EAE0D5]">
              <button
                class="btn btn-sm btn-quiet flex-1 !py-1.5 !px-2.5 !text-[11px]"
                type="button"
                @click="openAttachmentPreview(att)"
              >
                👁️ Lihat
              </button>
              <button
                class="btn btn-sm btn-secondary flex-1 !py-1.5 !px-2.5 !text-[11px]"
                type="button"
                :disabled="!att.dataUrl"
                :title="att.dataUrl ? `Unduh ${att.name}` : 'Isi berkas tidak tersedia'"
                @click="downloadAttachment(att)"
              >
                ⬇️ Unduh
              </button>
            </div>
          </div>

          <div v-if="!log.attachments.length" class="col-span-full chip chip-outline">Belum ada bukti terlampir</div>
        </div>
      </div>

      <div class="mt-5">
        <p class="field-label">Ubah status</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="s in STATUS_OPTIONS"
            :key="s"
            type="button"
            class="btn btn-sm"
            :class="status === s ? statusClass(s) : 'btn-quiet'"
            @click="status = s"
          >
            {{ s === 'Disetujui' ? '✅' : s === 'Perlu Revisi' ? '↩️' : s === 'Menunggu Review' ? '⏳' : '✏️' }} {{ s }}
          </button>
        </div>

        <label class="field-label mt-4 block" for="review-feedback">Catatan untuk mahasiswa</label>
        <div v-if="status === 'Perlu Revisi'" class="mb-2.5">
          <p class="text-[11px] font-bold text-[#6E6257] m-0 mb-1.5">Template cepat alasan revisi:</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="tpl in REVISION_TEMPLATES"
              :key="tpl"
              type="button"
              class="btn btn-sm btn-quiet !text-[11px] !py-1 !px-3 text-left"
              @click="applyRevisionTemplate(tpl)"
            >
              + {{ tpl }}
            </button>
          </div>
        </div>
        <textarea id="review-feedback" v-model="feedback" class="field" placeholder="Tulis masukan yang spesifik dan ramah..."></textarea>
        <p v-if="reviewError" class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-2xl px-3.5 py-2 mt-2 mb-0">
          {{ reviewError }}
        </p>
      </div>

      <div v-if="revisions.length" class="mt-5">
        <p class="field-label">↩️ Riwayat Perubahan Status ({{ revisions.length }})</p>
        <div class="space-y-2 max-h-44 overflow-y-auto pr-1">
          <article v-for="revision in revisions" :key="revision.id" class="rounded-[16px] bg-[#F3EAE0] border border-[#DFD1C2] p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs font-black text-[#1E1B18] m-0">
                {{ revision.fromStatus }} → {{ revision.toStatus }}
              </p>
              <span class="text-[10px] font-semibold text-[#6E6257]">{{ formatDateID(revision.createdAt.slice(0, 10)) }}</span>
            </div>
            <p class="text-[11px] text-[#4A433C] leading-relaxed m-0 mt-1">{{ revision.note || `${revision.actorName} memperbarui status logbook.` }}</p>
          </article>
        </div>
      </div>

      <div class="mt-5">
        <p class="field-label">💬 Diskusi Logbook ({{ comments.length }})</p>
        <div class="space-y-2 max-h-44 overflow-y-auto pr-1 mb-2.5">
          <article v-for="comment in comments" :key="comment.id" class="rounded-[16px] bg-[#FAF7F2] border border-[#DFD1C2] p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs font-black text-[#1E1B18] m-0">{{ comment.author }} <span class="font-semibold text-[#6E6257]">· {{ comment.role === 'pembimbing' ? 'Pembimbing' : 'Mahasiswa' }}</span></p>
              <span class="text-[10px] font-semibold text-[#6E6257]">{{ formatDateID(comment.createdAt.slice(0, 10)) }}</span>
            </div>
            <p class="text-xs text-[#2A2623] leading-relaxed whitespace-pre-line m-0 mt-1">{{ comment.body }}</p>
          </article>
          <p v-if="!comments.length" class="text-xs text-[#6E6257] m-0">Belum ada diskusi untuk logbook ini.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <input v-model="commentDraft" class="field flex-1 !py-2 !text-xs" placeholder="Tulis komentar untuk logbook ini..." @keyup.enter="submitComment" />
          <button class="btn btn-sm btn-secondary" type="button" @click="submitComment">Kirim Komentar</button>
        </div>
      </div>

      <div class="flex justify-end gap-2.5 mt-6 pt-4 border-t border-[#EAE0D5]">
        <button class="btn btn-sm btn-quiet" type="button" @click="emit('close')">Batal</button>
        <button class="btn btn-sm btn-primary" type="button" @click="submit">Simpan Review →</button>
      </div>
        </div>
      </div>
    </Teleport>

    <!-- Lightbox / Pratinjau Gambar & Dokumen Pemagang (terpisah & selalu di tengah layar) -->
    <Teleport to="body">
      <div
        v-if="open && log && previewAtt"
        class="modal-backdrop modal-backdrop--top no-print"
        role="dialog"
        aria-modal="true"
        :aria-label="`Pratinjau ${previewAtt.name}`"
        @click.self="closeAttachmentPreview"
      >
        <div ref="previewPanelRef" tabindex="-1" class="modal-panel modal-panel--wide rounded-[32px] bg-[#FAF7F2] border-2 border-[#DFD1C2] shadow-[0_20px_50px_rgba(30,27,24,0.28)] p-5 sm:p-6 rise-in">
        <div class="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
              <span class="chip chip-ink">
                {{ previewAtt.kind === 'bukti' ? '📸 Bukti Kegiatan' : '📄 Dokumen Pendukung' }}
              </span>
              <span class="chip chip-accent">
                {{ previewAtt.source === 'camera' ? '📷 Kamera' : '📂 Unggah Berkas' }}
              </span>
              <span v-if="isDocxAttachment(previewAtt)" class="chip">Pratinjau Dokumen Word</span>
            </div>
            <h3 class="font-black text-lg text-[#1E1B18] m-0 break-all">{{ previewAtt.name }}</h3>
          </div>
          <button class="btn btn-sm btn-quiet shrink-0" type="button" aria-label="Tutup pratinjau" @click="closeAttachmentPreview">
            ✕
          </button>
        </div>

        <!-- Preview Body -->
        <div class="rounded-[24px] border-2 border-[#DFD1C2] bg-[#FFFFFF] p-3 mb-4 overflow-hidden">
          <img
            v-if="previewAtt.dataUrl && isImageAttachment(previewAtt)"
            :src="previewAtt.dataUrl"
            :alt="previewAtt.name"
            class="w-full max-h-[65vh] object-contain rounded-2xl bg-[#FAF7F2]"
          />

          <iframe
            v-else-if="previewAtt.dataUrl && isPdfAttachment(previewAtt) && previewBlobUrl"
            :src="previewBlobUrl"
            :title="previewAtt.name"
            class="w-full h-[62vh] rounded-2xl border-0 bg-[#FAF7F2]"
          />

          <div v-else-if="previewAtt.dataUrl && isDocxAttachment(previewAtt)" class="max-h-[62vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] p-5 sm:p-6">
            <div v-if="previewLoading" class="py-12 text-center text-sm font-bold text-[#4A433C]">
              Memuat pratinjau dokumen Word…
            </div>

            <div
              v-else-if="previewDocxBlocks?.length"
              class="mx-auto max-w-2xl rounded-[20px] bg-[#FFFFFF] border border-[#E2D4C5] shadow-[0_6px_18px_rgba(42,38,35,0.05)] p-6 sm:p-8 text-[#1E1B18] space-y-3"
            >
              <template v-for="(block, bIdx) in previewDocxBlocks" :key="bIdx">
                <h4
                  v-if="block.type === 'heading'"
                  class="font-black text-[#1E1B18] mt-3 first:mt-0 mb-1 leading-snug"
                  :class="block.level === 1 ? 'text-xl border-b border-[#EAE0D5] pb-1.5' : block.level === 2 ? 'text-base' : 'text-sm'"
                >
                  <span
                    v-for="(run, rIdx) in block.runs"
                    :key="rIdx"
                    :class="[run.italic ? 'italic' : '']"
                    class="whitespace-pre-wrap"
                  >{{ run.text }}</span>
                </h4>

                <div v-else-if="block.type === 'list-item'" class="flex items-start gap-2.5 text-sm leading-relaxed pl-2">
                  <span class="w-1.5 h-1.5 rounded-full bg-[#8A6F57] mt-2 shrink-0"></span>
                  <p class="m-0">
                    <span
                      v-for="(run, rIdx) in block.runs"
                      :key="rIdx"
                      :class="[run.bold ? 'font-bold' : '', run.italic ? 'italic' : '']"
                      class="whitespace-pre-wrap"
                    >{{ run.text }}</span>
                  </p>
                </div>

                <div v-else-if="block.type === 'table'" class="overflow-x-auto my-3">
                  <table class="w-full border-collapse text-xs">
                    <tbody>
                      <tr v-for="(row, rIdx) in block.rows" :key="rIdx" :class="rIdx === 0 ? 'bg-[#F3ECE4] font-bold' : ''">
                        <td
                          v-for="(cell, cIdx) in row"
                          :key="cIdx"
                          class="border border-[#DFD1C2] px-3 py-2 align-top whitespace-pre-wrap"
                        >
                          {{ cell }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p v-else class="text-sm leading-relaxed text-[#2A2623] m-0">
                  <span
                    v-for="(run, rIdx) in block.runs"
                    :key="rIdx"
                    :class="[run.bold ? 'font-bold text-[#1E1B18]' : '', run.italic ? 'italic' : '']"
                    class="whitespace-pre-wrap"
                  >{{ run.text }}</span>
                </p>
              </template>
            </div>

            <div v-else class="py-10 px-4 text-center">
              <p class="text-4xl m-0">📝</p>
              <p class="font-black text-sm text-[#1E1B18] mt-3 mb-1">{{ previewAtt.name }}</p>
              <p class="text-xs text-[#6E6257] m-0">{{ previewError || 'Pratinjau tidak tersedia untuk dokumen ini.' }}</p>
            </div>
          </div>

          <pre
            v-else-if="previewAtt.dataUrl && isTextAttachment(previewAtt) && previewText"
            class="m-0 max-h-[60vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] p-4 text-xs text-[#1E1B18] whitespace-pre-wrap font-round leading-relaxed"
          >{{ previewText }}</pre>

          <div v-else-if="previewAtt.dataUrl" class="py-10 px-6 text-center">
            <p class="text-5xl m-0">📄</p>
            <p class="font-black text-base text-[#1E1B18] mt-3 mb-1">{{ previewAtt.name }}</p>
            <p class="text-xs text-[#4A433C] max-w-md mx-auto m-0 leading-relaxed">
              Format dokumen lama ({{ previewAtt.mime || 'dokumen' }}) tidak mendukung pratinjau langsung. Tekan <strong>Unduh Berkas</strong> untuk menyimpannya.
            </p>
          </div>

          <div v-else class="py-10 px-6 text-center">
            <p class="text-5xl m-0">📂</p>
            <p class="font-black text-base text-[#1E1B18] mt-3 mb-1">{{ previewAtt.name }}</p>
            <p class="text-xs text-[#6E6257] max-w-md mx-auto m-0 leading-relaxed">
              Berkas ini hanya memiliki metadata nama berkas (isi file tidak tersimpan karena ukuran melebihi batas penyimpanan demo).
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-semibold text-[#6E6257]">
            Diunggah: {{ formatDateID(previewAtt.createdAt.slice(0, 10), true) }}
          </span>
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-if="canOpenInlineInTab(previewAtt)"
              class="btn btn-sm btn-quiet"
              type="button"
              @click="openInNewTab(previewAtt)"
            >
              ↗️ Buka di Tab Baru
            </button>
            <button
              v-if="previewAtt.dataUrl"
              class="btn btn-sm btn-primary"
              type="button"
              @click="downloadAttachment(previewAtt)"
            >
              ⬇️ Unduh Berkas
            </button>
            <button class="btn btn-sm btn-secondary" type="button" @click="closeAttachmentPreview">Tutup</button>
          </div>
        </div>
        </div>
      </div>
    </Teleport>
  </ClientOnly>
</template>
