<script setup lang="ts">
const { session } = useRekapinStore()
const route = useRoute()

function isActiveNav(path: string, roleQuery?: string): boolean {
  if (roleQuery) {
    return route.path === path && route.query.role === roleQuery
  }
  return route.path === path
}
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <header
      class="no-print sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur border-b border-[#DFD1C2]"
    >
      <div class="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
        <NuxtLink to="/" class="group flex items-center gap-2 no-underline text-[#1E1B18] shrink-0">
          <span
            class="grid place-items-center w-9 h-9 rounded-full bg-[#FAF7F2] border border-[#DFD1C2] p-0.5 shadow-[0_2px_6px_rgba(42,38,35,0.06)] transition-transform duration-200 group-hover:-rotate-6 shrink-0"
          >
            <img src="/favicon.svg?v=2" alt="Logo Rekapin!" class="w-full h-full object-contain" />
          </span>
          <div class="leading-tight">
            <span class="block font-black text-base tracking-tight text-[#1E1B18]">Rekapin!</span>
            <span class="hidden md:block text-[10px] font-semibold text-[#6E6257]">Panduan &amp; Logbook 3 Bulan</span>
          </div>
        </NuxtLink>

        <!-- Desktop Navigation (all links + theme toggle in 1 clean row) -->
        <nav aria-label="Navigasi Utama" class="hidden sm:flex items-center gap-1.5 whitespace-nowrap">
          <NuxtLink
            to="/"
            class="header-tab !rounded-full !px-3 !py-1.5 !text-xs"
            :class="{ 'header-tab--active': isActiveNav('/') }"
          >
            Beranda
          </NuxtLink>
          <NuxtLink
            to="/login?role=magang"
            class="header-tab !rounded-full !px-3 !py-1.5 !text-xs"
            :class="{ 'header-tab--active': isActiveNav('/login', 'magang') }"
          >
            Masuk Magang
          </NuxtLink>
          <NuxtLink
            to="/login?role=pembimbing"
            class="header-tab !rounded-full !px-3 !py-1.5 !text-xs"
            :class="{ 'header-tab--active': isActiveNav('/login', 'pembimbing') }"
          >
            Masuk Pembimbing
          </NuxtLink>
          <NuxtLink
            v-if="session"
            :to="session.role === 'magang' ? '/magang' : '/pembimbing'"
            class="btn btn-sm btn-primary !py-1.5 !px-3 !text-xs shrink-0"
          >
            Dashboard
          </NuxtLink>
          <ThemeToggle compact class="ml-0.5 shrink-0" />
        </nav>

        <!-- Mobile Top Utility Controls (Theme switch + Dashboard always clearly visible) -->
        <div class="flex sm:hidden items-center gap-1.5 shrink-0">
          <NuxtLink
            v-if="session"
            :to="session.role === 'magang' ? '/magang' : '/pembimbing'"
            class="btn btn-sm btn-primary !py-1.5 !px-2.5 !text-[11px]"
          >
            Dashboard
          </NuxtLink>
          <ThemeToggle class="!py-1.5 !px-2.5" />
        </div>
      </div>
    </header>

    <main class="flex-1">
      <slot />
    </main>

    <footer class="no-print px-4 pb-24 sm:pb-8 pt-6">
      <div
        class="max-w-6xl mx-auto rounded-[28px] bg-[#FAF7F2] border border-[#DFD1C2] shadow-[0_8px_24px_rgba(42,38,35,0.05)] px-5 sm:px-8 py-4 sm:py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm"
      >
        <div class="flex items-center gap-2.5">
          <span class="grid place-items-center w-8 h-8 rounded-full bg-[#FAF7F2] border border-[#DFD1C2] p-0.5 shrink-0">
            <img src="/favicon.svg?v=2" alt="Logo Rekapin!" class="w-full h-full object-contain" />
          </span>
          <p class="font-bold m-0 text-xs sm:text-sm text-[#1E1B18]">Rekapin! — teman logbook magang tiga bulanmu.</p>
        </div>
        <div class="flex items-center gap-3">
          <div aria-hidden="true" class="hidden sm:flex items-center gap-1.5">
            <span class="w-2.5 h-2.5 rounded-full bg-[#C5D9CC]"></span>
            <span class="w-2.5 h-2.5 rounded-full bg-[#E5D4A9]"></span>
            <span class="w-2.5 h-2.5 rounded-full bg-[#C3D6E2]"></span>
            <span class="w-2.5 h-2.5 rounded-full bg-[#E4C8B4]"></span>
          </div>
          <p class="m-0 text-xs text-[#4A433C] text-center sm:text-right">
            Dibuat untuk mahasiswa magang &amp; pembimbing · Fokus pada progres harian.
          </p>
        </div>
      </div>
    </footer>

    <!-- Mobile Bottom Navigation Dock (All links always visible without crowding top header) -->
    <nav
      aria-label="Navigasi Mobile"
      class="mobile-bottom-nav no-print sm:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur"
    >
      <div class="grid grid-cols-3 gap-1.5 px-3 py-2 max-w-md mx-auto">
        <NuxtLink
          to="/"
          class="header-tab justify-center !rounded-full !py-1.5 !px-2 !text-[11px]"
          :class="{ 'header-tab--active': isActiveNav('/') }"
        >
          <span aria-hidden="true">🏠</span>
          <span>Beranda</span>
        </NuxtLink>
        <NuxtLink
          to="/login?role=magang"
          class="header-tab justify-center !rounded-full !py-1.5 !px-2 !text-[11px]"
          :class="{ 'header-tab--active': isActiveNav('/login', 'magang') }"
        >
          <span aria-hidden="true">🎒</span>
          <span>Magang</span>
        </NuxtLink>
        <NuxtLink
          to="/login?role=pembimbing"
          class="header-tab justify-center !rounded-full !py-1.5 !px-2 !text-[11px]"
          :class="{ 'header-tab--active': isActiveNav('/login', 'pembimbing') }"
        >
          <span aria-hidden="true">📋</span>
          <span>Pembimbing</span>
        </NuxtLink>
      </div>
    </nav>
  </div>
</template>
