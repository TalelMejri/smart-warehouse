<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Boxes, PackagePlus, Tag, ArrowRightLeft, ClipboardList, Truck, Hash, History } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import PageHeader from '@/components/ui/PageHeader.vue'
import UiTabs from '@/components/ui/UiTabs.vue'
import StockTable from '@/components/inventory/StockTable.vue'
import ReceiveForm from '@/components/inventory/ReceiveForm.vue'
import ProductForm from '@/components/inventory/ProductForm.vue'
import TransferForm from '@/components/inventory/TransferForm.vue'
import PickForm from '@/components/inventory/PickForm.vue'
import ExitForm from '@/components/inventory/ExitForm.vue'
import CountForm from '@/components/inventory/CountForm.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const wh = useWarehouseStore()
const TABS = ['stock', 'receive', 'register', 'transfer', 'pick', 'exit', 'count'] as const
const tab = ref<string>(TABS.includes(route.query.tab as never) ? String(route.query.tab) : 'stock')
watch(tab, (v) => router.replace({ query: { ...route.query, tab: v } }))
watch(() => route.query.tab, (v) => typeof v === 'string' && TABS.includes(v as never) && (tab.value = v))
const q = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : undefined)

const tabs = computed(() => [
  { id: 'stock', label: t('inventory.tab.stock'), icon: Boxes, count: wh.onHand.length },
  { id: 'receive', label: t('inventory.tab.receive'), icon: PackagePlus },
  { id: 'register', label: t('inventory.tab.register'), icon: Tag },
  { id: 'transfer', label: t('inventory.tab.transfer'), icon: ArrowRightLeft },
  { id: 'pick', label: t('inventory.tab.pick'), icon: ClipboardList },
  { id: 'exit', label: t('inventory.tab.exit'), icon: Truck },
  { id: 'count', label: t('inventory.tab.count'), icon: Hash },
])
</script>

<template>
  <PageHeader :title="t('inventory.title')" :subtitle="t('inventory.subtitle')">
    <RouterLink to="/audit" class="btn btn-secondary"><History class="size-4" /> {{ t('inventory.history') }}</RouterLink>
  </PageHeader>
  <UiTabs v-model="tab" :tabs="tabs" />
  <StockTable v-if="tab === 'stock'" />
  <ReceiveForm v-else-if="tab === 'receive'" :product-id="q('product')" />
  <div v-else-if="tab === 'register'" class="panel max-w-2xl p-4">
    <p class="mb-3 text-[13.5px] text-ink-2">{{ t('inventory.registerIntro') }}</p>
    <ProductForm @done="(id) => router.push(`/products/${id}`)" />
  </div>
  <TransferForm v-else-if="tab === 'transfer'" :lot-id="q('lot')" />
  <PickForm v-else-if="tab === 'pick'" :product-id="q('product')" />
  <ExitForm v-else-if="tab === 'exit'" :lot-id="q('lot')" :product-id="q('product')" />
  <CountForm v-else-if="tab === 'count'" :lot-id="q('lot')" />
</template>
