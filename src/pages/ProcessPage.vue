<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { FileText, QrCode, ArrowDown, ArrowRight, Eye, ShieldAlert, ShieldCheck, Info, Database } from 'lucide-vue-next'
import type { AppLocale } from '@/i18n'
import { AS_IS, TO_BE, COMPARISON, type Stage } from '@/content/process'
import { useDemoStore } from '@/stores/demo'
import PageHeader from '@/components/ui/PageHeader.vue'
import UiModal from '@/components/ui/UiModal.vue'

const { t, locale } = useI18n()
const demo = useDemoStore()
const L = computed(() => locale.value as AppLocale)
const open = ref<{ side: 'asis' | 'tobe'; stage: Stage; index: number } | null>(null)

function show(side: 'asis' | 'tobe', stage: Stage, index: number) {
  open.value = { side, stage, index }
  demo.signal('stageOpened')
}
const paperCount = AS_IS.filter((s) => s.artifact && ['entrySlip', 'transferSlip', 'pickingList', 'exitSlip'].includes(s.artifact)).length
const detail = computed(() => (open.value ? open.value.stage.text[L.value] : null))
</script>

<template>
  <PageHeader :title="t('process.title')" :subtitle="t('process.subtitle')" />

  <div class="mb-4 flex items-start gap-2 rounded-md border border-line bg-white px-3 py-2.5 text-[13px] text-ink-2">
    <Info class="mt-0.5 size-4 shrink-0 text-info" />
    <span>{{ t('process.note') }}</span>
  </div>

  <!-- column headers -->
  <div class="sticky top-14 z-10 -mx-1 mb-2 grid grid-cols-[1fr_28px_1fr] gap-2 bg-canvas/95 px-1 py-2 backdrop-blur">
    <div class="rounded-sm bg-ink-2 px-3 py-2 text-white">
      <div class="text-[15px] font-semibold">{{ t('process.asis') }}</div>
      <div class="text-[12px] text-white/75">{{ t('process.asisSub', { n: paperCount }) }}</div>
    </div>
    <div />
    <div class="rounded-sm bg-forest px-3 py-2 text-white">
      <div class="text-[15px] font-semibold">{{ t('process.tobe') }}</div>
      <div class="text-[12px] text-white/75">{{ t('process.tobeSub') }}</div>
    </div>
  </div>

  <ol class="space-y-0">
    <li v-for="(a, i) in AS_IS" :key="a.id">
      <div class="grid grid-cols-[1fr_28px_1fr] items-stretch gap-2">
        <button class="panel group flex items-start gap-3 p-3 text-start hover:border-ink-3" @click="show('asis', a, i)">
          <span class="code flex size-7 shrink-0 items-center justify-center rounded-full bg-canvas text-[12px] font-semibold text-ink-2">{{ i + 1 }}</span>
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold">
              {{ a.text[L].title }}
              <span v-if="a.observed" class="chip bg-warn-50 text-warn"><Eye class="size-3" />{{ t('process.reported') }}</span>
            </span>
            <span class="mt-0.5 line-clamp-2 block text-[12.5px] text-ink-2">{{ a.text[L].what }}</span>
          </span>
          <ShieldAlert class="size-4 shrink-0 text-warn opacity-70 group-hover:opacity-100" />
        </button>
        <div class="flex items-center justify-center text-ink-3"><ArrowRight class="size-4 rtl:rotate-180" /></div>
        <button class="panel group flex items-start gap-3 border-green/40 p-3 text-start hover:border-forest" @click="show('tobe', TO_BE[i], i)">
          <span class="code flex size-7 shrink-0 items-center justify-center rounded-full bg-forest text-[12px] font-semibold text-white">{{ i + 1 }}</span>
          <span class="min-w-0 flex-1">
            <span class="block text-[14px] font-semibold">{{ TO_BE[i].text[L].title }}</span>
            <span class="mt-0.5 line-clamp-2 block text-[12.5px] text-ink-2">{{ TO_BE[i].text[L].what }}</span>
          </span>
          <ShieldCheck class="size-4 shrink-0 text-green opacity-70 group-hover:opacity-100" />
        </button>
      </div>
      <!-- information flow between stages -->
      <div v-if="i < AS_IS.length - 1" class="grid grid-cols-[1fr_28px_1fr] gap-2 py-1">
        <div class="flex items-center gap-2 ps-6 text-[12px] text-ink-3">
          <ArrowDown class="size-3.5" />
          <span v-if="a.artifact" class="chip border border-dashed border-ink-3/50 bg-white text-ink-2"><FileText class="size-3" />{{ t(`process.doc.${a.artifact}`) }}</span>
        </div>
        <div />
        <div class="flex items-center gap-2 ps-6 text-[12px] text-ink-3">
          <ArrowDown class="size-3.5 text-green" />
          <span class="chip bg-green-50 text-green-700"><component :is="TO_BE[i].artifact === 'QR' ? QrCode : Database" class="size-3" />{{ t(`process.rec.${TO_BE[i].artifact}`) }}</span>
        </div>
      </div>
    </li>
  </ol>

  <section class="panel mt-6 overflow-x-auto">
    <div class="panel-head"><h3 class="panel-title">{{ t('process.compareTitle') }}</h3></div>
    <table class="table min-w-[680px]">
      <thead><tr><th class="w-44">{{ t('process.dimension') }}</th><th>{{ t('process.asis') }}</th><th>{{ t('process.tobe') }}</th></tr></thead>
      <tbody>
        <tr v-for="c in COMPARISON" :key="c.id">
          <td class="font-medium">{{ c.text[L][0] }}</td>
          <td class="text-ink-2">{{ c.text[L][1] }}</td>
          <td class="text-forest">{{ c.text[L][2] }}</td>
        </tr>
      </tbody>
    </table>
  </section>

  <UiModal :open="!!open" :title="open && detail ? `${open.side === 'asis' ? t('process.asis') : t('process.tobe')} ${open.index + 1} — ${detail.title}` : ''" @close="open = null">
    <dl v-if="open && detail" class="space-y-3 text-[14px]">
      <div><dt class="text-[12.5px] font-medium text-ink-3">{{ t('process.f.what') }}</dt><dd>{{ detail.what }}</dd></div>
      <div><dt class="text-[12.5px] font-medium text-ink-3">{{ t('process.f.info') }}</dt><dd>{{ detail.info }}</dd></div>
      <div><dt class="text-[12.5px] font-medium text-ink-3">{{ t('process.f.role') }}</dt><dd>{{ detail.role }}</dd></div>
      <div class="rounded-sm p-3" :class="open.side === 'asis' ? 'bg-warn-50' : 'bg-green-50'">
        <dt class="text-[12.5px] font-medium" :class="open.side === 'asis' ? 'text-warn' : 'text-green-700'">{{ open.side === 'asis' ? t('process.f.risk') : t('process.f.control') }}</dt>
        <dd>{{ detail.risk }}</dd>
      </div>
      <div><dt class="text-[12.5px] font-medium text-ink-3">{{ open.side === 'asis' ? t('process.f.opportunity') : t('process.f.digital') }}</dt><dd>{{ detail.digital }}</dd></div>
      <div v-if="open.side === 'asis'" class="border-t border-line pt-3">
        <button class="btn btn-secondary btn-sm" @click="show('tobe', TO_BE[open.index], open.index)">{{ t('process.seeTobe') }} <ArrowRight class="size-3.5 rtl:rotate-180" /></button>
      </div>
      <div v-else class="border-t border-line pt-3">
        <button class="btn btn-secondary btn-sm" @click="show('asis', AS_IS[open.index], open.index)"><ArrowRight class="size-3.5 rotate-180 rtl:rotate-0" /> {{ t('process.seeAsis') }}</button>
      </div>
    </dl>
  </UiModal>
</template>
