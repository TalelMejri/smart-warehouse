<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Plus, Search, TriangleAlert } from 'lucide-vue-next'
import type { Category } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'
import { isOnHand } from '@/rules/stock'
import PageHeader from '@/components/ui/PageHeader.vue'
import UiModal from '@/components/ui/UiModal.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import ProductForm from '@/components/inventory/ProductForm.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()
const router = useRouter()
const q = ref('')
const cat = ref<Category | ''>('')
const showForm = ref(false)

const rows = computed(() =>
  wh.products
    .filter((p) => (!cat.value || p.category === cat.value) && (!q.value || `${p.id} ${p.name} ${p.supplier}`.toLowerCase().includes(q.value.toLowerCase())))
    .map((p) => {
      const lots = wh.lotsOfProduct(p.id).filter(isOnHand)
      const onHand = lots.reduce((s, l) => s + l.quantity, 0)
      const available = wh.available(p.id)
      return { p, lots: lots.length, onHand, available, low: p.minStock > 0 && available < p.minStock, pending: lots.filter((l) => l.qcStatus === 'PENDING_QC').length }
    }),
)
function created(id: string) {
  showForm.value = false
  router.push(`/products/${id}`)
}
</script>

<template>
  <PageHeader :title="t('products.title')" :subtitle="t('products.subtitle')">
    <button class="btn btn-primary" @click="showForm = true"><Plus class="size-4" /> {{ t('inventory.registerProduct') }}</button>
  </PageHeader>

  <div class="mb-3 flex flex-wrap gap-2">
    <div class="relative min-w-60 flex-1 sm:max-w-sm">
      <Search class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
      <input v-model="q" class="input ps-9" :placeholder="t('products.search')" :aria-label="t('products.search')" />
    </div>
    <select v-model="cat" class="input w-auto" :aria-label="t('field.category')">
      <option value="">{{ t('common.allCategories') }}</option>
      <option v-for="c in ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED']" :key="c" :value="c">{{ t(`category.${c}`) }}</option>
    </select>
  </div>

  <div class="panel overflow-x-auto">
    <table class="table min-w-[860px]">
      <thead>
        <tr>
          <th>{{ t('field.productId') }}</th>
          <th>{{ t('field.productName') }}</th>
          <th>{{ t('field.category') }}</th>
          <th>{{ t('field.supplier') }}</th>
          <th class="text-end">{{ t('field.lots') }}</th>
          <th class="text-end">{{ t('products.onHand') }}</th>
          <th class="text-end">{{ t('products.available') }}</th>
          <th class="text-end">{{ t('field.minStock') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.p.id" class="cursor-pointer" @click="router.push(`/products/${r.p.id}`)">
          <td><RouterLink :to="`/products/${r.p.id}`" class="code link" @click.stop>{{ r.p.id }}</RouterLink></td>
          <td class="font-medium">
            {{ r.p.name }}
            <span v-if="r.p.tag" class="chip ms-1 bg-info-50 text-info">{{ t('common.labRecord') }}</span>
          </td>
          <td class="text-ink-2">{{ t(`category.${r.p.category}`) }}</td>
          <td class="text-ink-2">{{ r.p.supplier === 'In-house production' ? t('common.inHouse') : r.p.supplier }}</td>
          <td class="num text-end">{{ r.lots }}<span v-if="r.pending" class="chip ms-1.5 border border-[#d9a250] text-[#7a4300] [background:var(--tape)]">{{ r.pending }} QC</span></td>
          <td class="num text-end">{{ f.qty(r.onHand, r.p) }}</td>
          <td class="num text-end" :class="r.low && 'font-semibold text-warn'">
            <TriangleAlert v-if="r.low" class="me-1 inline size-3.5" />{{ f.qty(r.available, r.p) }}
          </td>
          <td class="num text-end text-ink-3">{{ r.p.minStock ? f.num(r.p.minStock) : '—' }}</td>
        </tr>
      </tbody>
    </table>
    <EmptyState v-if="!rows.length" :title="t('common.noResults')" />
  </div>

  <UiModal :open="showForm" :title="t('inventory.registerProduct')" @close="showForm = false">
    <ProductForm @done="created" />
  </UiModal>
</template>
