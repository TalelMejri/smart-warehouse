<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import jsQR from 'jsqr'
import { Camera, CameraOff, ImageUp, Keyboard, ScanLine, Info, Smartphone } from 'lucide-vue-next'
import { parseScan, lotUrl } from '@/services/qr'
import { useWarehouseStore } from '@/stores/warehouse'
import PageHeader from '@/components/ui/PageHeader.vue'
import QrCode from '@/components/trace/QrCode.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const router = useRouter()

const video = ref<HTMLVideoElement | null>(null)
const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d', { willReadFrequently: true })
const camOn = ref(false)
const camError = ref('')
const manual = ref('')
const manualError = ref('')
const uploadError = ref('')
let stream: MediaStream | null = null
let raf = 0

const SAMPLES = ['LOT-001', 'LOT-021', 'LOT-008', 'LOT-029']

function resolve(text: string): boolean {
  const r = parseScan(text)
  if (!r) return false
  if (r.kind === 'lot' && wh.lot(r.id)) {
    stopCamera()
    router.push({ path: `/lots/${r.id}`, query: { via: 'scan' } })
    return true
  }
  if (r.kind === 'product' && wh.product(r.id)) {
    stopCamera()
    router.push(`/products/${r.id}`)
    return true
  }
  return false
}

async function startCamera() {
  camError.value = ''
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    camError.value = t('scan.errInsecure')
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
    camOn.value = true
    await new Promise((r) => requestAnimationFrame(r))
    if (!video.value) return
    video.value.srcObject = stream
    await video.value.play()
    loop()
  } catch (e) {
    const name = (e as DOMException)?.name
    camError.value = name === 'NotAllowedError' ? t('scan.errDenied') : name === 'NotFoundError' ? t('scan.errNoCamera') : t('scan.errGeneric')
    stopCamera()
  }
}
function loop() {
  const v = video.value
  if (!camOn.value || !v || !ctx) return
  if (v.readyState >= 2 && v.videoWidth) {
    const w = 640
    const h = Math.round((v.videoHeight / v.videoWidth) * w)
    canvas.width = w
    canvas.height = h
    ctx.drawImage(v, 0, 0, w, h)
    const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
    if (code?.data) {
      if (resolve(code.data)) return
      camError.value = t('scan.errUnknown', { text: code.data.slice(0, 60) })
    }
  }
  raf = requestAnimationFrame(loop)
}
function stopCamera() {
  cancelAnimationFrame(raf)
  stream?.getTracks().forEach((tr) => tr.stop())
  stream = null
  camOn.value = false
}
onBeforeUnmount(stopCamera)

async function onUpload(e: Event) {
  uploadError.value = ''
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file || !ctx) return
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height))
    canvas.width = Math.round(bmp.width * scale)
    canvas.height = Math.round(bmp.height * scale)
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
    if (!code) uploadError.value = t('scan.errNoQr')
    else if (!resolve(code.data)) uploadError.value = t('scan.errUnknown', { text: code.data.slice(0, 60) })
  } catch {
    uploadError.value = t('scan.errNoQr')
  } finally {
    ;(e.target as HTMLInputElement).value = ''
  }
}
function submitManual() {
  manualError.value = ''
  if (!manual.value.trim()) {
    manualError.value = t('scan.errEmpty')
    return
  }
  if (!resolve(manual.value)) manualError.value = t('scan.errNotFound', { text: manual.value.trim() })
}
</script>

<template>
  <PageHeader :title="t('scan.title')" :subtitle="t('scan.subtitle')" />

  <div class="mb-4 flex items-start gap-2 rounded-md border border-info/30 bg-info-50 px-3 py-2.5 text-[13.5px] text-info">
    <Info class="mt-0.5 size-4 shrink-0" />
    <span>{{ t('scan.disclaimer') }}</span>
  </div>

  <div class="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
    <section class="panel">
      <div class="panel-head">
        <h3 class="panel-title flex items-center gap-2"><Camera class="size-4 text-green" />{{ t('scan.camera') }}</h3>
        <button v-if="camOn" class="btn btn-secondary btn-sm" @click="stopCamera"><CameraOff class="size-4" /> {{ t('scan.stop') }}</button>
      </div>
      <div class="panel-body">
        <div class="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-md bg-ink">
          <video v-show="camOn" ref="video" class="h-full w-full object-cover" playsinline muted />
          <div v-if="camOn" class="pointer-events-none absolute inset-[18%] rounded-md border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
            <div class="absolute inset-x-0 top-1/2 h-0.5 bg-green/90" />
          </div>
          <div v-if="!camOn" class="flex flex-col items-center gap-3 p-6 text-center text-white/80">
            <ScanLine class="size-10" />
            <button class="btn btn-green" @click="startCamera"><Camera class="size-4" /> {{ t('scan.start') }}</button>
            <p class="max-w-xs text-[12.5px] text-white/60">{{ t('scan.cameraHint') }}</p>
          </div>
        </div>
        <p v-if="camError" class="error-text mt-2" role="alert">{{ camError }}</p>

        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <form novalidate @submit.prevent="submitManual">
            <label class="label flex items-center gap-1.5" for="manual"><Keyboard class="size-4" />{{ t('scan.manual') }}</label>
            <div class="flex gap-2">
              <input id="manual" v-model="manual" class="input code uppercase" placeholder="LOT-001 / MP-2026-001" autocomplete="off" />
              <button class="btn btn-primary" type="submit">{{ t('scan.open') }}</button>
            </div>
            <p v-if="manualError" class="error-text" role="alert">{{ manualError }}</p>
          </form>
          <div>
            <label class="label flex items-center gap-1.5" for="upload"><ImageUp class="size-4" />{{ t('scan.upload') }}</label>
            <input id="upload" type="file" accept="image/*" class="input file:me-3 file:rounded-xs file:border-0 file:bg-canvas file:px-2 file:py-1 file:text-[13px]" @change="onUpload" />
            <p v-if="uploadError" class="error-text" role="alert">{{ uploadError }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="space-y-4">
      <div class="panel">
        <div class="panel-head"><h3 class="panel-title">{{ t('scan.simulate') }}</h3></div>
        <ul class="divide-y divide-line">
          <li v-for="id in SAMPLES" :key="id">
            <button class="flex w-full items-center gap-3 px-4 py-2.5 text-start hover:bg-canvas" @click="resolve(id)">
              <ScanLine class="size-4 text-ink-3" />
              <span class="code w-20 font-medium">{{ id }}</span>
              <span class="min-w-0 flex-1 truncate text-[13.5px]">{{ wh.product(wh.lot(id)?.productId)?.name }}</span>
              <StatusBadge v-if="wh.lot(id)" kind="qc" :value="wh.lot(id)!.qcStatus" />
            </button>
          </li>
        </ul>
      </div>
      <div class="panel flex items-center gap-4 p-4">
        <QrCode :value="lotUrl('LOT-001', wh.settings.qrBaseUrl)" :size="128" />
        <div class="text-[13.5px]">
          <div class="mb-1 flex items-center gap-1.5 font-medium"><Smartphone class="size-4 text-green" />{{ t('scan.phoneTitle') }}</div>
          <p class="text-ink-2">{{ t('scan.phoneText') }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
