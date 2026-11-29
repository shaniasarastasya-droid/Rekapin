<script setup lang="ts">
import {
  EVALUATION_CRITERIA,
  formatDateID,
  type InternProfile,
  type PerformanceEvaluation,
} from '#shared/types/internship'

defineProps<{
  mode: 'blank' | 'filled'
  evaluation: PerformanceEvaluation | null
  profile: InternProfile
  generatedDate: string
}>()
</script>

<template>
  <section class="print-only-sheet text-[#1E1B18]">
    <!-- Kop Formal (sudut kanan atas bersih/kosong) -->
    <header class="rounded-2xl border-2 border-[#DFD1C2] bg-[#F3ECE4] px-4 py-3 mb-3 flex items-center gap-3">
      <span class="grid place-items-center w-9 h-9 rounded-full bg-[#1E1B18] text-[#FAF7F2] font-black text-sm shrink-0">
        R!
      </span>
      <div>
        <h1 class="font-black text-lg m-0 tracking-tight text-[#1E1B18] leading-tight">
          LEMBAR PENILAIAN KINERJA MAGANG
        </h1>
        <p class="text-[11px] text-[#4A433C] m-0 mt-0.5">
          {{ mode === 'blank' ? 'Template Kosong (Pengisian Manual)' : 'Hasil Penilaian Kinerja Resmi — Lampiran Laporan Akhir' }}
          · Dicetak: {{ formatDateID(generatedDate, true) }}
        </p>
      </div>
    </header>

    <!-- Identitas Mahasiswa & Instansi -->
    <div class="rounded-2xl border border-[#DFD1C2] bg-[#FAF7F2] px-4 py-3 mb-3">
      <p class="text-[10px] font-black tracking-wider text-[#6E6257] uppercase m-0 mb-2">
        Identitas Mahasiswa &amp; Tempat Magang
      </p>
      <div class="grid grid-cols-2 gap-x-5 gap-y-2 text-[11px]">
        <div class="flex items-baseline gap-1.5">
          <span class="font-bold text-[#4A433C] shrink-0">Nama Mahasiswa:</span>
          <span v-if="mode === 'filled' && evaluation" class="font-semibold">{{ evaluation.internName }}</span>
          <span v-else class="flex-1 border-b border-dashed border-[#8A6F57]">&nbsp;</span>
        </div>
        <div class="flex items-baseline gap-1.5">
          <span class="font-bold text-[#4A433C] shrink-0">NIM / ID:</span>
          <span v-if="mode === 'filled' && evaluation" class="font-semibold">{{ evaluation.internNim || '—' }}</span>
          <span v-else class="flex-1 border-b border-dashed border-[#8A6F57]">&nbsp;</span>
        </div>
        <div class="flex items-baseline gap-1.5">
          <span class="font-bold text-[#4A433C] shrink-0">Perusahaan / Instansi:</span>
          <span v-if="mode === 'filled' && evaluation" class="font-semibold">{{ evaluation.companyName }}</span>
          <span v-else class="flex-1 border-b border-dashed border-[#8A6F57]">&nbsp;</span>
        </div>
        <div class="flex items-baseline gap-1.5">
          <span class="font-bold text-[#4A433C] shrink-0">Periode Evaluasi:</span>
          <span v-if="mode === 'filled' && evaluation" class="font-semibold">{{ evaluation.periodLabel }}</span>
          <span v-else class="flex-1 border-b border-dashed border-[#8A6F57]">&nbsp;</span>
        </div>
        <div class="flex items-baseline gap-1.5">
          <span class="font-bold text-[#4A433C] shrink-0">Divisi / Posisi:</span>
          <span v-if="mode === 'filled'">{{ profile.divisiPosisi }}</span>
          <span v-else class="flex-1 border-b border-dashed border-[#8A6F57]">&nbsp;</span>
        </div>
        <div class="flex items-baseline gap-1.5">
          <span class="font-bold text-[#4A433C] shrink-0">Pembimbing / PIC:</span>
          <span v-if="mode === 'filled'">{{ profile.namaPembimbing }}</span>
          <span v-else class="flex-1 border-b border-dashed border-[#8A6F57]">&nbsp;</span>
        </div>
      </div>
    </div>

    <!-- Tabel Rubrik Penilaian -->
    <div class="mb-3">
      <p class="text-[10px] font-black tracking-wider text-[#6E6257] uppercase m-0 mb-1.5">
        Rubrik Penilaian Kinerja (Skala 0 – 100)
      </p>
      <table class="w-full border-collapse text-[11px]">
        <thead>
          <tr class="bg-[#F3ECE4] text-[#1E1B18]">
            <th class="border border-[#DFD1C2] px-2.5 py-1.5 text-center w-9">No</th>
            <th class="border border-[#DFD1C2] px-2.5 py-1.5 text-left">Aspek Penilaian</th>
            <th class="border border-[#DFD1C2] px-2.5 py-1.5 text-center w-20">Skala</th>
            <th class="border border-[#DFD1C2] px-2.5 py-1.5 text-center w-24">Nilai</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, idx) in EVALUATION_CRITERIA" :key="item.key">
            <td class="border border-[#DFD1C2] px-2.5 py-1.5 text-center font-bold">{{ idx + 1 }}</td>
            <td class="border border-[#DFD1C2] px-2.5 py-1.5">
              <p class="m-0 font-bold text-[#1E1B18] leading-snug">{{ item.label }}</p>
              <p class="m-0 text-[9.5px] text-[#5C534A] leading-tight">{{ item.hint }}</p>
            </td>
            <td class="border border-[#DFD1C2] px-2.5 py-1.5 text-center text-[#5C534A]">0 – 100</td>
            <td class="border border-[#DFD1C2] px-2.5 py-1.5 text-center font-black text-xs">
              {{ mode === 'filled' && evaluation ? evaluation.scores[item.key] : '' }}
            </td>
          </tr>
          <tr class="bg-[#FAF7F2]">
            <td colspan="3" class="border border-[#DFD1C2] px-2.5 py-1.5 font-black text-right">
              Nilai Akhir (Rata-rata)
            </td>
            <td class="border border-[#DFD1C2] px-2.5 py-1.5 text-center font-black text-sm">
              {{ mode === 'filled' && evaluation ? evaluation.finalScore.toFixed(1) : '' }}
            </td>
          </tr>
          <tr class="bg-[#F3ECE4]">
            <td colspan="3" class="border border-[#DFD1C2] px-2.5 py-1.5 font-black text-right">
              Predikat Kinerja
            </td>
            <td class="border border-[#DFD1C2] px-2.5 py-1.5 text-center font-black text-[11px]">
              {{ mode === 'filled' && evaluation ? evaluation.predicate : '' }}
            </td>
          </tr>
        </tbody>
      </table>
      <p class="text-[9.5px] text-[#5C534A] m-0 mt-1">
        Acuan Predikat: A / Sangat Baik (85–100) · B / Baik (75–84,9) · C / Cukup (65–74,9) · D / Perlu Pembinaan (&lt; 65)
      </p>
    </div>

    <!-- Catatan & Rekomendasi Akhir -->
    <div class="rounded-2xl border border-[#DFD1C2] bg-[#FFFFFF] px-4 py-3 mb-3">
      <p class="text-[10px] font-black tracking-wider text-[#6E6257] uppercase m-0 mb-1.5">
        Catatan &amp; Rekomendasi Akhir
      </p>
      <p v-if="mode === 'filled' && evaluation?.notes" class="text-[11px] whitespace-pre-line leading-relaxed m-0 min-h-[52px]">
        {{ evaluation.notes }}
      </p>
      <div v-else class="space-y-4 pt-1.5 pb-0.5">
        <div class="border-b border-dashed border-[#CFC0AE]"></div>
        <div class="border-b border-dashed border-[#CFC0AE]"></div>
        <div class="border-b border-dashed border-[#CFC0AE]"></div>
        <div class="border-b border-dashed border-[#CFC0AE]"></div>
      </div>
    </div>

    <!-- Pengesahan Tanda Tangan & Stempel Perusahaan -->
    <footer class="rounded-2xl border border-[#DFD1C2] bg-[#FAF7F2] px-4 py-3 break-inside-avoid">
      <div class="flex items-center justify-between text-[11px] mb-2.5">
        <p class="m-0 font-black uppercase tracking-wider text-[#6E6257]">Pengesahan &amp; Stempel Instansi</p>
        <p class="m-0 text-[#4A433C]">Tanggal: {{ mode === 'filled' ? formatDateID(generatedDate, true) : '____ / ____ / 202__' }}</p>
      </div>
      <div class="grid grid-cols-2 gap-8 text-[11px] items-end">
        <div>
          <p class="m-0 font-bold">Mengetahui, Mahasiswa Magang</p>
          <div class="h-14 border-b border-[#8A6F57] mb-1"></div>
          <p class="m-0 font-black">{{ mode === 'filled' && evaluation ? evaluation.internName : '( ___________________________ )' }}</p>
          <p class="m-0 text-[9.5px] text-[#6E6257]">{{ mode === 'filled' && evaluation ? evaluation.internNim : 'NIM / ID Mahasiswa' }}</p>
        </div>
        <div>
          <p class="m-0 font-bold">Pembimbing / PIC Tempat Magang</p>
          <div class="h-14 border-b border-[#8A6F57] mb-1 flex items-center justify-end pr-2">
            <span class="inline-block border border-dashed border-[#8A6F57] rounded-xl px-2.5 py-1.5 text-[8.5px] font-bold text-[#6E6257] leading-tight">
              Tanda Tangan &amp;<br />Stempel Instansi
            </span>
          </div>
          <p class="m-0 font-black">{{ mode === 'filled' ? profile.namaPembimbing : '( ___________________________ )' }}</p>
          <p class="m-0 text-[9.5px] text-[#6E6257]">
            {{ mode === 'filled' && evaluation ? evaluation.companyName : 'Nama Perusahaan / Instansi' }}
          </p>
        </div>
      </div>
    </footer>
  </section>
</template>
