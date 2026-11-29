<script setup lang="ts">
const { session, today, currentMonth, dbMode, unreadCountForIntern, revisionCount, reviewCount, pendingLeaves, logout } = useRekapinStore()
useNotificationPolling()
const route = useRoute()
const router = useRouter()

const isMagang = computed(() => session.value?.role === 'magang' || route.path.startsWith('/magang'))
const monthLabel = computed(() => ['', 'Bulan 1', 'Bulan 2', 'Bulan 3'][currentMonth.value] ?? 'Bulan 1')

const magangTab = useDashboardTab('magang')
const pembimbingTab = useDashboardTab('pembimbing')

const activeTabId = computed(() => (isMagang.value ? magangTab.activeTab.value : pembimbingTab.activeTab.value))

interface NavTab {
  id: string
  icon: string
  label: string
  shortLabel: string
  badge?: number
}

const tabs = computed<NavTab[]>(() =>
  isMagang.value
    ? [
        { id: 'workspace-top', icon: '📋', label: 'Hari Ini', shortLabel: 'Hari Ini' },
        { id: 'jadwal-magang', icon: '🗓️', label: 'Jadwal & Laporan', shortLabel: 'Jadwal' },
        { id: 'penilaian-kinerja', icon: '⭐', label: 'Penilaian', shortLabel: 'Nilai' },
        { id: 'riwayat', icon: '📚', label: 'Logbook & Progres', shortLabel: 'Logbook' },
        { id: 'absensi-izin', icon: '⏰', label: 'Absensi & Izin', shortLabel: 'Izin' },
        { id: 'dokumen', icon: '📂', label: 'Dokumen & SOP', shortLabel: 'SOP' },
        { id: 'notifikasi', icon: '📥', label: 'Inbox', shortLabel: 'Inbox', badge: unreadCountForIntern.value },
      ]
    : [
        { id: 'review-log', icon: '🔍', label: 'Review Log', shortLabel: 'Review', badge: revisionCount.value + reviewCount.value },
        { id: 'persetujuan-izin', icon: '📝', label: 'Persetujuan Izin', shortLabel: 'Izin', badge: pendingLeaves.value.length },
        { id: 'jadwal-magang', icon: '🗓️', label: 'Jadwal & Laporan', shortLabel: 'Jadwal' },
        { id: 'penilaian-kinerja', icon: '⭐', label: 'Penilaian', shortLabel: 'Nilai' },
        { id: 'kelola-dokumen', icon: '📂', label: 'Dokumen & SOP', shortLabel: 'SOP' },
        { id: 'panduan-harian', icon: '📝', label: 'Panduan', shortLabel: 'Panduan' },
        { id: 'kirim-notifikasi', icon: '📨', label: 'Notifikasi', shortLabel: 'Notif' },
      ],
)

function selectTab(id: string) {
  if (isMagang.value) magangTab.setTab(id)
  else pembimbingTab.setTab(id)
}

async function doLogout() {
  logout()
  await router.push('/login')
}
</script>

<template>
  <div class="min-h-screen">
    <header class="no-print sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur border-b border-[#DFD1C2]">
      <!-- Tier 1: Compact Top Utility Bar -->
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <NuxtLink
            to="/"
            class="grid place-items-center w-8 h-8 rounded-full bg-[#FAF7F2] border border-[#DFD1C2] p-0.5 shadow-[0_2px_6px_rgba(42,38,35,0.06)] no-underline shrink-0 transition-transform duration-200 hover:-rotate-6"
            aria-label="Beranda Rekapin!"
          >
            <img src="/favicon.svg?v=2" alt="Logo Rekapin!" class="w-full h-full object-contain" />
          </NuxtLink>
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-black text-sm sm:text-base tracking-tight text-[#1E1B18] truncate">Rekapin!</span>
            <span class="hidden sm:inline-flex items-center rounded-full bg-[#F3EAE0] border border-[#DFD1C2] px-2 py-0.5 text-[10px] font-bold text-[#4A433C] truncate">
              {{ isMagang ? 'Mahasiswa Magang' : 'Pembimbing' }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <span v-if="isMagang" class="chip chip-accent hidden md:inline-flex !py-0.5 !px-2 !text-[10px]">
            {{ monthLabel }}
          </span>
          <span class="chip hidden sm:inline-flex !py-0.5 !px-2 !text-[10px]">{{ today }}</span>
          <span
            v-if="dbMode === 'tidb-cloud'"
            class="chip hidden lg:inline-flex !py-0.5 !px-2 !text-[10px]"
            title="Tersinkronisasi ke TiDB Cloud"
          >
            ● TiDB Cloud
          </span>
          <ThemeToggle compact />
          <button
            class="rounded-full border border-[#CFC0AE] bg-[#F3EAE0] hover:bg-[#EAE0D5] px-2.5 py-1 text-[11px] font-semibold text-[#1E1B18] cursor-pointer transition-colors"
            type="button"
            @click="doLogout"
          >
            Keluar
          </button>
        </div>
      </div>

      <!-- Tier 2: Instant View-Switcher Navigation Sub-Bar (wraps cleanly on mobile so all tabs stay visible) -->
      <div class="header-subbar border-t border-[#EAE0D5] bg-[#F6EFE7]/90">
        <nav
          aria-label="Navigasi Dashboard"
          role="tablist"
          class="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 flex flex-wrap md:flex-nowrap items-center gap-1 sm:gap-1.5 md:overflow-x-auto no-scrollbar"
        >
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="activeTabId === tab.id"
            class="header-tab !px-2.5 sm:!px-3 !py-1 sm:!py-1.5 !text-[11px] sm:!text-xs"
            :class="{ 'header-tab--active': activeTabId === tab.id }"
            @click="selectTab(tab.id)"
          >
            <span aria-hidden="true">{{ tab.icon }}</span>
            <span class="sm:hidden">{{ tab.shortLabel }}</span>
            <span class="hidden sm:inline">{{ tab.label }}</span>
            <span
              v-if="tab.badge && tab.badge > 0"
              class="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full text-[9.5px] font-black leading-none"
              :class="activeTabId === tab.id ? 'bg-[#FAF7F2] text-[#1E1B18]' : 'bg-[#1E1B18] text-[#FAF7F2]'"
            >
              {{ tab.badge }}
            </span>
          </button>
        </nav>
      </div>
    </header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 py-4">
      <slot />
    </main>

    <div class="no-print h-6" />
    <PdfPrintModal />
  </div>
</template>
