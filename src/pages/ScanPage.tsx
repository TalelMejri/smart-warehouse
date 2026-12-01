import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import jsQR from 'jsqr'
import { Camera, CameraOff, ImageUp, Keyboard, ScanLine, Info, Smartphone } from 'lucide-react'
import { useI18n } from '@/i18n'
import { parseScan, lotUrl } from '@/services/qr'
import { useWarehouseStore, warehouse } from '@/stores/warehouse'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/PageHeader'
import { QrCode } from '@/components/trace/QrCode'
import { StatusBadge } from '@/components/ui/StatusBadge'

const SAMPLES = ['LOT-001', 'LOT-021', 'LOT-008', 'LOT-029']

export default function ScanPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const navigate = useNavigate()

  const video = useRef<HTMLVideoElement | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const raf = useRef(0)
  const camOnRef = useRef(false)
  const [camOn, setCamOn] = useState(false)
  const [camError, setCamError] = useState('')
  const [manual, setManual] = useState('')
  const [manualError, setManualError] = useState('')
  const [uploadError, setUploadError] = useState('')

  function context() {
    canvas.current ??= document.createElement('canvas')
    return canvas.current.getContext('2d', { willReadFrequently: true })
  }

  function stopCamera() {
    cancelAnimationFrame(raf.current)
    stream.current?.getTracks().forEach((tr) => tr.stop())
    stream.current = null
    camOnRef.current = false
    setCamOn(false)
  }
  useEffect(() => stopCamera, [])

  function resolve(text: string): boolean {
    const r = parseScan(text)
    if (!r) return false
    if (r.kind === 'lot' && warehouse.api.lot(r.id)) {
      stopCamera()
      navigate(`/lots/${r.id}?via=scan`)
      return true
    }
    if (r.kind === 'product' && warehouse.api.product(r.id)) {
      stopCamera()
      navigate(`/products/${r.id}`)
      return true
    }
    return false
  }

  function loop() {
    const v = video.current
    const ctx = context()
    if (!camOnRef.current || !v || !ctx) return
    if (v.readyState >= 2 && v.videoWidth) {
      const c = canvas.current!
      const w = 640
      const h = Math.round((v.videoHeight / v.videoWidth) * w)
      c.width = w
      c.height = h
      ctx.drawImage(v, 0, 0, w, h)
      const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
      if (code?.data) {
        if (resolve(code.data)) return
        setCamError(t('scan.errUnknown', { text: code.data.slice(0, 60) }))
      }
    }
    raf.current = requestAnimationFrame(loop)
  }

  async function startCamera() {
    setCamError('')
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamError(t('scan.errInsecure'))
      return
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      camOnRef.current = true
      setCamOn(true)
      if (!video.current) return
      video.current.srcObject = stream.current
      await video.current.play()
      loop()
    } catch (e) {
      const name = (e as DOMException)?.name
      setCamError(name === 'NotAllowedError' ? t('scan.errDenied') : name === 'NotFoundError' ? t('scan.errNoCamera') : t('scan.errGeneric'))
      stopCamera()
    }
  }

  async function onUpload(e: ChangeEvent<HTMLInputElement>) {
    setUploadError('')
    const input = e.target
    const file = input.files?.[0]
    const ctx = context()
    if (!file || !ctx) return
    try {
      const c = canvas.current!
      const bmp = await createImageBitmap(file)
      const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height))
      c.width = Math.round(bmp.width * scale)
      c.height = Math.round(bmp.height * scale)
      ctx.drawImage(bmp, 0, 0, c.width, c.height)
      const code = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height)
      if (!code) setUploadError(t('scan.errNoQr'))
      else if (!resolve(code.data)) setUploadError(t('scan.errUnknown', { text: code.data.slice(0, 60) }))
    } catch {
      setUploadError(t('scan.errNoQr'))
    } finally {
      input.value = ''
    }
  }

  function submitManual(e: FormEvent) {
    e.preventDefault()
    setManualError('')
    if (!manual.trim()) return setManualError(t('scan.errEmpty'))
    if (!resolve(manual)) setManualError(t('scan.errNotFound', { text: manual.trim() }))
  }

  return (
    <>
      <PageHeader title={t('scan.title')} subtitle={t('scan.subtitle')} />

      <div className="mb-4 flex items-start gap-2 rounded-md border border-info/30 bg-info-50 px-3 py-2.5 text-[13.5px] text-info">
        <Info className="mt-0.5 size-4 shrink-0" />
        <span>{t('scan.disclaimer')}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="panel">
          <div className="panel-head">
            <h3 className="panel-title flex items-center gap-2">
              <Camera className="size-4 text-brand" />
              {t('scan.camera')}
            </h3>
            {camOn && (
              <Button variant="secondary" size="sm" onClick={stopCamera}>
                <CameraOff className="size-4" /> {t('scan.stop')}
              </Button>
            )}
          </div>
          <div className="panel-body">
            <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md bg-ink">
              <video ref={video} hidden={!camOn} className="h-full w-full object-cover" playsInline muted />
              {camOn ? (
                <div className="pointer-events-none absolute inset-[18%] rounded-md border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                  <div className="absolute inset-x-0 top-1/2 h-0.5 bg-green/90" />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 p-6 text-center text-white/80">
                  <ScanLine className="size-10" />
                  <Button variant="green" onClick={startCamera}>
                    <Camera className="size-4" /> {t('scan.start')}
                  </Button>
                  <p className="max-w-xs text-[12.5px] text-white/60">{t('scan.cameraHint')}</p>
                </div>
              )}
            </div>
            {camError && (
              <p className="error-text mt-2" role="alert">
                {camError}
              </p>
            )}

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <form noValidate onSubmit={submitManual}>
                <Label className="flex items-center gap-1.5" htmlFor="manual">
                  <Keyboard className="size-4" />
                  {t('scan.manual')}
                </Label>
                <div className="flex gap-2">
                  <Input id="manual" value={manual} onChange={(e) => setManual(e.target.value)} className="code uppercase" placeholder="LOT-001 / MP-2026-001" autoComplete="off" />
                  <Button type="submit">{t('scan.open')}</Button>
                </div>
                {manualError && (
                  <p className="error-text" role="alert">
                    {manualError}
                  </p>
                )}
              </form>
              <div>
                <Label className="flex items-center gap-1.5" htmlFor="upload">
                  <ImageUp className="size-4" />
                  {t('scan.upload')}
                </Label>
                <Input
                  id="upload"
                  type="file"
                  accept="image/*"
                  className="file:me-3 file:rounded-xs file:border-0 file:bg-canvas file:px-2 file:py-1 file:text-[13px]"
                  onChange={onUpload}
                />
                {uploadError && (
                  <p className="error-text" role="alert">
                    {uploadError}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="panel">
            <div className="panel-head">
              <h3 className="panel-title">{t('scan.simulate')}</h3>
            </div>
            <ul className="divide-y divide-line">
              {SAMPLES.map((id) => {
                const lot = wh.lot(id)
                return (
                  <li key={id}>
                    <button className="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-canvas" onClick={() => resolve(id)}>
                      <ScanLine className="size-4 text-ink-3" />
                      <span className="code w-20 font-medium">{id}</span>
                      <span className="min-w-0 flex-1 truncate text-[13.5px]">{wh.product(lot?.productId)?.name}</span>
                      {lot && <StatusBadge kind="qc" value={lot.qcStatus} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
          <div className="panel flex items-center gap-4 p-4">
            <QrCode value={lotUrl('LOT-001', wh.settings.qrBaseUrl)} size={128} />
            <div className="text-[13.5px]">
              <div className="mb-1 flex items-center gap-1.5 font-medium">
                <Smartphone className="size-4 text-brand" />
                {t('scan.phoneTitle')}
              </div>
              <p className="text-ink-2">{t('scan.phoneText')}</p>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
