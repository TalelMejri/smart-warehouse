<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRightLeft, Map as MapIcon } from 'lucide-vue-next'
import type { ZoneCode } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'
import { SHELVES, ZONE_ORDER } from '@/data/layout'
import { isOnHand, placementIssues } from '@/rules/stock'
import LotSelect from './LotSelect.vue'

const props = defineProps<{ lotId?: string }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const ops = useOps()
const form = reactive({ lotId: props.lotId ?? '', zone: '' as ZoneCode | '', target: '', reason: '' })
const err = ref('')
const lot = computed(() => wh.lot(form.lotId))

const zoneOptions = computed(() =>
  ZONE_ORDER.map((z) => {
    const free = targetsIn(z)
    return { z, free: free.length }
  }),
)
function targetsIn(z: ZoneCode) {
  const l = lot.value
  if (!l) return []
  const out: string[] = []
  for (const sh of SHELVES.filter((s) => s.zone === z))
    for (let p = 1; p <= sh.positions; p++) if (!placementIssues(l, wh.product(l.productId), sh.id, p, wh.lots, wh.today).length) out.push(`${sh.id}#${p}`)
  return out
}
const targets = computed(() => (form.zone ? targetsIn(form.zone) : []))
watch(() => form.lotId, () => ((form.zone = ''), (form.target = '')))
watch(() => form.zone, () => (form.target = targets.value[0] ?? ''))

function submit() {
  err.value = ''
  if (!form.lotId || !form.target) return (err.value = t('transfer.selectTarget'))
  const [shelf, pos] = form.target.split('#')
  const r = ops.report(wh.moveLot(form.lotId, shelf, Number(pos), ui.operatorId, form.reason))
  if (r.ok) Object.assign(form, { zone: '', target: '', reason: '' })
  else err.value = ops.message(r)
}
</script>

<template>
  <form class="panel grid max-w-3xl gap-3 p-4 sm:grid-cols-2" novalidate @submit.prevent="submit">
    <p class="text-[13.5px] text-ink-2 sm:col-span-2">{{ t('transfer.intro') }}</p>
    <LotSelect id="tr-lot" v-model="form.lotId" class="sm:col-span-2" :filter="isOnHand" />
    <div v-if="lot" class="text-[13px] sm:col-span-2">{{ t('transfer.current') }}: <span class="code font-semibold">{{ wh.location(lot) ?? t('common.noLocation') }}</span></div>
    <div>
      <label class="label" for="tr-zone">{{ t('transfer.targetZone') }}</label>
      <select id="tr-zone" v-model="form.zone" class="input" :disabled="!lot">
        <option value="">{{ t('transfer.selectZone') }}</option>
        <option v-for="o in zoneOptions" :key="o.z" :value="o.z" :disabled="!o.free">{{ t(`zone.${o.z}`) }} — {{ o.free ? t('transfer.freeN', { n: o.free }) : t('transfer.notAllowed') }}</option>
      </select>
    </div>
    <div>
      <label class="label" for="tr-pos">{{ t('transfer.targetPosition') }}</label>
      <select id="tr-pos" v-model="form.target" class="input code" :disabled="!targets.length">
        <option v-for="tg in targets" :key="tg" :value="tg">{{ tg.replace('#', '-P') }}</option>
      </select>
    </div>
    <div class="sm:col-span-2">
      <label class="label" for="tr-reason">{{ t('field.reasonOptional') }}</label>
      <input id="tr-reason" v-model="form.reason" class="input" :placeholder="t('map.reasonPlaceholder')" />
    </div>
    <p class="text-[12.5px] text-ink-3 sm:col-span-2">{{ t('transfer.rules') }}</p>
    <p v-if="err" class="error-text sm:col-span-2" role="alert">{{ err }}</p>
    <div class="flex flex-wrap gap-2 sm:col-span-2">
      <button class="btn btn-primary" type="submit"><ArrowRightLeft class="size-4" /> {{ t('transfer.submit') }}</button>
      <RouterLink v-if="lot" :to="`/map?focus=${lot.id}`" class="btn btn-secondary"><MapIcon class="size-4" /> {{ t('transfer.onMap') }}</RouterLink>
    </div>
  </form>
</template>
