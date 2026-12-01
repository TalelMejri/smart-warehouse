import { useEffect, useState } from 'react'
import { qrSvg } from '@/services/qr'

export function QrCode({ value, size = 160, label }: { value: string; size?: number; label?: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let alive = true
    qrSvg(value).then(
      (s) => alive && setSvg(s),
      () => alive && setSvg(''),
    )
    return () => {
      alive = false
    }
  }, [value])

  return (
    <figure className="inline-flex flex-col items-center">
      <div
        className="rounded-sm bg-white p-1 [&_svg]:h-full [&_svg]:w-full"
        style={{ width: `${size}px`, height: `${size}px` }}
        role="img"
        aria-label={label ?? value}
        // The SVG markup is generated locally by the qrcode library from our own URL.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {label && <figcaption className="code mt-1 text-[12px] text-ink-2">{label}</figcaption>}
    </figure>
  )
}
