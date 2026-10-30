<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PackagePlus } from 'lucide-vue-next'
import type { Lot } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'
import { addDays } from '@/utils/date'
import { lotUrl } from '@/services/qr'
import QrCode from '@/components/trace/QrCode.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

const props = defineProps<{ productId?: string }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const ops = useOps()

const form = reactive({ productId: props.productId ?? '', quantity: null as number | null, supplier: '', manufacturedAt: '', expiryDate: '', reference: '', zone: 'REC' as 'REC' | 'QCQ' })
const err = ref('')
const created = ref<Lot | null>(null)
const product = computed(() => wh.product(form.productId))

watch(
  () => form.productId,
  () => {
    const p = product.value
    form.supplier = p?.supplier ?? ''
    form.expiryDate = p?.shelfLifeDays ? addDays(wh.today, p.shelfLifeDays) : ''
    form.zone = p?.supplier === 'In-house production' ? 'QCQ' : 'REC'
  },
  { immediate: true },
)

function submit() {
  err.value = ''
  if (!form.productId) return (err.value = t('ops.unknownProduct'))
  const r = wh.receiveLot(
    { productId: form.productId, quantity: Number(form.quantity), supplier: form.supplier, manufacturedAt: form.manufacturedAt || null, expiryDate: form.expiryDate || null, reference: form.reference, zone: form.zone },
    ui.operatorId,
  )
  ops.report(r)
  if (r.ok) {
    created.value = r.data!
    form.quantity = null
    form.reference = ''
  } else err.value = ops.message(r)
}
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-[1fr_320px]">
    <form class="panel grid gap-3 p-4 sm:grid-cols-2" novalidate @submit.prevent="submit">
      <p class="text-[13.5px] text-ink-2 sm:col-span-2">{{ t('inventory.receiveIntro') }}</p>
      <div class="sm:col-span-2">
        <label class="label" for="rc-p">{{ t('field.product') }} *</label>
        <select id="rc-p" v-model="form.productId" class="input">
          <option value="">{{ t('common.selectProduct') }}</option>
          <option v-for="p in wh.products" :key="p.id" :value="p.id">{{ p.id }} — {{ p.name }}</option>
        </select>
      </div>
      <div>
        <label class="label" for="rc-q">{{ t('field.quantity') }} * <span v-if="product" class="text-ink-3">({{ t(`unit.${product.unit}`) }})</span></label>
        <input id="rc-q" v-model.number="form.quantity" type="number" min="0" step="any" class="input num" :class="err && !(Number(form.quantity) > 0) && 'input-error'" />
      </div>
      <div>
        <label class="label" for="rc-ref">{{ t('field.deliveryNote') }}</label>
        <input id="rc-ref" v-model="form.reference" class="input code" placeholder="BL-26-1040" />
      </div>
      <div class="sm:col-span-2">
        <label class="label" for="rc-sup">{{ t('field.supplier') }}</label>
        <input id="rc-sup" v-model="form.supplier" class="input" />
      </div>
      <div>
        <label class="label" for="rc-mfg">{{ t('field.manufactured') }}</label>
        <input id="rc-mfg" v-model="form.manufacturedAt" type="date" class="input code" :max="wh.today" />
      </div>
      <div>
        <label class="label" for="rc-exp">{{ t('field.expiry') }}</label>
        <input id="rc-exp" v-model="form.expiryDate" type="date" class="input code" />
        <p class="hint">{{ product?.shelfLifeDays ? t('inventory.expiryAuto', { n: product.shelfLifeDays }) : t('inventory.expiryNone') }}</p>
      </div>
      <div class="sm:col-span-2">
        <span class="label">{{ t('inventory.destination') }}</span>
        <div class="flex flex-wrap gap-2">
          <label v-for="z in (['REC', 'QCQ'] as const)" :key="z" class="flex cursor-pointer items-center gap-2 rounded-sm border px-3 py-2 text-sm" :class="form.zone === z ? 'border-forest bg-green-50' : 'border-line-strong'">
            <input v-model="form.zone" type="radio" :value="z" class="accent-[#0C513B]" /> {{ t(`zone.${z}`) }}
          </label>
        </div>
      </div>
      <p v-if="err" class="error-text sm:col-span-2" role="alert">{{ err }}</p>
      <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button class="btn btn-primary" type="submit"><PackagePlus class="size-4" /> {{ t('inventory.receiveSubmit') }}</button>
        <span class="text-[12.5px] text-ink-3">{{ t('inventory.receiveNote', { op: ui.operatorId }) }}</span>
      </div>
    </form>

    <aside class="panel self-start p-4">
      <template v-if="created">
        <div class="mb-2 text-[13px] font-medium text-green-700">{{ t('inventory.lastReceived') }}</div>
        <div class="flex items-start gap-3">
          <QrCode :value="lotUrl(created.id, wh.settings.qrBaseUrl)" :size="104" />
          <div class="min-w-0 text-[13px]">
            <RouterLink :to="`/lots/${created.id}`" class="code link text-[16px]">{{ created.id }}</RouterLink>
            <div class="font-medium">{{ wh.product(created.productId)?.name }}</div>
            <div class="code text-ink-2">{{ wh.location(created) }}</div>
            <StatusBadge kind="qc" :value="wh.lot(created.id)?.qcStatus ?? created.qcStatus" class="mt-1" />
          </div>
        </div>
        <p class="mt-3 text-[12.5px] text-ink-2">{{ t('inventory.nextQc') }}</p>
        <RouterLink :to="{ path: '/quality', query: { lot: created.id } }" class="btn btn-secondary btn-sm mt-2">{{ t('quality.decide') }}</RouterLink>
      </template>
      <p v-else class="text-[13px] text-ink-3">{{ t('inventory.receiveAside') }}</p>
    </aside>
  </div>
</template>
