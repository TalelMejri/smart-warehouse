/** Saves a Blob or data/object URL as a file through a temporary link. */
export function saveFile(data: Blob | string, filename: string) {
  const href = typeof data === 'string' ? data : URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.click()
  if (typeof data !== 'string') URL.revokeObjectURL(href)
}

/** RFC 4180 CSV cell. */
export const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
