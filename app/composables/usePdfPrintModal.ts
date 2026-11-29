import { buildSingleImagePdf, rasterizeImageUrlToJpeg } from '~/utils/evaluationPdf'

export interface PdfPrintModalState {
  open: boolean
  title: string
  subtitle: string
  filename: string
  blobUrl: string
  sourceUrl: string
  isImageAsset: boolean
  loading: boolean
  error: string
}

// Keep non-serializable print callback outside Nuxt useState
let activePrintHandler: (() => void | Promise<void>) | null = null

function printCleanImageHtml(imageUrl: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.left = '-9999px'
  iframe.style.top = '0'
  iframe.style.width = '210mm'
  iframe.style.height = '297mm'
  iframe.style.border = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  if (!doc) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Rekapin!</title>
    <style>
      @page { size: A4; margin: 10mm; }
      html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #fff; }
      body { display: flex; align-items: flex-start; justify-content: center; }
      img { max-width: 100%; max-height: 277mm; width: auto; height: auto; object-fit: contain; display: block; }
    </style>
  </head>
  <body>
    <img src="${imageUrl.replace(/"/g, '&quot;')}" alt="" />
  </body>
</html>`)
  doc.close()

  const cleanup = () => {
    window.setTimeout(() => iframe.remove(), 2500)
  }

  const runPrint = () => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      cleanup()
    }
  }

  const img = doc.querySelector('img')
  if (img && !img.complete) {
    img.onload = runPrint
    img.onerror = cleanup
  } else {
    window.setTimeout(runPrint, 120)
  }
}

export function usePdfPrintModal() {
  const state = useState<PdfPrintModalState>('rekapin-pdf-print-modal', () => ({
    open: false,
    title: '',
    subtitle: '',
    filename: 'dokumen-rekapin.pdf',
    blobUrl: '',
    sourceUrl: '',
    isImageAsset: false,
    loading: false,
    error: '',
  }))

  function revokeCurrentUrl() {
    if (import.meta.client && state.value.blobUrl) {
      try {
        URL.revokeObjectURL(state.value.blobUrl)
      } catch {
        // ignore
      }
    }
  }

  function closePdfPreview() {
    revokeCurrentUrl()
    activePrintHandler = null
    state.value = {
      open: false,
      title: '',
      subtitle: '',
      filename: 'dokumen-rekapin.pdf',
      blobUrl: '',
      sourceUrl: '',
      isImageAsset: false,
      loading: false,
      error: '',
    }
  }

  function openPdfFromBytes(
    bytes: Uint8Array,
    opts: {
      title: string
      subtitle?: string
      filename: string
      onPrint?: () => void | Promise<void>
    },
  ) {
    if (!import.meta.client) return
    revokeCurrentUrl()
    activePrintHandler = opts.onPrint ?? null
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const blob = new Blob([copy.buffer], { type: 'application/pdf' })
    const blobUrl = URL.createObjectURL(blob)
    state.value = {
      open: true,
      title: opts.title,
      subtitle: opts.subtitle || '',
      filename: opts.filename,
      blobUrl,
      sourceUrl: '',
      isImageAsset: false,
      loading: false,
      error: '',
    }
  }

  async function openPdfFromAssetUrl(
    url: string,
    opts: { title: string; subtitle?: string; filename: string; isImage: boolean },
  ) {
    if (!import.meta.client) return
    revokeCurrentUrl()
    activePrintHandler = null
    const cleanFilename = opts.filename.toLowerCase().endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`
    state.value = {
      open: true,
      title: opts.title,
      subtitle: opts.subtitle || '',
      filename: cleanFilename,
      blobUrl: '',
      sourceUrl: url,
      isImageAsset: opts.isImage,
      loading: true,
      error: '',
    }

    try {
      if (opts.isImage) {
        const jpeg = await rasterizeImageUrlToJpeg(url)
        if (!jpeg) {
          throw new Error('Gagal memproses gambar template menjadi PDF siap cetak.')
        }
        const pdfBytes = buildSingleImagePdf(jpeg)
        openPdfFromBytes(pdfBytes, {
          title: opts.title,
          subtitle: opts.subtitle,
          filename: cleanFilename,
          onPrint: () => {
            closePdfPreview()
            printCleanImageHtml(url)
          },
        })
        return
      }

      const res = await fetch(url)
      if (!res.ok) throw new Error('Gagal memuat berkas PDF template dari server.')
      const buf = await res.arrayBuffer()
      openPdfFromBytes(new Uint8Array(buf), {
        title: opts.title,
        subtitle: opts.subtitle,
        filename: cleanFilename,
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyiapkan PDF siap cetak.'
      state.value = {
        ...state.value,
        loading: false,
        error: msg,
      }
    }
  }

  async function triggerPrint(): Promise<void> {
    if (!import.meta.client) return
    // 1. Custom glitch-free print path (clean responsive HTML print sheet or clean image print)
    if (activePrintHandler) {
      const handler = activePrintHandler
      await handler()
      return
    }
    // 2. Uploaded PDF asset: open in a full standalone tab (avoids Firefox PDF.js iframe clipping glitch)
    if (state.value.blobUrl) {
      const win = window.open(state.value.blobUrl, '_blank', 'noopener,noreferrer')
      win?.focus()
    }
  }

  return {
    state,
    openPdfFromBytes,
    openPdfFromAssetUrl,
    closePdfPreview,
    triggerPrint,
  }
}
