import type { AppNotification, Role } from '#shared/types/internship'

export function useNotificationPolling(intervalMs = 30_000) {
  const store = useRekapinStore()
  let timer: ReturnType<typeof setInterval> | null = null

  async function poll(): Promise<void> {
    if (!import.meta.client || !store.hydrated.value) return
    const role: Role = store.session.value?.role ?? 'magang'
    try {
      const res = await $fetch<{
        ok: boolean
        notifications: AppNotification[]
        unreadCount: number
      }>('/api/notifications/unread', { query: { role } })
      if (res?.ok) store.applyPolledNotifications(res.notifications)
    } catch {
      // Keep the locally cached inbox when polling is unavailable.
    }
  }

  onMounted(() => {
    void poll()
    timer = setInterval(() => void poll(), intervalMs)
  })

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer)
    timer = null
  })

  return { poll }
}
