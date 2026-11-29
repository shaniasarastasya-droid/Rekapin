import { sanitizePdfText } from '~/utils/logbookPdf'

/**
 * Create a clean, URL-safe PDF filename slug.
 */
export function makePdfFilename(prefix: string, name: string, date: string): string {
  const slug = sanitizePdfText(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${prefix}-${slug || 'dokumen'}-${date}.pdf`
}
