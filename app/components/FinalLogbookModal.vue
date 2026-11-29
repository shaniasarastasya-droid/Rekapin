<script setup lang="ts">
import {
  MONTH_INFO,
  STATUS_OPTIONS,
  formatDateID,
  type DailyLog,
  type InternProfile,
  type InternshipMonth,
  type LogStatus,
} from '#shared/types/internship'
import { downloadFinalLogbookPdf } from '~/utils/logbookPdf'

const props = defineProps<{
  open: boolean
  profile: InternProfile
  logs: DailyLog[]
  today: string
}>()

const emit = defineEmits<{
  close: []
  printRequest: [payload: { logs: DailyLog[]; scopeLabel: string }]
}>()

const panelRef = ref<HTMLElement | null>(null)
const scopeMonth = ref<'Semua' | InternshipMonth>('Semua')
const scopeStatus = ref<'Semua' | LogStatus>('Semua')
const onlyFilled = ref(true)
const downloading = ref(false)
const downloadedNotice = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    downloadedNotice.value = ''
  },
)

const selectedLogs = computed(() =>
  [...props.logs]
    .filter((l) => {
      const matchMonth = scopeMonth.value === 'Semua' || l.month === scopeMonth.value
      const matchStatus = scopeStatus.value === 'Semua' || l.status === scopeStatus.value
      const hasText = !!(l.aktivitas.trim() || l.hasil.trim() || l.kendalaSolusi.trim())
      return matchMonth && matchStatus && (!onlyFilled.value || hasText)
    })
    .sort((a, b) => a.date.localeCompare(b.date)),
)

const scopeLabel = computed(() => {
  const mPart = scopeMonth.value === 'Semua' ? 'Semua Bulan (Bulan 1-3)' : MONTH_INFO[scopeMonth.value].label
  const sPart = scopeStatus.value === 'Semua' ? 'Semua Status' : `Status ${scopeStatus.value}`
  return `${mPart} · ${sPart}`
})

const approvedCount = computed(() => selectedLogs.value.filter((l) => l.status === 'Disetujui').length)
const buktiCount = computed(() =>
  selectedLogs.value.reduce((sum, l) => sum + l.attachments.filter((a) => a.kind === 'bukti').length, 0),
)

async function handleDownloadPdf() {
  downloading.value = true
  try {
    await downloadFinalLogbookPdf({
      profile: props.profile,
      logs: selectedLogs.value,
      scopeLabel: scopeLabel.value,
      generatedDate: props.today,
    })
    downloadedNotice.value = `File PDF final (${selectedLogs.value.length} catatan beserta preview bukti gambar) berhasil diunduh.`
  } finally {
    downloading.value = false
  }
}

function handlePrint() {
  emit('printRequest', {
    logs: selectedLogs.value,
    scopeLabel: scopeLabel.value,
  })
}

useModalA11y(toRef(props, 'open'), () => emit('close'), panelRef)
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <div v-if="open" class="modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="final-pdf-title" @click.self="emit('close')">
        <div ref="panelRef" tabindex="-1" class="modal-panel notebook-card notebook-card--static !rounded-[32px] p-6 md:p-7 rise-in">
      <div class="flex items-start justify-between gap-3 mb-5">
        <div>
          <span class="chip chip-accent">📄 EKSPOR FINAL LOGBOOK</span>
          <h2 id="final-pdf-title" class="font-black text-2xl text-[#1E1B18] mt-2 mb-1">Cetak &amp; Unduh Final Logbook (PDF)</h2>
          <p class="text-sm text-[#4A433C] m-0">
            Susun berkas final logbook harian lengkap dengan identitas magang, ringkasan statistik, rincian harian, dan lembar pengesahan tanda tangan.
          </p>
        </div>
        <button class="btn btn-sm btn-quiet" type="button" aria-label="Tutup" @click="emit('close')">✕</button>
      </div>

      <!-- Pilihan Cakupan -->
      <div class="rounded-[24px] bg-[#F3ECE4] border border-[#DFD1C2] p-4 sm:p-5 mb-5 space-y-4">
        <div>
          <p class="field-label">Cakupan Bulan</p>
          <div class="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#EFE6DC] border border-[#DFD1C2]">
            <button
              v-for="m in (['Semua', 1, 2, 3] as const)"
              :key="m"
              type="button"
              class="tab-btn"
              :class="scopeMonth === m ? 'tab-btn--active' : ''"
              @click="scopeMonth = m"
            >
              {{ m === 'Semua' ? 'Semua (3 Bulan)' : `Bulan ${m}` }}
            </button>
          </div>
        </div>

        <div class="grid sm:grid-cols-2 gap-3 items-end">
          <div>
            <label class="field-label" for="pdf-status-filter">Filter Status Logbook</label>
            <select id="pdf-status-filter" v-model="scopeStatus" class="field">
              <option value="Semua">Semua status</option>
              <option v-for="s in STATUS_OPTIONS" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>

          <label class="flex items-center gap-2.5 rounded-2xl bg-[#FAF7F2] border border-[#DFD1C2] px-3.5 py-2.5 text-xs font-bold text-[#2A2623] cursor-pointer">
            <button
              type="button"
              class="checkbox-box"
              :class="{ 'checkbox-box--done': onlyFilled }"
              @click="onlyFilled = !onlyFilled"
            >
              {{ onlyFilled ? '✓' : '' }}
            </button>
            <span>Hanya sertakan hari yang sudah diisi</span>
          </label>
        </div>
      </div>

      <!-- Ringkasan Pratinjau -->
      <div class="rounded-[24px] bg-[#FFFFFF] border-2 border-[#DFD1C2] p-5 mb-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <p class="font-black text-sm text-[#1E1B18] m-0">Pratinjau Dokumen Final</p>
          <span class="chip chip-ink">{{ selectedLogs.length }} catatan siap ekspor</span>
        </div>
        <div class="grid sm:grid-cols-3 gap-2.5 text-xs mb-3.5">
          <div class="rounded-2xl bg-[#FAF7F2] border border-[#E2D4C5] p-3">
            <p class="m-0 text-[10px] font-extrabold text-[#6E6257]">MAHASISWA</p>
            <p class="m-0 mt-1 font-black text-[#1E1B18] truncate">{{ profile.namaLengkap }}</p>
          </div>
          <div class="rounded-2xl bg-[#FAF7F2] border border-[#E2D4C5] p-3">
            <p class="m-0 text-[10px] font-extrabold text-[#6E6257]">DISETUJUI</p>
            <p class="m-0 mt-1 font-black text-[#1E1B18]">{{ approvedCount }} dari {{ selectedLogs.length }} catatan</p>
          </div>
          <div class="rounded-2xl bg-[#FAF7F2] border border-[#E2D4C5] p-3">
            <p class="m-0 text-[10px] font-extrabold text-[#6E6257]">BUKTI KEGIATAN</p>
            <p class="m-0 mt-1 font-black text-[#1E1B18]">{{ buktiCount }} foto tercatat</p>
          </div>
        </div>
        <p class="text-xs text-[#4A433C] m-0 leading-relaxed">
          Periode: <strong>{{ formatDateID(profile.startDate, true) }} – {{ formatDateID(profile.endDate, true) }}</strong> ·
          Pembimbing: <strong>{{ profile.namaPembimbing }}</strong> ·
          Termasuk kolom pengesahan tanda tangan di halaman akhir.
        </p>
      </div>

      <p
        v-if="downloadedNotice"
        class="text-xs font-bold text-[#1E1B18] bg-[#EFE6DC] border border-[#CFC0AE] rounded-2xl px-4 py-2.5 mb-4"
      >
        ✓ {{ downloadedNotice }}
      </p>

      <div class="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-[#EAE0D5]">
        <button class="btn btn-sm btn-quiet" type="button" @click="emit('close')">Tutup</button>
        <button
          class="btn btn-sm btn-secondary"
          type="button"
          :disabled="!selectedLogs.length"
          @click="handlePrint"
        >
          🖨️ Cetak Logbook Final
        </button>
        <button
          class="btn btn-sm btn-primary"
          type="button"
          :disabled="!selectedLogs.length || downloading"
          @click="handleDownloadPdf"
        >
          {{ downloading ? 'Menyusun PDF…' : '📄 Unduh File Final (.pdf)' }}
        </button>
      </div>
        </div>
      </div>
    </Teleport>
  </ClientOnly>
</template>
