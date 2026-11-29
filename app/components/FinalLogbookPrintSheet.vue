<script setup lang="ts">
import { MONTH_INFO, formatDateID, type DailyLog, type InternProfile } from '#shared/types/internship'

const props = defineProps<{
  profile: InternProfile
  logs: DailyLog[]
  scopeLabel: string
  generatedDate: string
}>()

const sortedLogs = computed(() => [...props.logs].sort((a, b) => a.date.localeCompare(b.date)))
const approvedCount = computed(() => sortedLogs.value.filter((l) => l.status === 'Disetujui').length)
const reviewCount = computed(() => sortedLogs.value.filter((l) => l.status === 'Menunggu Review').length)
const revisionCount = computed(() => sortedLogs.value.filter((l) => l.status === 'Perlu Revisi').length)
const totalBukti = computed(() =>
  sortedLogs.value.reduce((sum, l) => sum + l.attachments.filter((a) => a.kind === 'bukti').length, 0),
)
const totalPendukung = computed(() =>
  sortedLogs.value.reduce((sum, l) => sum + l.attachments.filter((a) => a.kind === 'pendukung').length, 0),
)
</script>

<template>
  <section class="print-only-sheet text-[#1E1B18]">
    <!-- Kop / Header Dokumen (sudut kanan atas bersih/kosong) -->
    <header class="rounded-2xl border-2 border-[#DFD1C2] bg-[#F3ECE4] p-5 mb-5 flex items-center justify-between gap-4">
      <div class="flex items-center gap-3.5">
        <span class="grid place-items-center w-11 h-11 rounded-full bg-[#1E1B18] text-[#FAF7F2] font-black text-base shrink-0">
          R!
        </span>
        <div>
          <h1 class="font-black text-xl m-0 tracking-tight text-[#1E1B18]">REKAPIN! — LOGBOOK HARIAN FINAL MAGANG</h1>
          <p class="text-xs text-[#4A433C] m-0 mt-1">
            Cakupan: <strong>{{ scopeLabel }}</strong> · Dicetak: {{ formatDateID(generatedDate, true) }}
          </p>
        </div>
      </div>
    </header>

    <!-- Identitas -->
    <div class="rounded-2xl border border-[#DFD1C2] bg-[#FAF7F2] p-4 mb-4">
      <p class="text-[11px] font-black tracking-wider text-[#6E6257] uppercase m-0 mb-2">Identitas Mahasiswa Magang</p>
      <div class="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
        <p class="m-0"><strong class="text-[#4A433C]">Nama:</strong> {{ profile.namaLengkap }}</p>
        <p class="m-0"><strong class="text-[#4A433C]">Pembimbing:</strong> {{ profile.namaPembimbing }}</p>
        <p class="m-0"><strong class="text-[#4A433C]">NIM / Instansi:</strong> {{ profile.nimInstansi }}</p>
        <p class="m-0"><strong class="text-[#4A433C]">Kontak:</strong> {{ profile.whatsapp }}</p>
        <p class="m-0"><strong class="text-[#4A433C]">Divisi / Posisi:</strong> {{ profile.divisiPosisi }}</p>
        <p class="m-0">
          <strong class="text-[#4A433C]">Periode:</strong>
          {{ formatDateID(profile.startDate, true) }} – {{ formatDateID(profile.endDate, true) }}
        </p>
      </div>
    </div>

    <!-- Ringkasan -->
    <div class="grid grid-cols-4 gap-2.5 mb-5 text-xs">
      <div class="rounded-xl border border-[#DFD1C2] bg-[#EDE3D8] p-3">
        <p class="m-0 text-[10px] font-extrabold text-[#5C534A]">TOTAL CATATAN</p>
        <p class="m-0 mt-1 text-base font-black">{{ sortedLogs.length }} hari</p>
      </div>
      <div class="rounded-xl border border-[#DFD1C2] bg-[#EDE3D8] p-3">
        <p class="m-0 text-[10px] font-extrabold text-[#5C534A]">DISETUJUI</p>
        <p class="m-0 mt-1 text-base font-black">{{ approvedCount }}</p>
      </div>
      <div class="rounded-xl border border-[#DFD1C2] bg-[#EDE3D8] p-3">
        <p class="m-0 text-[10px] font-extrabold text-[#5C534A]">REVIEW / REVISI</p>
        <p class="m-0 mt-1 text-base font-black">{{ reviewCount }} / {{ revisionCount }}</p>
      </div>
      <div class="rounded-xl border border-[#DFD1C2] bg-[#EDE3D8] p-3">
        <p class="m-0 text-[10px] font-extrabold text-[#5C534A]">BUKTI / DOKUMEN</p>
        <p class="m-0 mt-1 text-base font-black">{{ totalBukti }} / {{ totalPendukung }}</p>
      </div>
    </div>

    <!-- Rincian Logbook -->
    <h2 class="text-sm font-black tracking-wide uppercase border-b-2 border-[#8A6F57] pb-1.5 mb-3">
      Rincian Logbook Harian
    </h2>

    <div class="space-y-3">
      <article
        v-for="(log, idx) in sortedLogs"
        :key="log.id"
        class="rounded-2xl border border-[#DFD1C2] bg-[#FFFFFF] overflow-hidden break-inside-avoid"
      >
        <div class="bg-[#F3ECE4] border-b border-[#DFD1C2] px-4 py-2 flex items-center justify-between gap-2 text-xs">
          <p class="m-0 font-black">
            {{ idx + 1 }}. {{ formatDateID(log.date, true) }} ({{ MONTH_INFO[log.month].label }} · Minggu {{ log.week }})
          </p>
          <p class="m-0 font-bold text-[#3B332C]">
            {{ log.jamKerja || 'Jam: -' }} · [{{ log.status }}]
          </p>
        </div>
        <div class="p-3.5 text-xs space-y-1.5">
          <p class="m-0 whitespace-pre-line"><strong class="text-[#4A433C]">Aktivitas:</strong> {{ log.aktivitas || '—' }}</p>
          <p class="m-0 whitespace-pre-line"><strong class="text-[#4A433C]">Hasil / Output:</strong> {{ log.hasil || '—' }}</p>
          <p class="m-0 whitespace-pre-line"><strong class="text-[#4A433C]">Kendala &amp; Solusi:</strong> {{ log.kendalaSolusi || '—' }}</p>
          <p class="m-0 text-[#4A433C]">
            <strong>Lampiran:</strong>
            {{ log.attachments.filter((a) => a.kind === 'bukti').length }} foto bukti kegiatan ·
            {{ log.attachments.filter((a) => a.kind === 'pendukung').length }} dokumen pendukung
          </p>
          <div
            v-if="log.attachments.some((a) => a.dataUrl && (a.mime.startsWith('image/') || a.dataUrl.startsWith('data:image/')))"
            class="pt-2"
          >
            <p class="m-0 mb-1.5 text-[11px] font-bold text-[#4A433C]">Preview Bukti Gambar:</p>
            <div class="grid grid-cols-4 gap-2">
              <figure
                v-for="att in log.attachments.filter((a) => a.dataUrl && (a.mime.startsWith('image/') || a.dataUrl.startsWith('data:image/')))"
                :key="att.id"
                class="m-0 rounded-xl border border-[#DFD1C2] bg-[#FAF7F2] p-1.5"
              >
                <img
                  :src="att.dataUrl"
                  :alt="att.name"
                  class="w-full h-20 object-contain rounded-lg bg-[#FFFFFF]"
                />
                <figcaption class="text-[9px] text-[#5C534A] mt-1 truncate">
                  {{ att.kind === 'bukti' ? 'Bukti' : 'Dokumen' }}: {{ att.name }}
                </figcaption>
              </figure>
            </div>
          </div>
          <p v-if="log.feedback" class="m-0 pt-1.5 border-t border-[#EAE0D5]">
            <strong>Catatan Pembimbing:</strong> {{ log.feedback }}
          </p>
        </div>
      </article>

      <p v-if="!sortedLogs.length" class="text-xs text-[#6E6257]">
        Tidak ada catatan logbook pada cakupan filter ini.
      </p>
    </div>

    <!-- Lembar Pengesahan -->
    <footer class="mt-6 rounded-2xl border border-[#DFD1C2] bg-[#FAF7F2] p-5 break-inside-avoid">
      <div class="flex items-center justify-between text-xs mb-4">
        <p class="m-0 font-black uppercase tracking-wider text-[#6E6257]">Pengesahan Logbook Final</p>
        <p class="m-0 text-[#4A433C]">Tanggal: {{ formatDateID(generatedDate, true) }}</p>
      </div>
      <div class="grid grid-cols-2 gap-10 text-xs">
        <div>
          <p class="m-0 font-bold">Mahasiswa Magang,</p>
          <div class="h-16 border-b border-[#8A6F57] mb-1.5"></div>
          <p class="m-0 font-black">{{ profile.namaLengkap }}</p>
          <p class="m-0 text-[11px] text-[#6E6257]">{{ profile.nimInstansi }}</p>
        </div>
        <div>
          <p class="m-0 font-bold">Pembimbing,</p>
          <div class="h-16 border-b border-[#8A6F57] mb-1.5"></div>
          <p class="m-0 font-black">{{ profile.namaPembimbing }}</p>
          <p class="m-0 text-[11px] text-[#6E6257]">Pembimbing Lapangan / Dosen</p>
        </div>
      </div>
    </footer>
  </section>
</template>
