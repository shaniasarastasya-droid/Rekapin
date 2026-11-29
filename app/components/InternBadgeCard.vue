<script setup lang="ts">
import { MONTH_INFO, formatDateID } from '#shared/types/internship'

const { profile, currentMonth, streak, targetWorkingDays, loggedCount } = useRekapinStore()
const month = computed(() => MONTH_INFO[currentMonth.value])
</script>

<template>
  <aside class="notebook-card overflow-hidden flex flex-col justify-between h-full">
    <div class="badge-header border-b border-[#3B332C] bg-[#1E1B18] px-4 py-2 flex items-center justify-between text-[#FAF7F2]">
      <span class="font-black text-[11px] tracking-widest">KARTU MAGANG</span>
      <span class="inline-flex items-center rounded-full bg-[#3B332C] px-2 py-0.5 text-[10px] font-bold">🎒 Aktif</span>
    </div>
    <div class="p-4 flex-1 flex flex-col justify-between gap-3">
      <div>
        <div class="flex items-center gap-3">
          <div class="w-11 h-11 rounded-2xl border border-[#DFD1C2] bg-[#F3EAE0] grid place-items-center text-xl shrink-0">
            🙋
          </div>
          <div class="min-w-0">
            <p class="font-black text-base leading-tight text-[#1E1B18] m-0 truncate">{{ profile.namaLengkap }}</p>
            <p class="text-[11px] text-[#4A433C] m-0 mt-0.5 truncate">{{ profile.divisiPosisi }}</p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 mt-3 text-[11px]">
          <div class="bg-[#FFFFFF] border border-[#E2D4C5] rounded-xl p-2.5">
            <p class="m-0 font-extrabold text-[9px] tracking-wider text-[#6E6257]">NIM / INSTANSI</p>
            <p class="m-0 leading-snug mt-0.5 text-[#1E1B18] font-semibold line-clamp-2">{{ profile.nimInstansi }}</p>
          </div>
          <div class="bg-[#FFFFFF] border border-[#E2D4C5] rounded-xl p-2.5">
            <p class="m-0 font-extrabold text-[9px] tracking-wider text-[#6E6257]">KONTAK</p>
            <p class="m-0 leading-snug mt-0.5 text-[#1E1B18] font-semibold truncate">{{ profile.whatsapp }}</p>
          </div>
        </div>

        <div class="mt-2.5 flex flex-wrap gap-1.5">
          <span class="chip" :class="month.chip">{{ month.emoji }} {{ month.label }}</span>
          <span class="chip chip-outline">🔥 {{ streak }} hari streak</span>
        </div>
      </div>

      <div class="pt-2.5 border-t border-dashed border-[#DFD1C2]">
        <div class="flex justify-between text-[11px] font-bold text-[#2A2623]">
          <span>Progres logbook</span>
          <span>{{ loggedCount }}/{{ targetWorkingDays }} hari</span>
        </div>
        <div class="h-2 rounded-full border border-[#DFD1C2] bg-[#EFE6DC] mt-1 overflow-hidden">
          <div
            class="progress-fill h-full rounded-full bg-[#1E1B18] transition-all duration-500"
            :style="{ width: `${Math.min(100, (loggedCount / Math.max(1, targetWorkingDays)) * 100)}%` }"
          ></div>
        </div>
        <p class="text-[10.5px] text-[#6E6257] m-0 mt-1.5 leading-snug">
          {{ formatDateID(profile.startDate) }} – {{ formatDateID(profile.endDate) }} · {{ profile.namaPembimbing }}
        </p>
      </div>
    </div>
  </aside>
</template>
