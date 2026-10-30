<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Printer, Link2, Download } from 'lucide-vue-next'
import type { ZoneCode } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import { appBaseUrl, lotUrl, productUrl, qrDataUrl } from '@/services/qr'
import { ZONE_ORDER, zoneOfShelf } from '@/data/layout'
import PageHeader from '@/components/ui/PageHeader.vue'
import QrCode from '@/components/trace/QrCode.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const ops = useOps()
const f = useFormat()
const route = useRoute()

const kind = ref<'lot' | 'product'>(typeof route.query.product === 'string' ? 'product' : 'lot')
const zone = ref<ZoneCode | ''>('')
const only = ref<string>(typeof route.query.lot === 'string' ? route.query.lot : typeof route.query.product === 'string' ? route.query.product : '')
const baseUrl = ref(wh.settings.qrBaseUrl)

const lots = computed(() => wh.onHand.filter((l) => (!zone.value || zoneOfShelf(l.shelfId) === zone.value) && (!only.value || l.id === only.value || l.productId === only.value)))
const products = computed(() => wh.products.filter((p) => !only.value || p.id === only.value))
const count = computed(() => (kind.value === 'lot' ? lots.value.length : products.value.length))

function printLabels() {
  window.print()
}
function saveBase() {
  ops.report(wh.updateSettings({ qrBaseUrl: baseUrl.value.trim() }))
}
async function download(id: string, url: string) {
  const a = document.createElement('a')
  a.href = await qrDataUrl(url, 768)
  a.download = `QR-${id}.png`
  a.click()
}
</script>

<template>
  <div class="no-print">
    <PageHeader :title="t('labels.title')" :subtitle="t('labels.subtitle')">
      <button class="btn btn-primary" :disabled="!count" @click="printLabels"><Printer class="size-4" /> {{ t('labels.printN', { n: count }) }}</button>
    </PageHeader>

    <div class="panel mb-4 grid gap-3 p-4 md:grid-cols-[auto_auto_1fr]">
      <div>
        <label class="label" for="lb-kind">{{ t('labels.kind') }}</label>
        <select id="lb-kind" v-model="kind" class="input w-auto">
          <option value="lot">{{ t('labels.lotLabels') }}</option>
          <option value="product">{{ t('labels.productLabels') }}</option>
        </select>
      </div>
      <div v-if="kind === 'lot'">
        <label class="label" for="lb-zone">{{ t('field.zone') }}</label>
        <select id="lb-zone" v-model="zone" class="input w-auto">
          <option value="">{{ t('common.allZones') }}</option>
          <option v-for="z in ZONE_ORDER" :key="z" :value="z">{{ t(`zone.${z}`) }}</option>
        </select>
      </div>
      <div>
        <label class="label" for="lb-base"><Link2 class="me-1 inline size-3.5" />{{ t('labels.baseUrl') }}</label>
        <div class="flex gap-2">
          <input id="lb-base" v-model="baseUrl" class="input code" :placeholder="appBaseUrl()" />
          <button class="btn btn-secondary" @click="saveBase">{{ t('common.save') }}</button>
        </div>
        <p class="hint">{{ t('labels.baseUrlHint') }}</p>
      </div>
      <div v-if="only" class="flex items-center gap-2 text-[13px] md:col-span-3">
        {{ t('labels.filteredTo') }} <span class="code font-semibold">{{ only }}</span>
        <button class="link" @click="only = ''">{{ t('common.clear') }}</button>
      </div>
    </div>
  </div>

  <div class="labels grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-2 print:gap-2">
    <template v-if="kind === 'lot'">
      <article v-for="l in lots" :key="l.id" class="label-card flex gap-3 rounded-md border-2 border-ink bg-white p-3 break-inside-avoid">
        <QrCode :value="lotUrl(l.id, wh.settings.qrBaseUrl)" :size="112" />
        <div class="min-w-0 flex-1 text-[12px] leading-snug">
          <div class="code text-[17px] font-bold">{{ l.id }}</div>
          <div class="truncate text-[13px] font-semibold">{{ wh.product(l.productId)?.name }}</div>
          <div class="code text-ink-2">{{ l.productId }}</div>
          <dl class="mt-1 grid grid-cols-[auto_1fr] gap-x-2">
            <dt class="text-ink-3">{{ t('field.quantity') }}</dt><dd class="num font-medium">{{ f.qty(l.initialQuantity, wh.product(l.productId)) }}</dd>
            <dt class="text-ink-3">{{ t('field.received') }}</dt><dd class="code">{{ f.date(l.receivedAt) }}</dd>
            <dt class="text-ink-3">{{ t('field.expiry') }}</dt><dd class="code">{{ f.date(l.expiryDate) }}</dd>
            <dt class="text-ink-3">{{ t('field.location') }}</dt><dd class="code font-semibold">{{ wh.location(l) ?? '—' }}</dd>
          </dl>
          <p class="mt-1 text-[10.5px] text-ink-3">{{ t('labels.statusOnline') }}</p>
        </div>
        <button class="no-print self-start rounded-xs p-1 text-ink-3 hover:bg-canvas hover:text-ink" :title="t('labels.png')" :aria-label="t('labels.png')" @click="download(l.id, lotUrl(l.id, wh.settings.qrBaseUrl))"><Download class="size-4" /></button>
      </article>
    </template>
    <template v-else>
      <article v-for="p in products" :key="p.id" class="label-card flex gap-3 rounded-md border-2 border-ink bg-white p-3 break-inside-avoid">
        <QrCode :value="productUrl(p.id, wh.settings.qrBaseUrl)" :size="112" />
        <div class="min-w-0 flex-1 text-[12px]">
          <div class="code text-[16px] font-bold">{{ p.id }}</div>
          <div class="text-[13px] font-semibold">{{ p.name }}</div>
          <div class="text-ink-2">{{ t(`category.${p.category}`) }} — {{ t(`unit.${p.unit}`) }}</div>
        </div>
        <button class="no-print self-start rounded-xs p-1 text-ink-3 hover:bg-canvas hover:text-ink" :title="t('labels.png')" :aria-label="t('labels.png')" @click="download(p.id, productUrl(p.id, wh.settings.qrBaseUrl))"><Download class="size-4" /></button>
      </article>
    </template>
  </div>
</template>

<style scoped>
@media print {
  .labels { display: grid; }
  .label-card { page-break-inside: avoid; }
}
</style>
