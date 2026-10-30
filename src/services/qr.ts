/**
 * QR codes encode a URL to the digital record (…/#/lots/LOT-001).
 * A scan IDENTIFIES the digital record; it does not physically verify the goods.
 */
import QRCode from 'qrcode'

export function appBaseUrl(override?: string): string {
  const env = (import.meta.env.VITE_PUBLIC_URL as string | undefined)?.trim()
  const base = override?.trim() || env || `${window.location.origin}${window.location.pathname}`
  return base.replace(/#.*$/, '').replace(/\/?$/, '/')
}

export const lotUrl = (id: string, override?: string) => `${appBaseUrl(override)}#/lots/${encodeURIComponent(id)}`
export const productUrl = (id: string, override?: string) => `${appBaseUrl(override)}#/products/${encodeURIComponent(id)}`

export async function qrSvg(text: string, dark = '#0c3b2c'): Promise<string> {
  return QRCode.toString(text, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark, light: '#ffffff' } })
}

export async function qrDataUrl(text: string, size = 512): Promise<string> {
  return QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 2, width: size, color: { dark: '#0c3b2c', light: '#ffffff' } })
}

/** Resolve scanned/typed text: a record URL, a lot ID or a product ID. */
export function parseScan(raw: string): { kind: 'lot' | 'product'; id: string } | null {
  const s = raw.trim()
  if (!s) return null
  const url = s.match(/#\/(lots|products)\/([^/?#\s]+)/i)
  if (url) return { kind: url[1].toLowerCase() === 'lots' ? 'lot' : 'product', id: decodeURIComponent(url[2]).toUpperCase() }
  const up = s.toUpperCase()
  if (/^LOT-[\w.-]+$/.test(up)) return { kind: 'lot', id: up }
  if (/^(MP|EM|SF|PF)-\d{4}-\d{3}$/.test(up)) return { kind: 'product', id: up }
  return null
}
