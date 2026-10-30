<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { PackagePlus, ClipboardList, Printer, Map as MapIcon, ListOrdered } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'
import { productUrl } from '@/services/qr'
import { isOnHand } from '@/rules/stock'
import PageHeader from '@/components/ui/PageHeader.vue'
import QrCode from '@/components/trace/QrCode.vue'
import FifoTable from '@/components/inventory/FifoTable.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()
const route = useRoute()
const id = computed(() => String(route.params.id).toUpperCase())
const p = computed(() => wh.product(id.value))
const showHistory = ref(false)
const lots = computed(() => wh.lotsOfProduct(id.value).filter((l) => showHistory.value || isOnHand(l)).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)))
const mode = computed(() => (p.value?.category === 'FINISHED' ? 'DISPATCH' : 'PICK'))
const plan = computed(() => wh.plan(id.value, 0, mode.value))
const onHand = computed(() => wh.lotsOfProduct(id.value).filter(isOnHand).reduce((s, l) => s + l.quantity, 0))
</script>

<template>
  <template v-if="p">
    <PageHeader :title="p.name" :subtitle="`${t(`category.${p.category}`)} — ${p.supplier === 'In-house production' ? t('common.inHouse') : p.supplier}`">
      <RouterLink :to="`/map?focus=${p.id}`" class="btn btn-secondary"><MapIcon class="size-4" /> {{ t('product.showOnMap') }}</RouterLink>
      <RouterLink :to="{ path: '/inventory', query: { tab: 'receive', product: p.id } }" class="btn btn-secondary"><PackagePlus class="size-4" /> {{ t('inventory.tab.receive') }}</RouterLink>
      <RouterLink :to="{ path: '/inventory', query: { tab: mode === 'PICK' ? 'pick' : 'exit', product: p.id } }" class="btn btn-primary"><ClipboardList class="size-4" /> {{ mode === 'PICK' ? t('inventory.tab.pick') : t('inventory.tab.exit') }}</RouterLink>
    </PageHeader>

    <div class="grid gap-4 lg:grid-cols-[1fr_280px]">
      <div class="panel">
        <dl class="grid grid-cols-2 gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-4">
          <div><dt class="text-[12px] text-ink-3">{{ t('field.productId') }}</dt><dd class="code font-semibold">{{ p.id }}</dd></div>
          <div><dt class="text-[12px] text-ink-3">{{ t('field.unit') }}</dt><dd>{{ t(`unit.${p.unit}`) }}</dd></div>
          <div><dt class="text-[12px] text-ink-3">{{ t('products.onHand') }}</dt><dd class="num font-semibold">{{ f.qty(onHand, p) }}</dd></div>
          <div><dt class="text-[12px] text-ink-3">{{ t('products.available') }}</dt><dd class="num font-semibold" :class="p.minStock && wh.available(p.id) < p.minStock ? 'text-warn' : 'text-green-700'">{{ f.qty(wh.available(p.id), p) }}</dd></div>
          <div><dt class="text-[12px] text-ink-3">{{ t('field.minStock') }}</dt><dd class="num">{{ p.minStock ? f.qty(p.minStock, p) : '—' }}</dd></div>
          <div><dt class="text-[12px] text-ink-3">{{ t('field.shelfLife') }}</dt><dd class="num">{{ p.shelfLifeDays ? t('common.days', { n: p.shelfLifeDays }) : t('expiry.NONE') }}</dd></div>
          <div><dt class="text-[12px] text-ink-3">{{ t('field.category') }}</dt><dd>{{ t(`category.${p.category}`) }}</dd></div>
          <div><dt class="text-[12px] text-ink-3">{{ t('product.flow') }}</dt><dd>{{ mode === 'PICK' ? t('product.flowPick') : t('product.flowDispatch') }}</dd></div>
        </dl>
      </div>
      <div class="panel flex flex-col items-center justify-center gap-2 p-4">
        <QrCode :value="productUrl(p.id, wh.settings.qrBaseUrl)" :size="132" :label="p.id" />
        <RouterLink :to="{ path: '/labels', query: { product: p.id } }" class="btn btn-secondary btn-sm"><Printer class="size-3.5" /> {{ t('labels.print') }}</RouterLink>
      </div>
    </div>

    <section class="panel mt-4">
      <div class="panel-head">
        <h3 class="panel-title flex items-center gap-2"><ListOrdered class="size-4 text-green" /> {{ t('product.fifoTitle') }}</h3>
        <span class="text-[12.5px] text-ink-3">{{ t('product.fifoNote') }}</span>
      </div>
      <FifoTable :plan="plan" />
    </section>

    <section class="panel mt-4">
      <div class="panel-head">
        <h3 class="panel-title">{{ t('product.lotsTitle') }}</h3>
        <label class="flex items-center gap-2 text-[13px] text-ink-2"><input v-model="showHistory" type="checkbox" class="size-4 accent-[#159568]" /> {{ t('product.includeHistory') }}</label>
      </div>
      <div class="overflow-x-auto">
        <table class="table min-w-[760px]">
          <thead>
            <tr>
              <th>{{ t('field.lot') }}</th><th>{{ t('field.location') }}</th><th class="text-end">{{ t('field.quantity') }}</th>
              <th>{{ t('field.received') }}</th><th>{{ t('field.expiry') }}</th><th>{{ t('field.qcStatus') }}</th><th>{{ t('field.stockStatus') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in lots" :key="l.id">
              <td><RouterLink :to="`/lots/${l.id}`" class="code link">{{ l.id }}</RouterLink></td>
              <td class="code text-[13px]">{{ wh.location(l) ?? '—' }}</td>
              <td class="num text-end">{{ f.qty(l.quantity, p) }}</td>
              <td class="code text-[13px]">{{ f.date(l.receivedAt) }}</td>
              <td class="code text-[13px]">{{ f.date(l.expiryDate) }}</td>
              <td><StatusBadge kind="qc" :value="l.qcStatus" /></td>
              <td><StatusBadge kind="stock" :value="l.stockStatus" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>
  <EmptyState v-else :title="t('product.notFound', { id })">
    <RouterLink to="/products" class="btn btn-secondary">{{ t('nav.products') }}</RouterLink>
  </EmptyState>
</template>
