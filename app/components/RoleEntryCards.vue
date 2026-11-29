<script setup lang="ts">
const roles = [
  {
    role: 'magang',
    no: '01',
    icon: '🎒',
    title: 'Mahasiswa Magang',
    desc: 'Ikuti panduan harian, isi logbook, ambil foto bukti, dan pantau progres tiga bulanmu dengan tenang.',
    points: ['Panduan harian & checklist', 'Kamera + unggah bukti kegiatan', 'Inbox revisi & jadwal briefing'],
    btn: 'Masuk sebagai Mahasiswa Magang',
    badgeClass: 'bg-[#E5EFE8] border-[#C5D9CC] text-[#2F4A39]',
    iconBoxClass: 'bg-[#EDF4EF] border-[#C5D9CC]',
    dotClass: 'bg-[#5E8D70]',
  },
  {
    role: 'pembimbing',
    no: '02',
    icon: '📋',
    title: 'Pembimbing',
    desc: 'Susun panduan harian, tinjau log dan bukti, lalu kirim notifikasi yang tepat sasaran ke mahasiswa.',
    points: ['Review log & beri feedback jelas', 'Kelola template, SOP & panduan harian', 'Kirim notifikasi & pengumuman tim'],
    btn: 'Masuk sebagai Pembimbing',
    badgeClass: 'bg-[#E4EEF4] border-[#C3D6E2] text-[#2E4A5E]',
    iconBoxClass: 'bg-[#EDF4F8] border-[#C3D6E2]',
    dotClass: 'bg-[#5B819B]',
  },
]
</script>

<template>
  <section id="masuk" class="max-w-6xl mx-auto px-4 py-12">
    <div
      class="relative overflow-hidden rounded-[36px] bg-[#F3ECE4]/95 border-2 border-[#E2D4C5] shadow-[0_10px_28px_rgba(42,38,35,0.04)] px-6 sm:px-10 py-10 sm:py-12"
    >
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -top-16 -left-12 w-52 h-52 rounded-full bg-[#E5EFE8]/65"
      ></div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-16 -right-12 w-56 h-56 rounded-full bg-[#E4EEF4]/65"
      ></div>

      <div class="relative z-10 text-center max-w-xl mx-auto mb-9">
        <span class="chip !bg-[#FBF4E3] !border-[#E5D4A9] !text-[#5B4720] mb-3">🚪 PILIH PINTU MASUK</span>
        <h2 class="font-black text-3xl sm:text-4xl text-[#1E1B18] mt-1 mb-2.5 leading-tight">
          Dua peran, satu ruang kerja
        </h2>
        <p class="text-[#4A433C] text-sm sm:text-base m-0 leading-relaxed">
          Masuk dengan akun demo yang sudah disiapkan, langsung bisa dicoba tanpa daftar.
        </p>
      </div>

      <div class="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch max-w-4xl mx-auto">
        <article
          v-for="item in roles"
          :key="item.role"
          class="rounded-[28px] bg-[#FAF7F2] border-2 border-[#DFD1C2] shadow-[0_10px_26px_rgba(42,38,35,0.05)] p-7 sm:p-8 flex flex-col justify-between h-full transition-all duration-200 hover:-translate-y-1 hover:border-[#CFC0AE] hover:shadow-[0_16px_32px_rgba(42,38,35,0.08)]"
        >
          <div>
            <div class="flex items-center justify-between gap-3 mb-4">
              <span
                class="inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold"
                :class="item.badgeClass"
              >
                {{ item.no }}
              </span>
              <span
                class="grid place-items-center w-11 h-11 rounded-2xl border text-xl"
                :class="item.iconBoxClass"
                aria-hidden="true"
              >
                {{ item.icon }}
              </span>
            </div>

            <h3 class="font-black text-2xl text-[#1E1B18] mt-0 mb-2 leading-snug">
              {{ item.title }}
            </h3>
            <p class="text-sm text-[#4A433C] leading-relaxed mt-0 mb-5">
              {{ item.desc }}
            </p>

            <ul class="list-none p-0 m-0 divide-y divide-[#EAE0D5] text-sm text-[#2A2623]">
              <li v-for="p in item.points" :key="p" class="py-2.5 flex items-center gap-2.5 font-medium">
                <span class="w-2 h-2 rounded-full shrink-0" :class="item.dotClass"></span>
                <span>{{ p }}</span>
              </li>
            </ul>
          </div>

          <div class="mt-7 pt-2">
            <NuxtLink :to="`/login?role=${item.role}`" class="btn btn-primary w-full py-3.5 px-6">
              {{ item.btn }}
            </NuxtLink>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
