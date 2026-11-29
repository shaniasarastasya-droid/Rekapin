import type { DailyLog } from '#shared/types/internship'

function cleanLine(line: string): string {
  let value = line.trim()
  value = value.replace(/^([-*•–—]|\d+[.)])\s*/, '').trim()
  if (!value) return ''
  value = value.charAt(0).toUpperCase() + value.slice(1)
  value = value.replace(/\s{2,}/g, ' ')
  if (!/[.!?]$/.test(value)) value += '.'
  return value
}

export function polishText(input: string): string {
  if (!input?.trim()) return ''
  return input
    .split(/\r?\n|;\s*/)
    .map(cleanLine)
    .filter(Boolean)
    .join('\n')
}

export function polishDailyNotes(input: { aktivitas: string; hasil: string; kendalaSolusi: string }) {
  const aktivitas = polishText(input.aktivitas)
  const hasil = polishText(input.hasil)
  const kendalaSolusi = polishText(input.kendalaSolusi)
  return { aktivitas, hasil, kendalaSolusi }
}

export function weeklySummary(logs: DailyLog[]): string {
  const filled = logs.filter((l) => l.hasil.trim() || l.aktivitas.trim())
  if (!filled.length) return 'Belum ada catatan hasil untuk minggu ini. Isi logbook harian dulu ya.'

  const uniqueHasil = [...new Set(filled.map((l) => cleanLine(l.hasil)).filter(Boolean))]
  const uniqueAktivitas = [...new Set(filled.map((l) => cleanLine(l.aktivitas)).filter(Boolean))]
  const kendala = [...new Set(filled.map((l) => cleanLine(l.kendalaSolusi)).filter(Boolean))].filter(
    (k) => !/tidak ada kendala/i.test(k),
  )

  const parts: string[] = []
  parts.push(`Selama ${filled.length} hari kerja minggu ini, saya menyelesaikan ${uniqueAktivitas.length} jenis aktivitas yang tercatat.`)
  if (uniqueHasil.length) parts.push(`Hasil yang berhasil dicapai: ${uniqueHasil.join(' ')}`)
  if (kendala.length) parts.push(`Kendala yang dihadapi dan sudah ditangani: ${kendala.join(' ')}`)
  parts.push('Rencana minggu berikutnya adalah melanjutkan panduan harian yang telah ditetapkan pembimbing.')
  return parts.join('\n')
}

export function useLogPolish() {
  return { polishText, polishDailyNotes, weeklySummary }
}
