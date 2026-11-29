<script setup lang="ts">
definePageMeta({ layout: 'default' })

const workflowSteps = [
  {
    n: '01',
    icon: '📌',
    t: 'Buka Panduan Harian',
    d: 'Cek tugas & SOP yang disiapkan untuk hari ini.',
    cardClass: 'bg-[#EDF4EF] border-[#C5D9CC]',
    badgeClass: 'bg-[#FFFFFF] border-[#C5D9CC] text-[#2F4A39]',
  },
  {
    n: '02',
    icon: '✏️',
    t: 'Kerjakan & Catat',
    d: 'Tulis aktivitas, hasil, kendala, dan jam kerja.',
    cardClass: 'bg-[#FBF4E3] border-[#E5D4A9]',
    badgeClass: 'bg-[#FFFFFF] border-[#E5D4A9] text-[#5B4720]',
  },
  {
    n: '03',
    icon: '📸',
    t: 'Lampirkan Bukti',
    d: 'Ambil foto langsung dari kamera atau unggah berkas.',
    cardClass: 'bg-[#EDF4F8] border-[#C3D6E2]',
    badgeClass: 'bg-[#FFFFFF] border-[#C3D6E2] text-[#2E4A5E]',
  },
  {
    n: '04',
    icon: '✅',
    t: 'Ditinjau Pembimbing',
    d: 'Terima feedback, revisi, atau persetujuan dengan jelas.',
    cardClass: 'bg-[#FAF0E8] border-[#E4C8B4]',
    badgeClass: 'bg-[#FFFFFF] border-[#E4C8B4] text-[#6B422E]',
  },
]

const benefits = [
  { text: 'Target harian dan bulanan terlihat jelas', pillClass: 'bg-[#E5EFE8] text-[#2F4A39]' },
  { text: 'Bukti kegiatan dari kamera atau berkas', pillClass: 'bg-[#F7EED6] text-[#5B4720]' },
  { text: 'Masukan pembimbing yang mudah ditindaklanjuti', pillClass: 'bg-[#E4EEF4] text-[#2E4A5E]' },
  { text: 'Rekap siap dicetak & diunduh PDF untuk laporan akhir', pillClass: 'bg-[#F6E6DB] text-[#6B422E]' },
]
</script>

<template>
  <div>
    <RekapinHero />

    <section class="max-w-6xl mx-auto px-4 py-6">
      <div
        class="rounded-[32px] bg-[#FAF7F2] border-2 border-[#DFD1C2] shadow-[0_10px_26px_rgba(42,38,35,0.05)] p-6 sm:p-8"
      >
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div
            v-for="step in workflowSteps"
            :key="step.n"
            class="rounded-[24px] border-2 p-5 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1"
            :class="step.cardClass"
          >
            <div>
              <div class="flex items-center justify-between gap-2 mb-3.5">
                <span
                  class="inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold"
                  :class="step.badgeClass"
                >
                  {{ step.n }}
                </span>
                <span class="text-lg leading-none" aria-hidden="true">{{ step.icon }}</span>
              </div>
              <p class="font-black text-base text-[#1E1B18] mt-0 mb-1.5">{{ step.t }}</p>
              <p class="text-sm text-[#4A433C] leading-relaxed m-0">{{ step.d }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <ThreeMonthTimeline />

    <section class="max-w-6xl mx-auto px-4 py-8">
      <div
        class="relative overflow-hidden rounded-[36px] bg-[#FAF7F2] border-2 border-[#DFD1C2] shadow-[0_10px_26px_rgba(42,38,35,0.05)] p-6 sm:p-10 grid md:grid-cols-2 gap-8 items-center"
      >
        <div
          aria-hidden="true"
          class="pointer-events-none absolute -bottom-16 -right-16 w-48 h-48 rounded-full bg-[#F6E6DB]/65"
        ></div>

        <div class="relative">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-4 -left-4 w-28 h-28 rounded-full bg-[#E5EFE8]/90"
          ></div>
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -bottom-4 -right-3 w-24 h-24 rounded-full bg-[#F7EED6]/90"
          ></div>
          <div
            class="relative rounded-[28px] bg-[#FFFFFF] border-2 border-[#DFD1C2] shadow-[0_8px_20px_rgba(42,38,35,0.05)] p-6 sm:p-7"
          >
            <span class="chip !bg-[#FBF4E3] !border-[#E5D4A9] !text-[#5B4720] mb-3">📌 CONTOH PANDUAN HARIAN</span>
            <h3 class="font-black text-xl text-[#1E1B18] mt-1 mb-2">Brief Modul — Minggu 7</h3>
            <p class="text-sm text-[#4A433C] leading-relaxed mt-0 mb-4">
              Petakan ketergantungan tugas, konfirmasi ke tim terkait, lalu lampirkan dokumen pendukung jika ada kesepakatan baru.
            </p>
            <div class="divide-y divide-[#EAE0D5] text-sm text-[#2A2623]">
              <p class="m-0 py-2.5 flex items-center gap-2.5">
                <span class="w-2 h-2 rounded-full bg-[#7CA68B]"></span>
                <span>Petakan ketergantungan tugas</span>
              </p>
              <p class="m-0 py-2.5 flex items-center gap-2.5">
                <span class="w-2 h-2 rounded-full bg-[#C7A65B]"></span>
                <span>Konfirmasi ke tim terkait</span>
              </p>
              <p class="m-0 py-2.5 flex items-center gap-2.5">
                <span class="w-2 h-2 rounded-full bg-[#7FA4BC]"></span>
                <span>Lampirkan dokumen pendukung bila perlu</span>
              </p>
            </div>
            <div class="mt-4 pt-3 border-t border-[#EAE0D5]">
              <span class="chip !bg-[#EDF4F8] !border-[#C3D6E2] !text-[#2E4A5E]">📎 Brief-Modul-Minggu-7.pdf</span>
            </div>
          </div>
        </div>

        <div class="relative z-10">
          <span class="chip !bg-[#FAF0E8] !border-[#E4C8B4] !text-[#6B422E] mb-3">✨ KENAPA REKAPIN</span>
          <h2 class="font-black text-3xl sm:text-4xl text-[#1E1B18] mt-1 mb-3 leading-tight">
            Satu catatan rapi untuk tiga bulan magang
          </h2>
          <p class="mb-5 text-[#4A433C] leading-relaxed">
            Target harian, bukti kegiatan, dan masukan pembimbing tersimpan rapi di satu tempat. Buka halaman, catat progresmu, lalu lanjut bekerja dengan tenang.
          </p>
          <ul class="list-none p-0 m-0 divide-y divide-[#EAE0D5] text-sm font-bold text-[#2A2623]">
            <li v-for="b in benefits" :key="b.text" class="py-2.5 flex items-center gap-3">
              <span
                class="grid place-items-center w-6 h-6 rounded-full text-xs font-black shrink-0"
                :class="b.pillClass"
              >
                ✓
              </span>
              <span>{{ b.text }}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <RoleEntryCards />
  </div>
</template>
