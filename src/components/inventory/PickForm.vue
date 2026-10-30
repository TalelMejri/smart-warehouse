<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ClipboardList, Factory, ListOrdered } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import FifoTable from './FifoTable.vue'
import GateResult from './GateResult.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** Production picking with FIFO recommendation, manual lot choice, FIFO warning and staging → supply. */
const props = defineProps<{ productId?: string }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const ops = useOps()
const f = useFormat()

const productId = ref(props.productId && wh.product(props.productId)?.category !== 'FINISHED' ? props.productId : '')
const qty = ref<number | null>(null)
const reference = ref('MO-2026-0420')
const chosenLot = ref<string | null>(null)
const fifoWarn = ref<{ lot: string; recommended: string; older: string[] } | null>(null)
const override = ref('')
const blocked = ref<{ lot: string; reasons: string[] } | null>(null)
const err = ref('')

const pickable = computed(() => wh.products.filter((p) => p.category !== 'FINISHED'))
const product = computed(() => wh.product(productId.value))
const plan = computed(() => wh.plan(productId.value, Number(qty.value) || 0, 'PICK'))
const staged = computed(() => wh.lots.filter((l) => l.stockStatus === 'STAGED'))

watch([productId, qty], () => {
  chosenLot.value = null
  fifoWarn.value = null
  blocked.value = null
  err.value = ''
})

function run(lotId?: string, overrideReason?: string) {
  err.value = ''
  blocked.value = null
  const r = wh.productionPick({ productId: productId.value, quantity: Number(qty.value), lotId, reference: reference.value, overrideReason }, ui.operatorId)
  if (r.code === 'fifoWarning') {
    fifoWarn.value = { lot: lotId!, recommended: r.data?.recommended ?? '', older: r.data?.olderLots ?? [] }
    ops.report(r)
    return
  }
  if (r.code === 'pickBlocked') blocked.value = { lot: lotId!, reasons: r.reasons ?? [] }
  ops.report(r)
  if (r.ok) {
    fifoWarn.value = null
    override.value = ''
    chosenLot.value = null
  } else if (r.code !== 'pickBlocked') err.value = ops.message(r)
}
function chooseLot(id: string) {
  chosenLot.value = id
  run(id)
}
function followFifo() {
  fifoWarn.value = null
  run(undefined)
}
function supply(id: string) {
  ops.report(wh.supplyProduction(id, ui.operatorId))
}
</script>

<template>
  <div class="space-y-4">
    <div class="panel grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
      <div>
        <label class="label" for="pk-p">{{ t('field.product') }}</label>
        <select id="pk-p" v-model="productId" class="input">
          <option value="">{{ t('common.selectProduct') }}</option>
          <option v-for="p in pickable" :key="p.id" :value="p.id">{{ p.id }} — {{ p.name }}</option>
        </select>
      </div>
      <div>
        <label class="label" for="pk-q">{{ t('field.quantity') }} <span v-if="product" class="text-ink-3">({{ t(`unit.${product.unit}`) }})</span></label>
        <input id="pk-q" v-model.number="qty" type="number" min="0" step="any" class="input num" />
      </div>
      <div>
        <label class="label" for="pk-ref">{{ t('field.moReference') }}</label>
        <input id="pk-ref" v-model="reference" class="input code" />
      </div>
      <button class="btn btn-primary" :disabled="!productId" @click="run()"><ListOrdered class="size-4" /> {{ t('pick.pickFifo') }}</button>
      <p class="text-[12.5px] text-ink-3 md:col-span-4">{{ t('pick.intro') }}</p>
      <p v-if="err" class="error-text md:col-span-4" role="alert">{{ err }}</p>
    </div>

    <GateResult
      v-if="fifoWarn"
      tone="warning"
      :title="t('fifo.warningTitle')"
      :text="t('fifo.warningText', { lot: fifoWarn.lot, recommended: fifoWarn.recommended })"
      :rows="[
        { label: t('fifo.selected'), value: fifoWarn.lot, code: true },
        { label: t('fifo.recommended'), value: fifoWarn.recommended, code: true },
        { label: t('fifo.olderAvailable'), value: fifoWarn.older.join(', '), code: true },
      ]"
    >
      <div class="flex flex-wrap items-end gap-2 pt-1">
        <button class="btn btn-green" @click="followFifo"><ListOrdered class="size-4" /> {{ t('fifo.follow') }}</button>
        <div class="min-w-60 flex-1">
          <label class="label" for="pk-ovr">{{ t('fifo.overrideReason') }}</label>
          <input id="pk-ovr" v-model="override" class="input" :placeholder="t('fifo.overridePh')" />
        </div>
        <button class="btn btn-warn" :disabled="!override.trim()" @click="run(fifoWarn.lot, override)">{{ t('fifo.override') }}</button>
      </div>
    </GateResult>

    <GateResult
      v-if="blocked"
      tone="blocked"
      :title="t('gate.pickBlocked')"
      :text="t('gate.pickBlockedText')"
      :rows="[
        { label: t('field.lot'), value: blocked.lot, code: true },
        { label: t('field.qcStatus'), value: t(`qc.${wh.lot(blocked.lot)?.qcStatus}`) },
        { label: t('gate.reasons'), value: blocked.reasons.map((r) => t(`block.${r}`)).join(' · ') },
        { label: t('gate.recommended'), value: plan.oldestLotId ? t('gate.useLot', { id: plan.oldestLotId }) : t('gate.noEligible') },
      ]"
    />

    <section v-if="productId" class="panel">
      <div class="panel-head">
        <h3 class="panel-title">{{ t('pick.sequence') }}</h3>
        <span class="text-[12.5px] text-ink-3">{{ t('pick.chooseHint') }}</span>
      </div>
      <FifoTable :plan="plan" show-allocation selectable :selected="chosenLot" @select="chooseLot" />
    </section>

    <section class="panel">
      <div class="panel-head">
        <h3 class="panel-title flex items-center gap-2"><ClipboardList class="size-4 text-[#73559e]" /> {{ t('pick.staged') }}</h3>
        <span class="num text-[12.5px] text-ink-3">{{ staged.length }}</span>
      </div>
      <ul class="divide-y divide-line">
        <li v-for="s in staged" :key="s.id" class="flex flex-wrap items-center gap-3 px-4 py-2.5">
          <RouterLink :to="`/lots/${s.id}`" class="code link">{{ s.id }}</RouterLink>
          <span class="min-w-0 flex-1 truncate text-[13.5px]">{{ wh.product(s.productId)?.name }}</span>
          <span class="num text-[13px]">{{ f.qty(s.quantity, wh.product(s.productId)) }}</span>
          <span class="code text-[12.5px] text-ink-3">{{ wh.location(s) }} · {{ s.reference ?? '—' }}</span>
          <StatusBadge kind="stock" :value="s.stockStatus" />
          <button class="btn btn-secondary btn-sm" @click="supply(s.id)"><Factory class="size-3.5" /> {{ t('pick.confirmSupply') }}</button>
        </li>
        <li v-if="!staged.length" class="px-4 py-5 text-center text-[13px] text-ink-3">{{ t('pick.noStaged') }}</li>
      </ul>
    </section>
  </div>
</template>
