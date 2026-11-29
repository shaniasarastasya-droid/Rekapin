<script setup lang="ts">
const { state, closePdfPreview, triggerPrint } = usePdfPrintModal()
const panelRef = ref<HTMLElement | null>(null)
const printing = ref(false)

const previewIframeSrc = computed(() =>
  state.value.blobUrl ? `${state.value.blobUrl}#toolbar=1&navpanes=0&view=FitH` : '',
)

async function handlePrintClick() {
  if (!import.meta.client || printing.value) return
  printing.value = true
  try {
    await triggerPrint()
  } finally {
    printing.value = false
  }
}

useModalA11y(computed(() => state.value.open), closePdfPreview, panelRef)
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <div
        v-if="state.open"
        class="modal-backdrop modal-backdrop--top no-print"
        role="dialog"
        aria-modal="true"
        :aria-label="state.title || 'Pratinjau & Cetak Dokumen'"
        @click.self="closePdfPreview"
      >
        <div
          ref="panelRef"
          tabindex="-1"
          class="modal-panel modal-panel--wide !max-w-4xl rounded-[32px] bg-[#FAF7F2] border-2 border-[#DFD1C2] p-5 sm:p-6 rise-in"
        >
          <div class="flex items-start justify-between gap-3 mb-3.5">
            <div class="min-w-0">
              <span class="chip chip-ink">🖨️ PRATINJAU &amp; CETAK DOKUMEN</span>
              <h2 class="font-black text-lg sm:text-xl text-[#1E1B18] m-0 mt-1.5 truncate">
                {{ state.title }}
              </h2>
              <p v-if="state.subtitle" class="text-xs text-[#4A433C] m-0 mt-0.5">
                {{ state.subtitle }}
              </p>
            </div>
            <button class="btn btn-sm btn-quiet shrink-0" type="button" aria-label="Tutup" @click="closePdfPreview">
              ✕
            </button>
          </div>

          <div class="text-xs text-[#3B332C] bg-[#F3ECE4] border border-[#DFD1C2] rounded-2xl px-3.5 py-2.5 mb-3.5">
            <p class="m-0 leading-relaxed">
              Dokumen siap dicetak dengan layout bersih (sudut kanan atas kosong, tanpa alamat web).
              Pastikan opsi <strong>Print headers and footers</strong> tidak tercentang di dialog Print, atau klik <strong>Unduh PDF</strong> untuk menyimpan berkas final.
            </p>
          </div>

          <div class="rounded-[24px] border-2 border-[#DFD1C2] bg-[#F3ECE4] p-2 mb-4 overflow-hidden">
            <div v-if="state.loading" class="h-[64vh] grid place-items-center text-sm font-bold text-[#4A433C] bg-[#FFFFFF] rounded-2xl">
              Menyusun pratinjau dokumen siap cetak…
            </div>
            <div v-else-if="state.error" class="h-[40vh] grid place-items-center text-center p-6 bg-[#FFFFFF] rounded-2xl">
              <div>
                <p class="font-black text-base text-[#1E1B18] m-0">⚠️ {{ state.error }}</p>
                <p class="text-xs text-[#6E6257] m-0 mt-1">Coba tutup lalu ulangi lagi.</p>
              </div>
            </div>
            <iframe
              v-else-if="previewIframeSrc"
              :src="previewIframeSrc"
              :title="state.title"
              class="w-full h-[64vh] rounded-2xl border-0 bg-[#FFFFFF] block"
            />
          </div>

          <div class="flex flex-wrap items-center justify-end gap-2">
            <a
              v-if="state.blobUrl"
              class="btn btn-sm btn-quiet"
              :href="state.blobUrl"
              target="_blank"
              rel="noopener noreferrer"
            >
              ↗️ Buka PDF di Tab Baru
            </a>
            <a
              v-if="state.blobUrl"
              class="btn btn-sm btn-secondary"
              :href="state.blobUrl"
              :download="state.filename"
            >
              ⬇️ Unduh PDF
            </a>
            <button
              v-if="state.blobUrl"
              class="btn btn-sm btn-primary"
              type="button"
              :disabled="printing"
              @click="handlePrintClick"
            >
              {{ printing ? 'Menyiapkan cetak…' : '🖨️ Cetak Dokumen' }}
            </button>
            <button class="btn btn-sm btn-quiet" type="button" @click="closePdfPreview">
              Tutup
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </ClientOnly>
</template>
