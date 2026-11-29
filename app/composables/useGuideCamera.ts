import { computed, nextTick, onBeforeUnmount, onMounted, ref, type ComputedRef, type Ref } from 'vue'

export interface GuideCamera {
  videoRef: Ref<HTMLVideoElement | null>
  stream: Ref<MediaStream | null>
  active: ComputedRef<boolean>
  captured: Ref<string | null>
  error: Ref<string>
  starting: Ref<boolean>
  supported: Ref<boolean>
  start: () => Promise<void>
  capture: () => void
  retake: () => Promise<void>
  stopTracks: () => void
}

export function useGuideCamera(): GuideCamera {
  const videoRef = ref<HTMLVideoElement | null>(null)
  const stream = ref<MediaStream | null>(null)
  const active = computed(() => !!stream.value)
  const captured = ref<string | null>(null)
  const error = ref('')
  const starting = ref(false)
  const supported = ref(false)

  onMounted(() => {
    supported.value = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  })

  function stopTracks(): void {
    const activeStream = stream.value
    if (activeStream) {
      activeStream.getTracks().forEach((track) => track.stop())
      stream.value = null
    }
    if (videoRef.value) videoRef.value.srcObject = null
  }

  async function start(): Promise<void> {
    error.value = ''
    if (!import.meta.client) return
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      error.value = 'Kamera tidak tersedia di browser ini. Gunakan unggah berkas sebagai gantinya.'
      return
    }
    starting.value = true
    stopTracks()
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      stream.value = media
      await nextTick()
      if (videoRef.value) {
        videoRef.value.srcObject = media
        await videoRef.value.play().catch(() => undefined)
      }
    } catch {
      error.value = 'Izin kamera ditolak atau kamera sedang dipakai. Coba lagi atau unggah berkas.'
    } finally {
      starting.value = false
    }
  }

  function capture(): void {
    error.value = ''
    const video = videoRef.value
    if (!video || !video.videoWidth) {
      error.value = 'Pratinjau kamera belum siap. Tekan "Nyalakan Kamera" dulu ya.'
      return
    }
    try {
      const maxWidth = 1280
      const scale = Math.min(1, maxWidth / video.videoWidth)
      const width = Math.round(video.videoWidth * scale)
      const height = Math.round(video.videoHeight * scale)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas unavailable')
      ctx.drawImage(video, 0, 0, width, height)
      captured.value = canvas.toDataURL('image/jpeg', 0.82)
      stopTracks()
    } catch {
      error.value = 'Gagal mengambil foto. Coba ulangi atau unggah berkas.'
    }
  }

  async function retake(): Promise<void> {
    captured.value = null
    await start()
  }

  onBeforeUnmount(stopTracks)

  return { videoRef, stream, active, captured, error, starting, supported, start, capture, retake, stopTracks }
}
