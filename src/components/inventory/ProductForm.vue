<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Tag } from 'lucide-vue-next'
import type { Category, Unit } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'

const emit = defineEmits<{ done: [id: string] }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const ops = useOps()
const CATS: Category[] = ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED']
const UNITS: Unit[] = ['kg', 'pcs', 'L', 'roll']
const form = reactive({ name: '', category: 'RAW_MATERIAL' as Category, unit: 'kg' as Unit, supplier: '', minStock: 0, hasExpiry: true, shelfLifeDays: 180 })
const err = ref('')

function submit() {
  const r = wh.registerProduct(
    { name: form.name, category: form.category, unit: form.unit, supplier: form.supplier, minStock: Number(form.minStock), shelfLifeDays: form.hasExpiry ? Number(form.shelfLifeDays) : null },
    ui.operatorId,
  )
  ops.report(r)
  if (r.ok) {
    err.value = ''
    emit('done', r.data!.id)
    Object.assign(form, { name: '', supplier: '', minStock: 0 })
  } else err.value = ops.message(r)
}
</script>

<template>
  <form class="grid gap-3 sm:grid-cols-2" novalidate @submit.prevent="submit">
    <div class="sm:col-span-2">
      <label class="label" for="pf-name">{{ t('field.productName') }} *</label>
      <input id="pf-name" v-model="form.name" class="input" required minlength="3" :placeholder="t('inventory.productNamePh')" />
    </div>
    <div>
      <label class="label" for="pf-cat">{{ t('field.category') }}</label>
      <select id="pf-cat" v-model="form.category" class="input">
        <option v-for="c in CATS" :key="c" :value="c">{{ t(`category.${c}`) }}</option>
      </select>
    </div>
    <div>
      <label class="label" for="pf-unit">{{ t('field.unit') }}</label>
      <select id="pf-unit" v-model="form.unit" class="input">
        <option v-for="u in UNITS" :key="u" :value="u">{{ t(`unit.${u}`) }}</option>
      </select>
    </div>
    <div>
      <label class="label" for="pf-sup">{{ t('field.supplier') }} *</label>
      <input id="pf-sup" v-model="form.supplier" class="input" :placeholder="t('inventory.supplierPh')" />
    </div>
    <div>
      <label class="label" for="pf-min">{{ t('field.minStock') }}</label>
      <input id="pf-min" v-model.number="form.minStock" type="number" min="0" class="input num" />
      <p class="hint">{{ t('inventory.minStockHint') }}</p>
    </div>
    <div class="flex items-end gap-3 sm:col-span-2">
      <label class="flex items-center gap-2 pb-2 text-sm"><input v-model="form.hasExpiry" type="checkbox" class="size-4 accent-[#159568]" /> {{ t('inventory.hasExpiry') }}</label>
      <div v-if="form.hasExpiry" class="flex-1">
        <label class="label" for="pf-life">{{ t('field.shelfLife') }}</label>
        <input id="pf-life" v-model.number="form.shelfLifeDays" type="number" min="1" class="input num" />
      </div>
    </div>
    <p v-if="err" class="error-text sm:col-span-2">{{ err }}</p>
    <div class="flex items-center gap-3 sm:col-span-2">
      <button type="submit" class="btn btn-primary"><Tag class="size-4" /> {{ t('inventory.registerProduct') }}</button>
      <span class="text-[12.5px] text-ink-3">{{ t('inventory.idAuto') }}</span>
    </div>
  </form>
</template>
