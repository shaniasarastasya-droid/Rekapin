export type ThemeMode = 'light' | 'dark'

const THEME_STORAGE_KEY = 'rekapin:theme:v1'

export function useTheme() {
  const theme = useState<ThemeMode>('rekapin-theme', () => 'light')
  const initialized = useState<boolean>('rekapin-theme-init', () => false)

  function applyTheme(mode: ThemeMode) {
    theme.value = mode
    if (!import.meta.client) return
    document.documentElement.classList.toggle('dark', mode === 'dark')
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) meta.content = mode === 'dark' ? '#1A1613' : '#EDE3D8'
  }

  function initTheme() {
    if (initialized.value || !import.meta.client) return
    initialized.value = true
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY)
      if (saved === 'dark' || saved === 'light') {
        applyTheme(saved)
        return
      }
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches
      applyTheme(prefersDark ? 'dark' : 'light')
    } catch {
      applyTheme('light')
    }
  }

  function setTheme(mode: ThemeMode) {
    applyTheme(mode)
    if (!import.meta.client) return
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode)
    } catch {
      // Ignore storage errors in private mode
    }
  }

  function toggleTheme() {
    setTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  const isDark = computed(() => theme.value === 'dark')

  return {
    theme,
    isDark,
    initTheme,
    setTheme,
    toggleTheme,
  }
}
