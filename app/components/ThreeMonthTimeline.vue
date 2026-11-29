<script setup lang="ts">
import { MONTH_INFO, type InternshipMonth } from '#shared/types/internship'

const months = [1, 2, 3] as InternshipMonth[]

const monthStyles: Record<
  InternshipMonth,
  { card: string; badge: string; check: string; tabBg: string; dot: string }
> = {
  1: {
    card: 'bg-[#EDF4EF] border-[#C5D9CC]',
    badge: 'bg-[#FFFFFF] border-[#C5D9CC] text-[#2F4A39]',
    check: 'bg-[#DAE9DF] text-[#2F4A39]',
    tabBg: '!bg-[#DCECE1] !border-[#C5D9CC] !text-[#2F4A39]',
    dot: 'bg-[#4E7A5E]',
  },
  2: {
    card: 'bg-[#FBF4E3] border-[#E5D4A9]',
    badge: 'bg-[#FFFFFF] border-[#E5D4A9] text-[#5B4720]',
    check: 'bg-[#F2E4C2] text-[#5B4720]',
    tabBg: '!bg-[#F4E7C8] !border-[#E5D4A9] !text-[#5B4720]',
    dot: 'bg-[#9B7A34]',
  },
  3: {
    card: 'bg-[#EDF4F8] border-[#C3D6E2]',
    badge: 'bg-[#FFFFFF] border-[#C3D6E2] text-[#2E4A5E]',
    check: 'bg-[#D9E7F0] text-[#2E4A5E]',
    tabBg: '!bg-[#DCEAF2] !border-[#C3D6E2] !text-[#2E4A5E]',
    dot: 'bg-[#4B708B]',
  },
}
</script>

<template>
  <section id="perjalanan" class="max-w-6xl mx-auto px-4 py-10">
    <div class="text-center max-w-2xl mx-auto mb-9">
      <span class="chip !bg-[#E5EFE8] !border-[#C5D9CC] !text-[#2F4A39] mb-3">🗺️ PETA PERJALANAN</span>
      <h2 class="font-black text-3xl sm:text-4xl text-[#1E1B18] mt-1 mb-2.5 leading-tight">
        Tiga bulan, tiga fase yang jelas
      </h2>
      <p class="text-[#4A433C] text-sm sm:text-base mb-0 leading-relaxed">
        Setiap bulan punya panduan dan target yang berbeda. Rekapin menemani dari hari pertama sampai serah terima.
      </p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
      <article
        v-for="month in months"
        :key="month"
        class="rounded-[28px] border-2 shadow-[0_10px_26px_rgba(42,38,35,0.05)] p-6 sm:p-7 flex flex-col justify-between h-full transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_32px_rgba(42,38,35,0.08)]"
        :class="monthStyles[month].card"
      >
        <div>
          <div class="binder-divider">
            <span class="binder-tab" :class="monthStyles[month].tabBg">
              <span class="inline-block h-1.5 w-1.5 rounded-full" :class="monthStyles[month].dot"></span>
              {{ MONTH_INFO[month].label }}
            </span>
            <span class="text-xs font-semibold text-[#5C534A]">Fase {{ month }} dari 3</span>
          </div>

          <div class="flex items-center justify-between gap-2 mb-3">
            <span
              class="inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold"
              :class="monthStyles[month].badge"
            >
              0{{ month }}
            </span>
            <span class="text-xl leading-none" aria-hidden="true">{{ MONTH_INFO[month].emoji }}</span>
          </div>

          <h3 class="font-black text-xl text-[#1E1B18] mt-0 mb-1.5 leading-snug">
            {{ MONTH_INFO[month].title }}
          </h3>
          <p class="text-sm text-[#4A433C] mt-0 mb-4 leading-relaxed">
            {{ MONTH_INFO[month].subtitle }}
          </p>

          <ul class="list-none p-0 m-0 space-y-2 text-sm text-[#2A2623]">
            <li v-for="goal in MONTH_INFO[month].goals" :key="goal" class="flex items-start gap-2.5">
              <span
                class="grid place-items-center w-5 h-5 rounded-full text-[11px] font-black shrink-0 mt-0.5"
                :class="monthStyles[month].check"
              >
                ✓
              </span>
              <span>{{ goal }}</span>
            </li>
          </ul>
        </div>

        <div class="mt-6 pt-4 border-t border-black/10">
          <p class="text-xs font-extrabold tracking-wide text-[#5C534A] mt-0 mb-2">MILESTONE MINGGUAN</p>
          <ul class="list-none p-0 m-0 divide-y divide-black/8 text-xs text-[#3B332C]">
            <li v-for="m in MONTH_INFO[month].milestones" :key="m" class="py-2 font-medium">{{ m }}</li>
          </ul>
        </div>
      </article>
    </div>
  </section>
</template>
