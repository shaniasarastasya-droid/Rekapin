<template>
  <section class="max-w-6xl mx-auto px-4 pt-5 pb-8">
    <div
      class="relative overflow-hidden rounded-[36px] bg-[#FAF7F2] border-2 border-[#E2D4C5] shadow-[0_12px_32px_rgba(42,38,35,0.06)] px-6 sm:px-10 md:px-14 py-12 md:py-16"
    >
      <!-- Subtle soft muted-pastel decorative corner blobs -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -top-20 -left-16 w-64 h-64 rounded-full bg-[#E5EFE8]/85"
      ></div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-24 -right-14 w-72 h-72 rounded-full bg-[#F7EED6]/90"
      ></div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute top-8 -right-12 w-44 h-44 rounded-full bg-[#E4EEF4]/80"
      ></div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-12 left-10 w-36 h-36 rounded-full bg-[#F6E6DB]/75"
      ></div>

      <!-- Subtle playful stationery dots in background -->
      <span
        aria-hidden="true"
        class="pointer-events-none hidden md:block absolute top-16 left-20 w-3.5 h-3.5 rounded-full bg-[#C5D9CC]"
      ></span>
      <span
        aria-hidden="true"
        class="pointer-events-none hidden md:block absolute top-28 right-24 w-3 h-3 rounded-full bg-[#E5D4A9]"
      ></span>
      <span
        aria-hidden="true"
        class="pointer-events-none hidden md:block absolute bottom-24 left-24 w-3 h-3 rounded-full bg-[#E4C8B4]"
      ></span>
      <span
        aria-hidden="true"
        class="pointer-events-none hidden md:block absolute bottom-20 right-28 w-4 h-4 rounded-full bg-[#C3D6E2]"
      ></span>

      <!-- Strictly centered hero content -->
      <div class="relative z-10 max-w-2xl mx-auto text-center flex flex-col items-center">
        <div
          class="inline-flex items-center gap-2 rounded-full bg-[#FBF4E3] border border-[#E5D4A9] px-4 py-1.5 text-xs font-bold text-[#5B4720] mb-7"
        >
          <span class="w-2 h-2 rounded-full bg-[#9B7A34]"></span>
          <span>Panduan Harian &amp; Logbook 3 Bulan</span>
        </div>

        <div class="mascot-stage !bg-[#F7EED6]/80 !border-[#E5D4A9] mb-7">
          <div class="mascot-stage-inner !border-[#EAE0D5]">
            <RekapinMascot size="md" />
          </div>
        </div>

        <h1 class="font-black text-4xl sm:text-5xl leading-[1.16] tracking-tight text-[#1E1B18] mt-0 mb-4">
          Magang 3 bulan,
          <span class="inline-block rounded-2xl bg-[#E5EFE8] px-3 py-0.5 text-[#1E1B18]">rekapnya rapi!</span>
        </h1>

        <p class="text-base sm:text-lg max-w-xl mx-auto leading-relaxed text-[#4A433C] mt-0 mb-8">
          Ikuti panduan harian, tulis aktivitas dan hasilnya, lalu catat kendala beserta solusinya. Bukti dari kamera atau berkas dan masukan pembimbing tetap berdampingan di satu tempat.
        </p>

        <div class="flex flex-col sm:flex-row items-center justify-center gap-3.5 w-full sm:w-auto">
          <NuxtLink
            to="/login?role=magang"
            class="btn btn-lg btn-primary w-full sm:w-auto px-7 py-3.5"
          >
            Masuk sebagai Mahasiswa Magang
          </NuxtLink>
          <NuxtLink
            to="/login?role=pembimbing"
            class="btn btn-lg btn-quiet w-full sm:w-auto px-7 py-3.5"
          >
            Masuk sebagai Pembimbing
          </NuxtLink>
        </div>

        <div
          class="mt-8 w-full max-w-xl rounded-2xl bg-[#EDF4F8] border border-[#C3D6E2] px-5 py-3.5 text-xs sm:text-sm text-[#355065] flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3"
        >
          <span class="inline-flex items-center rounded-full bg-[#FFFFFF] border border-[#C3D6E2] px-3 py-0.5 text-xs font-bold text-[#1E1B18] shrink-0">
            ✨ Akun Demo Siap Pakai
          </span>
          <span>Langsung coba alur Mahasiswa Magang &amp; Pembimbing tanpa daftar.</span>
        </div>

        <div class="mt-6 flex flex-wrap items-center justify-center gap-2">
          <span class="chip !bg-[#E5EFE8] !border-[#C5D9CC] !text-[#2F4A39]">🌱 01 · Fondasi</span>
          <span class="chip !bg-[#F7EED6] !border-[#E5D4A9] !text-[#5B4720]">🚀 02 · Eksekusi</span>
          <span class="chip !bg-[#E4EEF4] !border-[#C3D6E2] !text-[#2E4A5E]">🏁 03 · Rekap &amp; Serah Terima</span>
        </div>
      </div>
    </div>
  </section>
</template>
