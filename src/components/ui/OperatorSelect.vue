<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { OPERATORS } from '@/data/layout'
import type { Role } from '@/models/types'

const props = defineProps<{ id: string; label?: string; roles?: Role[] }>()
const model = defineModel<string>({ required: true })
const { t } = useI18n()
const options = computed(() => OPERATORS.filter((o) => o.role !== 'SYSTEM' && (!props.roles || props.roles.includes(o.role))))
</script>

<template>
  <div>
    <label class="label" :for="id">{{ label ?? t('common.operator') }}</label>
    <select :id="id" v-model="model" class="input">
      <option v-for="o in options" :key="o.id" :value="o.id">{{ o.id }} ({{ t(`role.${o.role}`) }})</option>
    </select>
  </div>
</template>
