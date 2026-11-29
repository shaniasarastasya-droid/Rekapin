import { nextTick, onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

let activeModalCount = 0
let previousBodyOverflow = ''

function lockBodyScroll() {
  if (typeof document === 'undefined') return
  if (activeModalCount === 0) {
    previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  activeModalCount++
}

function unlockBodyScroll() {
  if (typeof document === 'undefined' || activeModalCount <= 0) return
  activeModalCount--
  if (activeModalCount === 0) {
    document.body.style.overflow = previousBodyOverflow
  }
}

export function useModalA11y(
  open: { readonly value: boolean },
  close: () => void,
  panelRef: Ref<HTMLElement | null>,
  enabled: () => boolean = () => true,
): void {
  let locked = false

  function syncScrollLock(isOpen: boolean) {
    if (isOpen && !locked) {
      lockBodyScroll()
      locked = true
    } else if (!isOpen && locked) {
      unlockBodyScroll()
      locked = false
    }
  }

  function onKeydown(event: KeyboardEvent) {
    if (!open.value || !enabled()) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'Tab' || !panelRef.value) return

    const panel = panelRef.value
    const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement,
    )
    if (!nodes.length) return
    const first = nodes[0]!
    const last = nodes[nodes.length - 1]!
    const active = document.activeElement as HTMLElement | null

    if (event.shiftKey && (active === first || !panel.contains(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
      event.preventDefault()
      first.focus()
    }
  }

  onMounted(() => {
    document.addEventListener('keydown', onKeydown)
    if (open.value) syncScrollLock(true)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKeydown)
    syncScrollLock(false)
  })

  watch(
    () => open.value,
    async (isOpen) => {
      syncScrollLock(isOpen)
      if (!isOpen || !enabled()) return
      await nextTick()
      const panel = panelRef.value
      if (!panel) return
      panel.scrollTop = 0
      panel.focus({ preventScroll: true })
      panel.scrollTop = 0
    },
  )
}
