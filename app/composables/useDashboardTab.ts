export interface DashboardTabItem {
  id: string
  icon: string
  label: string
  badge?: number
}

export const MAGANG_TAB_IDS = [
  'workspace-top',
  'jadwal-magang',
  'penilaian-kinerja',
  'riwayat',
  'absensi-izin',
  'dokumen',
  'notifikasi',
] as const

export const PEMBIMBING_TAB_IDS = [
  'review-log',
  'persetujuan-izin',
  'jadwal-magang',
  'penilaian-kinerja',
  'kelola-dokumen',
  'panduan-harian',
  'kirim-notifikasi',
] as const

export function useDashboardTab(role: 'magang' | 'pembimbing') {
  const route = useRoute()
  const router = useRouter()
  const validIds: readonly string[] = role === 'magang' ? MAGANG_TAB_IDS : PEMBIMBING_TAB_IDS
  const defaultId = validIds[0]!

  const activeTab = useState<string>(`rekapin-tab-${role}`, () => defaultId)

  function syncFromHash(hash: string) {
    const clean = hash.replace(/^#/, '')
    if (clean && validIds.includes(clean)) {
      activeTab.value = clean
    } else if (!validIds.includes(activeTab.value)) {
      activeTab.value = defaultId
    }
  }

  watch(
    () => route.hash,
    (hash) => {
      syncFromHash(hash)
    },
    { immediate: true },
  )

  function setTab(id: string) {
    if (!validIds.includes(id)) return
    activeTab.value = id
    if (route.hash !== `#${id}`) {
      void router.replace({ hash: `#${id}` })
    }
    if (import.meta.client) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return {
    activeTab,
    setTab,
  }
}
