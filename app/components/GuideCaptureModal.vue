<script setup lang="ts">
import {
  MAX_BUKTI_IMAGES,
  MIN_BUKTI_IMAGES,
  type Attachment,
  type AttachmentKind,
  type AttachmentSource,
} from '#shared/types/internship'

const props = withDefaults(
  defineProps<{
    open: boolean
    date: string
    defaultKind?: AttachmentKind
  }>(),
  { defaultKind: 'bukti' },
)

const emit = defineEmits<{
  close: []
  attach: [attachment: Attachment]
}>()

const store = useRekapinStore()
const { videoRef, active, captured, error, starting, supported, start, capture, retake, stopTracks } = useGuideCamera()

const kind = ref<AttachmentKind>(props.defaultKind)
const source = ref<AttachmentSource>('camera')
const fileName = ref('')
const fileMime = ref('')
const filePreview = ref('')
const readingFile = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const localError = ref('')
const panelRef = ref<HTMLElement | null>(null)

const currentAttachments = computed(() => store.getLog(props.date)?.attachments ?? [])
const existingBukti = computed(() => currentAttachments.value.filter((a) => a.kind === 'bukti'))
const existingPendukung = computed(() => currentAttachments.value.filter((a) => a.kind === 'pendukung'))
const buktiLimitReached = computed(() => existingBukti.value.length >= MAX_BUKTI_IMAGES)
const isBlocked = computed(() => kind.value === 'bukti' && buktiLimitReached.value)
const fileAccept = computed(() =>
  kind.value === 'bukti'
    ? 'image/png,image/jpeg,image/webp,application/pdf'
    : 'application/pdf,image/png,image/jpeg,.doc,.docx',
)

function resetPendingSelection() {
  fileName.value = ''
  fileMime.value = ''
  filePreview.value = ''
  readingFile.value = false
  localError.value = ''
  captured.value = null
  if (fileInput.value) fileInput.value.value = ''
}

function switchKind(next: AttachmentKind) {
  if (kind.value === next) return
  kind.value = next
  resetPendingSelection()
  if (next === 'bukti' && buktiLimitReached.value) {
    stopTracks()
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      kind.value = props.defaultKind
      source.value = 'camera'
      resetPendingSelection()
    } else {
      stopTracks()
    }
  },
)

watch(
  () => props.defaultKind,
  (value) => {
    kind.value = value
  },
)

function usePhoto() {
  if (!captured.value) return
  if (kind.value === 'bukti' && buktiLimitReached.value) {
    localError.value = `Maksimal ${MAX_BUKTI_IMAGES} berkas untuk Berkas Harian Bertanda Tangan.`
    return
  }
  const prefix = kind.value === 'bukti' ? 'berkas-bertanda-tangan' : 'dokumen-pendukung'
  emit('attach', {
    id: `att-${Date.now()}`,
    kind: kind.value,
    source: 'camera',
    name: `${prefix}-${props.date}.jpg`,
    mime: 'image/jpeg',
    dataUrl: captured.value,
    createdAt: new Date().toISOString(),
  })
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  localError.value = ''
  fileName.value = ''
  fileMime.value = ''
  filePreview.value = ''

  const lower = file.name.toLowerCase()
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lower)
  const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf')

  if (kind.value === 'bukti') {
    if (buktiLimitReached.value) {
      localError.value = `Maksimal ${MAX_BUKTI_IMAGES} berkas untuk Berkas Harian Bertanda Tangan.`
      input.value = ''
      return
    }
    if (!isImage && !isPdf) {
      localError.value = 'Berkas Harian Bertanda Tangan harus berformat JPG, PNG, atau PDF.'
      input.value = ''
      return
    }
  }

  if (file.size > 4 * 1024 * 1024) {
    localError.value = 'Ukuran berkas melebihi 4 MB. Pilih berkas yang lebih ringan agar tersimpan optimal di database.'
    input.value = ''
    return
  }

  source.value = 'upload'
  fileName.value = file.name
  fileMime.value = file.type || (isPdf ? 'application/pdf' : 'application/octet-stream')

  if (isImage) {
    readingFile.value = true
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, 1280 / img.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          filePreview.value = canvas.toDataURL('image/jpeg', 0.82)
          fileMime.value = 'image/jpeg'
        }
        readingFile.value = false
      }
      img.onerror = () => {
        readingFile.value = false
        localError.value = 'Gagal membaca gambar. Coba pilih berkas gambar lain.'
      }
      img.src = result
    }
    reader.onerror = () => {
      readingFile.value = false
      localError.value = 'Gagal membaca gambar.'
    }
    reader.readAsDataURL(file)
  } else {
    readingFile.value = true
    const reader = new FileReader()
    reader.onload = () => {
      filePreview.value = String(reader.result ?? '')
      readingFile.value = false
    }
    reader.onerror = () => {
      readingFile.value = false
      localError.value = 'Gagal membaca berkas dokumen.'
    }
    reader.readAsDataURL(file)
  }
}

function useFile() {
  if (!fileName.value || readingFile.value) return
  if (kind.value === 'bukti') {
    if (buktiLimitReached.value) {
      localError.value = `Maksimal ${MAX_BUKTI_IMAGES} berkas untuk Berkas Harian Bertanda Tangan.`
      return
    }
    if (!filePreview.value) {
      localError.value = 'Berkas masih diproses atau format tidak valid. Pilih JPG, PNG, atau PDF.'
      return
    }
  }
  emit('attach', {
    id: `att-${Date.now()}`,
    kind: kind.value,
    source: 'upload',
    name: fileName.value,
    mime: fileMime.value || 'application/octet-stream',
    dataUrl: filePreview.value,
    createdAt: new Date().toISOString(),
  })
}

function closeModal() {
  stopTracks()
  emit('close')
}

useModalA11y(toRef(props, 'open'), closeModal, panelRef)

onBeforeUnmount(stopTracks)
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <div v-if="open" class="modal-backdrop modal-backdrop--nested no-print" role="dialog" aria-modal="true" aria-labelledby="capture-title" @click.self="closeModal">
        <div ref="panelRef" tabindex="-1" class="modal-panel notebook-card notebook-card--static !rounded-[32px] p-6 md:p-7 rise-in">
          <div class="flex items-start justify-between gap-3 mb-5">
            <div>
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="chip chip-accent">📎 {{ date }}</span>
                <span v-if="kind === 'bukti'" class="chip chip-ink">Wajib</span>
                <span v-else class="chip">Opsional</span>
              </div>
              <h2 id="capture-title" class="font-black text-2xl text-[#1E1B18] mt-2 mb-1">
                Berkas Harian Bertanda Tangan
              </h2>
              <p v-if="kind === 'bukti'" class="text-sm text-[#4A433C] m-0 leading-relaxed">
                Unggah foto atau scan lembar kegiatan/absensi harian yang sudah ditandatangani oleh pembimbing/PIC tempat magang (JPG, PNG, atau PDF).
              </p>
              <p v-else class="text-sm text-[#4A433C] m-0 leading-relaxed">
                Opsional (boleh dikosongkan) — unggah surat jalan, surat tugas, atau surat keterangan lainnya.
              </p>
            </div>
            <button class="btn btn-sm btn-quiet" type="button" aria-label="Tutup" @click="closeModal">✕</button>
          </div>

          <div class="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#EFE6DC] border border-[#DFD1C2] mb-4">
            <button type="button" class="tab-btn w-full" :class="kind === 'bukti' ? 'tab-btn--active' : ''" @click="switchKind('bukti')">
              ✍️ Berkas Bertanda Tangan ({{ existingBukti.length }}/{{ MAX_BUKTI_IMAGES }})
            </button>
            <button type="button" class="tab-btn w-full" :class="kind === 'pendukung' ? 'tab-btn--active' : ''" @click="switchKind('pendukung')">
              📄 Dokumen Pendukung (Opsional)
            </button>
          </div>

          <!-- Status strip lampiran saat ini -->
          <div v-if="kind === 'bukti'" class="rounded-[20px] bg-[#F3ECE4] border border-[#E2D4C5] p-3.5 mb-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-extrabold text-[#1E1B18]">
                Berkas Harian Bertanda Tangan: {{ existingBukti.length }}/{{ MAX_BUKTI_IMAGES }}
              </span>
              <span class="chip" :class="existingBukti.length >= MIN_BUKTI_IMAGES ? 'chip-ink' : 'chip-outline'">
                {{
                  buktiLimitReached
                    ? `Maksimal ${MAX_BUKTI_IMAGES} berkas tercapai`
                    : existingBukti.length >= MIN_BUKTI_IMAGES
                      ? 'Berkas Bertanda Tangan ✓'
                      : 'Wajib min. 1 berkas'
                }}
              </span>
            </div>
            <div v-if="existingBukti.length" class="flex flex-wrap gap-2 mt-2.5">
              <div v-for="att in existingBukti" :key="att.id" class="chip">
                {{ att.mime === 'application/pdf' ? '📑' : '📸' }} {{ att.name }}
                <button
                  type="button"
                  class="ml-1 font-black cursor-pointer"
                  :aria-label="`Hapus ${att.name}`"
                  @click="store.removeAttachment(date, att.id)"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>

          <div v-else class="rounded-[20px] bg-[#F3ECE4] border border-[#E2D4C5] p-3.5 mb-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-extrabold text-[#1E1B18]">
                Dokumen Pendukung terlampir: {{ existingPendukung.length }}
              </span>
              <span class="chip chip-accent">Opsional · Boleh dikosongkan</span>
            </div>
            <div v-if="existingPendukung.length" class="flex flex-wrap gap-2 mt-2.5">
              <div v-for="att in existingPendukung" :key="att.id" class="chip">
                📄 {{ att.name }}
                <button
                  type="button"
                  class="ml-1 font-black cursor-pointer"
                  :aria-label="`Hapus ${att.name}`"
                  @click="store.removeAttachment(date, att.id)"
                >
                  ✕
                </button>
              </div>
            </div>
            <p v-else class="text-xs text-[#6E6257] m-0 mt-1.5">
              Belum ada dokumen pendukung. Unggah surat jalan, surat tugas, atau surat keterangan jika diperlukan.
            </p>
          </div>

          <div v-if="isBlocked" class="rounded-[20px] bg-[#EFE6DC] border-2 border-[#CFC0AE] p-4 mb-5 text-xs font-bold text-[#1E1B18]">
            Batas maksimal {{ MAX_BUKTI_IMAGES }} Berkas Harian Bertanda Tangan sudah tercapai. Hapus salah satu berkas di atas jika ingin mengganti.
          </div>

          <div class="grid md:grid-cols-2 gap-5">
            <div>
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <p class="field-label m-0">1 · Live kamera</p>
                <span class="chip" :class="active ? 'chip-ink' : 'chip-accent'">
                  {{ captured ? 'Foto siap' : active ? '● Kamera Aktif' : 'Kamera Mati' }}
                </span>
              </div>
              <div class="camera-stage relative rounded-[24px] border-2 border-[#DFD1C2] bg-[#1E1B18] overflow-hidden aspect-[4/3] grid place-items-center">
                <video v-show="!captured && supported && active" ref="videoRef" class="w-full h-full object-cover" autoplay playsinline muted></video>
                <img v-if="captured" :src="captured" alt="Pratinjau foto yang diambil" class="w-full h-full object-cover" />

                <div v-if="!captured && !supported" class="text-center text-[#FAF7F2] px-4">
                  <p class="text-4xl m-0">📷</p>
                  <p class="text-sm mt-2 mb-0">Kamera tidak tersedia. Gunakan unggah berkas.</p>
                </div>

                <div v-else-if="!captured && supported && !active" class="text-center text-[#FAF7F2] px-5">
                  <p class="text-3xl m-0">📷</p>
                  <p class="text-xs sm:text-sm mt-2 mb-0 opacity-90">
                    Kamera sedang mati. Tekan <strong>Nyalakan Kamera</strong> untuk memotret lembar bertanda tangan.
                  </p>
                </div>

                <div v-if="!captured && supported && active" class="pointer-events-none absolute inset-4 border-2 border-dashed border-white/80 rounded-2xl">
                  <span class="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-[#FAF7F2] rounded-tl-xl"></span>
                  <span class="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-[#FAF7F2] rounded-tr-xl"></span>
                  <span class="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-[#FAF7F2] rounded-bl-xl"></span>
                  <span class="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-[#FAF7F2] rounded-br-xl"></span>
                </div>
                <span class="absolute bottom-2.5 left-2.5 chip chip-ink">
                  {{ kind === 'bukti' ? 'LEMBAR BERTANDA TANGAN' : 'FOTO DOKUMEN' }}
                </span>
              </div>

              <p v-if="error || localError" class="text-xs font-bold text-[#1E1B18] mt-2">{{ error || localError }}</p>

              <div class="flex flex-wrap gap-2 mt-3">
                <button
                  v-if="!captured && !active"
                  class="btn btn-sm btn-primary"
                  type="button"
                  :disabled="starting || isBlocked"
                  @click="start"
                >
                  {{ starting ? 'Menyalakan…' : 'Nyalakan Kamera' }}
                </button>
                <button
                  v-if="!captured && active"
                  class="btn btn-sm btn-quiet"
                  type="button"
                  @click="stopTracks"
                >
                  Matikan Kamera
                </button>
                <button
                  v-if="!captured && supported && active"
                  class="btn btn-sm btn-primary"
                  type="button"
                  :disabled="isBlocked"
                  @click="capture"
                >
                  Ambil Foto
                </button>
                <button v-if="captured" class="btn btn-sm btn-quiet" type="button" @click="retake">Foto Ulang</button>
                <button v-if="captured" class="btn btn-sm btn-primary" type="button" :disabled="isBlocked" @click="usePhoto">
                  Gunakan Foto Ini
                </button>
              </div>
            </div>

            <div>
              <p class="field-label">
                {{ kind === 'bukti' ? '2 · Unggah foto / scan (JPG, PNG, PDF)' : '2 · Unggah dokumen pendukung' }}
              </p>
              <label
                class="dashed-drop block p-6 text-center"
                :class="isBlocked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'"
              >
                <span class="text-4xl block">{{ kind === 'bukti' ? '✍️' : '📂' }}</span>
                <span class="font-black text-sm text-[#1E1B18] block mt-1.5">
                  {{ kind === 'bukti' ? 'Pilih JPG, PNG, atau PDF' : 'Pilih PDF, DOC/DOCX, PNG, atau JPG' }}
                </span>
                <span class="text-xs text-[#6E6257] block mt-1">
                  {{
                    kind === 'bukti'
                      ? `Wajib min. ${MIN_BUKTI_IMAGES}, maks. ${MAX_BUKTI_IMAGES} berkas (maks. 4 MB)`
                      : 'Opsional: surat jalan, surat tugas, atau surat keterangan (maks. 4 MB)'
                  }}
                </span>
                <input
                  ref="fileInput"
                  class="hidden"
                  type="file"
                  :accept="fileAccept"
                  :disabled="isBlocked"
                  @change="onFileChange"
                />
              </label>

              <div v-if="fileName" class="notebook-card notebook-card--flat bg-[#EFE6DC] p-3.5 mt-3">
                <img
                  v-if="filePreview && fileMime.startsWith('image/')"
                  :src="filePreview"
                  alt="Pratinjau berkas"
                  class="w-full h-28 object-cover rounded-2xl border border-[#DFD1C2] mb-2"
                />
                <p class="m-0 text-xs font-black text-[#1E1B18] truncate">📎 {{ fileName }}</p>
                <button class="btn btn-sm btn-primary mt-2.5" type="button" :disabled="isBlocked || readingFile" @click="useFile">
                  {{
                    readingFile
                      ? 'Memproses berkas…'
                      : kind === 'bukti'
                        ? 'Gunakan Berkas Ini'
                        : 'Gunakan Dokumen Ini'
                  }}
                </button>
              </div>

              <div class="mt-4 p-4 rounded-[20px] bg-[#F3ECE4] border border-[#E2D4C5] text-xs text-[#4A433C] leading-relaxed">
                <template v-if="kind === 'bukti'">
                  <p class="font-black text-[#1E1B18] m-0 mb-1">Pastikan tanda tangan terlihat jelas</p>
                  <p class="m-0">
                    Potret atau scan lembar kegiatan/absensi harian yang sudah ditandatangani pembimbing/PIC tempat magang dengan cahaya cukup. Berkas tersimpan permanen di database.
                  </p>
                </template>
                <template v-else>
                  <p class="font-black text-[#1E1B18] m-0 mb-1">Tentang dokumen pendukung (opsional)</p>
                  <p class="m-0">
                    Bagian ini boleh dikosongkan. Gunakan jika kamu perlu melampirkan surat jalan, surat tugas lapangan, surat izin/keterangan, atau berkas tambahan lainnya.
                  </p>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </ClientOnly>
</template>
