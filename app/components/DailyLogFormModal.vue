<script setup lang="ts">
import {
  MAX_BUKTI_IMAGES,
  MIN_BUKTI_IMAGES,
  formatDateID,
  monthOf,
  weekOf,
  type Attachment,
  type AttachmentKind,
  type DailyLog,
  type ReferenceDocument,
} from '#shared/types/internship'

const props = defineProps<{ open: boolean; date: string }>()
const emit = defineEmits<{ close: [] }>()

const store = useRekapinStore()
const { polishDailyNotes, weeklySummary } = useLogPolish()

const aktivitas = ref('')
const hasil = ref('')
const kendalaSolusi = ref('')
const jamKerja = ref('')
const status = ref<'Draft' | 'Menunggu Review'>('Draft')
const checklist = ref<{ id: string; label: string; done: boolean }[]>([])
const feedback = ref('')
const signedConfirmed = ref(false)
const showCapture = ref(false)
const captureKind = ref<AttachmentKind>('bukti')
const submitError = ref('')
const summary = ref('')
const showDocs = ref(false)
const expandedDocId = ref<string | null>(null)
const templateNotice = ref('')
const panelRef = ref<HTMLElement | null>(null)

const log = computed(() => store.getLog(props.date))
const guides = computed(() => store.guidesForDate(props.date))
const attachments = computed(() => log.value?.attachments ?? [])
const buktiAttachments = computed(() => attachments.value.filter((a) => a.kind === 'bukti'))
const supportingAttachments = computed(() => attachments.value.filter((a) => a.kind === 'pendukung'))
const hasSignedDocument = computed(() => buktiAttachments.value.length >= MIN_BUKTI_IMAGES)
const canSubmitForReview = computed(() => hasSignedDocument.value && signedConfirmed.value)
const currentLogMonth = computed(() => monthOf(props.date, store.profile.value.startDate))
const relevantDocs = computed(() => store.documentsForMonth(currentLogMonth.value))

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    const current = log.value
    aktivitas.value = current?.aktivitas ?? ''
    hasil.value = current?.hasil ?? ''
    kendalaSolusi.value = current?.kendalaSolusi ?? ''
    jamKerja.value = current?.jamKerja ?? ''
    status.value = current?.status === 'Menunggu Review' ? 'Menunggu Review' : 'Draft'
    checklist.value = (current?.checklist ?? store.checklistForDate(props.date)).map((c) => ({ ...c }))
    feedback.value = current?.feedback ?? ''
    signedConfirmed.value = Boolean(current?.signedConfirmed)
    submitError.value = ''
    summary.value = ''
    showDocs.value = false
    expandedDocId.value = null
    templateNotice.value = ''
  },
  { immediate: true },
)

function openCapture(kind: AttachmentKind) {
  captureKind.value = kind
  showCapture.value = true
}

function save(nextStatus: 'Draft' | 'Menunggu Review') {
  submitError.value = ''
  if (nextStatus === 'Menunggu Review') {
    if (!hasSignedDocument.value) {
      submitError.value =
        'Wajib mengunggah minimal 1 Berkas Harian Bertanda Tangan (JPG, PNG, atau PDF) sebelum mengirim untuk review.'
      return
    }
    if (!signedConfirmed.value) {
      submitError.value = 'Harap centang konfirmasi bahwa berkas memuat tanda tangan dari tempat magang.'
      return
    }
    if (buktiAttachments.value.length > MAX_BUKTI_IMAGES) {
      submitError.value = `Maksimal ${MAX_BUKTI_IMAGES} berkas untuk Berkas Harian Bertanda Tangan.`
      return
    }
  }

  store.saveLog(props.date, {
    aktivitas: aktivitas.value,
    hasil: hasil.value,
    kendalaSolusi: kendalaSolusi.value,
    jamKerja: jamKerja.value,
    status: nextStatus,
    checklist: checklist.value,
    signedConfirmed: signedConfirmed.value,
    month: monthOf(props.date, store.profile.value.startDate) as DailyLog['month'],
    week: weekOf(props.date, store.profile.value.startDate),
  })
  emit('close')
}

function polish() {
  const cleaned = polishDailyNotes({ aktivitas: aktivitas.value, hasil: hasil.value, kendalaSolusi: kendalaSolusi.value })
  aktivitas.value = cleaned.aktivitas
  hasil.value = cleaned.hasil
  kendalaSolusi.value = cleaned.kendalaSolusi
}

function makeSummary() {
  const week = weekOf(props.date, store.profile.value.startDate)
  summary.value = weeklySummary(store.state.value.logs.filter((l) => l.week === week))
}

function applyTemplate(doc: ReferenceDocument) {
  if (!doc.content.trim()) return
  const aktMatch = doc.content.match(/Aktivitas:\s*([\s\S]*?)(?=\n\s*(?:Hasil\s*\/?\s*Output|Kendala\s*&?\s*Solusi):|$)/i)
  const hasilMatch = doc.content.match(/Hasil\s*\/?\s*Output:\s*([\s\S]*?)(?=\n\s*Kendala\s*&?\s*Solusi:|$)/i)
  const kendalaMatch = doc.content.match(/Kendala\s*&?\s*Solusi:\s*([\s\S]*)$/i)

  if (aktMatch || hasilMatch || kendalaMatch) {
    if (aktMatch?.[1]?.trim() && !aktivitas.value.trim()) aktivitas.value = aktMatch[1].trim()
    if (hasilMatch?.[1]?.trim() && !hasil.value.trim()) hasil.value = hasilMatch[1].trim()
    if (kendalaMatch?.[1]?.trim() && !kendalaSolusi.value.trim()) kendalaSolusi.value = kendalaMatch[1].trim()
    templateNotice.value = `Template "${doc.title}" diterapkan pada kolom yang masih kosong.`
  } else {
    aktivitas.value = aktivitas.value.trim() ? `${aktivitas.value.trim()}\n\n${doc.content.trim()}` : doc.content.trim()
    templateNotice.value = `Isi "${doc.title}" ditambahkan ke kolom Aktivitas.`
  }
}

function downloadDoc(doc: ReferenceDocument) {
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
    '',
    doc.description ? `${doc.description}\n` : '',
    doc.content,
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

function onAttach(attachment: Attachment) {
  const result = store.addAttachment(props.date, attachment)
  if (!result.ok && result.error) {
    submitError.value = result.error
    return
  }
  submitError.value = ''
  showCapture.value = false
}

useModalA11y(toRef(props, 'open'), () => emit('close'), panelRef, () => props.open && !showCapture.value)
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <div v-if="open" class="modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="log-title" @click.self="emit('close')">
        <div ref="panelRef" tabindex="-1" class="modal-panel notebook-card notebook-card--static !rounded-[32px] p-6 md:p-7 rise-in">
          <div class="flex items-start justify-between gap-3 mb-5">
            <div>
              <span class="chip chip-accent">✏️ LOGBOOK HARIAN</span>
              <h2 id="log-title" class="font-black text-2xl text-[#1E1B18] mt-2 mb-1">{{ formatDateID(date, true) }}</h2>
              <p class="text-sm text-[#4A433C] m-0">Panduan harian, template, dan SOP tersedia di bawah. Tulis catatanmu dengan bahasa sendiri.</p>
            </div>
            <button class="btn btn-sm btn-quiet" type="button" aria-label="Tutup" @click="emit('close')">✕</button>
          </div>

          <div v-if="feedback && log?.status === 'Perlu Revisi'" class="notebook-card notebook-card--flat bg-[#EFE6DC] p-4 mb-4 text-sm text-[#1E1B18]">
            <strong>💬 Catatan pembimbing:</strong> {{ feedback }}
          </div>

          <div v-if="guides.length" class="mb-4">
            <p class="field-label">📌 Panduan hari ini</p>
            <div v-for="guide in guides" :key="guide.id" class="notebook-card notebook-card--flat bg-[#F3EAE0] p-4 mb-2">
              <p class="font-black text-sm text-[#1E1B18] m-0">{{ guide.title }}</p>
              <p class="text-xs text-[#4A433C] m-0 mt-1 leading-relaxed">{{ guide.instructions }}</p>
              <span v-if="guide.attachmentName" class="chip mt-2">📎 {{ guide.attachmentName }}</span>
            </div>
          </div>

          <!-- Dokumen Template & SOP dari Pembimbing -->
          <div v-if="relevantDocs.length" class="notebook-card notebook-card--flat bg-[#F3ECE4] p-4 mb-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="field-label m-0">📂 Template &amp; SOP Laporan Harian ({{ relevantDocs.length }})</p>
                <p class="text-[11px] text-[#6E6257] m-0 mt-0.5">Dokumen referensi dari pembimbing yang bisa langsung kamu baca atau pakai.</p>
              </div>
              <button class="btn btn-sm btn-quiet" type="button" @click="showDocs = !showDocs">
                {{ showDocs ? 'Sembunyikan' : 'Buka Dokumen' }}
              </button>
            </div>

            <p v-if="templateNotice" class="text-xs font-bold text-[#1E1B18] bg-[#FAF7F2] border border-[#DFD1C2] rounded-2xl px-3 py-2 mt-2.5 mb-0">
              ✓ {{ templateNotice }}
            </p>

            <div v-if="showDocs" class="space-y-2.5 mt-3">
              <div v-for="doc in relevantDocs" :key="doc.id" class="rounded-[18px] bg-[#FFFFFF] border border-[#DFD1C2] p-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="chip chip-ink">{{ doc.category }}</span>
                    <p class="font-black text-xs text-[#1E1B18] m-0">{{ doc.title }}</p>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <button
                      v-if="doc.content"
                      class="btn btn-sm btn-quiet"
                      type="button"
                      @click="expandedDocId = expandedDocId === doc.id ? null : doc.id"
                    >
                      {{ expandedDocId === doc.id ? 'Tutup' : 'Lihat' }}
                    </button>
                    <button
                      v-if="doc.content"
                      class="btn btn-sm btn-secondary"
                      type="button"
                      @click="applyTemplate(doc)"
                    >
                      Pakai Template
                    </button>
                    <button class="btn btn-sm btn-quiet" type="button" @click="downloadDoc(doc)">⬇️</button>
                  </div>
                </div>
                <p v-if="doc.description" class="text-[11px] text-[#4A433C] m-0 mt-1">{{ doc.description }}</p>
                <pre
                  v-if="expandedDocId === doc.id && doc.content"
                  class="m-0 mt-2 rounded-xl bg-[#FAF7F2] border border-[#EAE0D5] p-3 text-[11px] text-[#1E1B18] whitespace-pre-wrap font-round leading-relaxed"
                >{{ doc.content }}</pre>
              </div>
            </div>
          </div>

          <div class="notebook-card notebook-card--flat bg-[#FFFFFF] p-4 mb-5">
            <p class="field-label mb-2.5">✅ Checklist panduan</p>
            <div class="space-y-2">
              <label v-for="item in checklist" :key="item.id" class="flex items-start gap-2.5 text-sm cursor-pointer">
                <button type="button" class="checkbox-box" :class="{ 'checkbox-box--done': item.done }" @click="item.done = !item.done">
                  {{ item.done ? '✓' : '' }}
                </button>
                <span class="text-[#2A2623]" :class="item.done ? 'line-through opacity-55' : ''">{{ item.label }}</span>
              </label>
            </div>
          </div>

          <div class="grid md:grid-cols-2 gap-4">
            <div>
              <label class="field-label" for="log-aktivitas">Aktivitas</label>
              <textarea id="log-aktivitas" v-model="aktivitas" class="field" placeholder="Baris pertama...&#10;Baris kedua..."></textarea>
            </div>
            <div>
              <label class="field-label" for="log-hasil">Hasil / Output</label>
              <textarea id="log-hasil" v-model="hasil" class="field" placeholder="Apa yang sudah jadi?"></textarea>
            </div>
            <div>
              <label class="field-label" for="log-kendala">Kendala &amp; Solusi</label>
              <textarea id="log-kendala" v-model="kendalaSolusi" class="field" placeholder="Ada hambatan? Bagaimana mengatasinya?"></textarea>
            </div>
            <div>
              <label class="field-label" for="log-jam">Jam Kerja</label>
              <input id="log-jam" v-model="jamKerja" class="field" placeholder="09.00 - 15.30" />
              <p class="text-xs text-[#4A433C] mt-2.5 mb-0">Status saat ini: <strong class="text-[#1E1B18]">{{ log?.status ?? 'Draft' }}</strong></p>
            </div>
          </div>

          <div class="flex flex-wrap gap-2 mt-4">
            <button class="btn btn-sm btn-secondary" type="button" @click="polish">✨ Rapikan Catatan Harian</button>
            <button class="btn btn-sm btn-quiet" type="button" @click="makeSummary">📊 Ringkas Mingguan</button>
          </div>

          <div v-if="summary" class="notebook-card notebook-card--flat bg-[#EFE6DC] p-4 mt-3 text-sm text-[#1E1B18] whitespace-pre-line">
            {{ summary }}
          </div>

          <!-- Berkas Harian Bertanda Tangan (WAJIB) + Dokumen Pendukung (Opsional) -->
          <div class="mt-5 space-y-4">
            <div class="notebook-card notebook-card--flat bg-[#FFFFFF] p-4 sm:p-5">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="field-label m-0 text-sm">✍️ Berkas Harian Bertanda Tangan</p>
                  <span class="chip chip-ink">Wajib</span>
                </div>
                <span class="chip" :class="hasSignedDocument ? 'chip-accent' : 'chip-outline'">
                  {{ hasSignedDocument ? `Berkas Bertanda Tangan ✓ (${buktiAttachments.length}/${MAX_BUKTI_IMAGES})` : `Belum diunggah (0/${MAX_BUKTI_IMAGES})` }}
                </span>
              </div>
              <p class="text-xs text-[#4A433C] m-0 mb-3 leading-relaxed">
                Unggah foto atau scan lembar kegiatan/absensi harian yang sudah ditandatangani oleh pembimbing/PIC tempat magang (JPG, PNG, atau PDF).
              </p>

              <div class="flex flex-wrap items-center gap-2 mb-3.5">
                <div v-for="att in buktiAttachments" :key="att.id" class="chip chip-outline">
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
                <button
                  class="btn btn-sm btn-secondary"
                  type="button"
                  :disabled="buktiAttachments.length >= MAX_BUKTI_IMAGES"
                  @click="openCapture('bukti')"
                >
                  + Kamera / Unggah Berkas Bertanda Tangan
                </button>
              </div>

              <!-- Required Signature Confirmation Checkbox -->
              <label class="flex items-start gap-2.5 rounded-2xl bg-[#F3ECE4] border border-[#DFD1C2] p-3 text-xs font-bold text-[#1E1B18] cursor-pointer">
                <button
                  type="button"
                  class="checkbox-box mt-0.5"
                  :class="{ 'checkbox-box--done': signedConfirmed }"
                  :aria-pressed="signedConfirmed"
                  @click="signedConfirmed = !signedConfirmed"
                >
                  {{ signedConfirmed ? '✓' : '' }}
                </button>
                <span class="leading-relaxed">
                  Saya memastikan berkas ini memuat tanda tangan dari tempat magang.
                </span>
              </label>
            </div>

            <div class="notebook-card notebook-card--flat bg-[#FAF7F2] p-4">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p class="field-label m-0">📄 Dokumen Pendukung ({{ supportingAttachments.length }})</p>
                <span class="chip chip-accent">Opsional</span>
              </div>
              <p class="text-[11px] text-[#6E6257] m-0 mb-3">
                Boleh dikosongkan. Unggah surat jalan, surat tugas, atau surat keterangan lainnya jika ada.
              </p>
              <div class="flex flex-wrap items-center gap-2">
                <div v-for="att in supportingAttachments" :key="att.id" class="chip">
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
                <button class="btn btn-sm btn-quiet" type="button" @click="openCapture('pendukung')">
                  + Unggah Dokumen Pendukung
                </button>
              </div>
            </div>
          </div>

          <p
            v-if="submitError || !canSubmitForReview"
            class="text-xs font-semibold text-[#3B332C] bg-[#EFE6DC] border border-[#DFD1C2] rounded-2xl px-4 py-3 mt-4 mb-0 leading-relaxed"
          >
            {{
              submitError ||
              (!hasSignedDocument
                ? 'Lampirkan minimal 1 Berkas Harian Bertanda Tangan (JPG, PNG, atau PDF) untuk mengaktifkan tombol Kirim untuk Review.'
                : 'Centang kotak konfirmasi tanda tangan di atas untuk mengirim logbook ke pembimbing.')
            }}
          </p>

          <div class="flex flex-wrap justify-end gap-2.5 mt-6 pt-4 border-t border-[#EAE0D5]">
            <button class="btn btn-sm btn-quiet" type="button" @click="save('Draft')">Simpan Draft</button>
            <button
              class="btn btn-sm btn-primary"
              type="button"
              :disabled="!canSubmitForReview"
              @click="save('Menunggu Review')"
            >
              Kirim untuk Review →
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </ClientOnly>

  <GuideCaptureModal
    :open="showCapture"
    :date="date"
    :default-kind="captureKind"
    @close="showCapture = false"
    @attach="onAttach"
  />
</template>
