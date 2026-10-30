<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ArrowRight, Database, WifiOff } from 'lucide-vue-next'
import type { AppLocale } from '@/i18n'
import { ERP_LOCATIONS, INTRO_PHOTOS, INTRO_UI, erpLocationFor } from '@/content/intro'
import { useWarehouseStore } from '@/stores/warehouse'
import { VISIT_LOGO } from '@/content/visit'

const { locale } = useI18n()
const router = useRouter()
const L = computed(() => locale.value as AppLocale)
const ui = (k: string) => INTRO_UI[k][L.value]
const base = import.meta.env.BASE_URL
const wh = useWarehouseStore()

/** Product names per ERP location, from the demo stock (simulated mapping, zone level only). */
const productsAt = computed(() => {
  const out: Record<string, string[]> = {}
  for (const l of wh.onHand) {
    if (!l.shelfId) continue
    const name = wh.productMap[l.productId]?.name
    if (!name) continue
    const code = erpLocationFor(l.shelfId.split('-')[0], l.qcStatus)
    const list = (out[code] ??= [])
    if (!list.includes(name)) list.push(name)
  }
  return out
})

const BOOT = 1600
const PHOTO = 2600
const ERP = 7000
const LAUNCH = 1800
const T_PHOTOS = BOOT
const T_ERP = T_PHOTOS + PHOTO * INTRO_PHOTOS.length
const T_LAUNCH = T_ERP + ERP
const TOTAL = T_LAUNCH + LAUNCH

const elapsed = ref(0)
let timer: number | undefined
let t0 = 0

const stage = computed(() => (elapsed.value < T_PHOTOS ? 'boot' : elapsed.value < T_ERP ? 'photos' : elapsed.value < T_LAUNCH ? 'erp' : 'launch'))
const photoIndex = computed(() => Math.min(INTRO_PHOTOS.length - 1, Math.floor((elapsed.value - T_PHOTOS) / PHOTO)))
const pct = computed(() => Math.min(100, (elapsed.value / TOTAL) * 100))

function enter() {
  clearInterval(timer)
  router.replace('/overview')
}

onMounted(() => {
  t0 = performance.now()
  timer = window.setInterval(() => {
    elapsed.value = performance.now() - t0
    if (elapsed.value >= TOTAL) enter()
  }, 50)
})
onUnmounted(() => clearInterval(timer))
</script>

<template>
  <div class="relative min-h-dvh overflow-hidden bg-forest text-white" dir="auto">
    <!-- progress -->
    <div class="fixed inset-x-0 top-0 z-30 h-1.5 bg-white/10"><div class="h-full bg-green transition-[width] duration-100 ease-linear" :style="{ width: pct + '%' }" /></div>

    <!-- controls -->
    <div class="fixed inset-x-0 top-3 z-30 flex items-center gap-3 px-4 sm:px-6">
      <img :src="VISIT_LOGO" alt="Derbigum Africa" class="size-9 rounded-sm bg-white p-0.5" />
      <span class="text-[13px] font-semibold tracking-wide">SMART WAREHOUSE</span>
      <button class="btn btn-sm ms-auto border-white/30 bg-transparent text-white hover:bg-white/10" @click="enter">{{ ui('skip') }}<ArrowRight class="size-4 rtl:rotate-180" /></button>
    </div>

    <!-- boot -->
    <Transition name="fade" mode="out-in">
      <div v-if="stage === 'boot'" key="boot" class="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
        <img :src="VISIT_LOGO" alt="Derbigum Africa" class="size-36 rounded-xl bg-white p-3 shadow-2xl" />
        <h1 class="text-[28px] font-semibold tracking-tight sm:text-[36px]">{{ ui('boot') }}</h1>
        <p class="text-[16px] text-white/75">{{ ui('bootSub') }}</p>
        <div class="flex gap-1.5" aria-hidden="true"><span v-for="i in 3" :key="i" class="size-2.5 animate-pulse rounded-full bg-green" :style="{ animationDelay: i * 0.18 + 's' }" /></div>
      </div>

      <!-- photos -->
      <div v-else-if="stage === 'photos'" key="photos" class="relative min-h-dvh">
        <TransitionGroup name="photo">
          <div v-for="(p, i) in INTRO_PHOTOS" v-show="i === photoIndex" :key="p.id" class="absolute inset-0">
            <img :src="base + p.src" :alt="ui('photosTitle')" class="kenburns size-full object-cover" />
            <div class="absolute inset-0 bg-gradient-to-t from-forest via-forest/50 to-forest/20" />
          </div>
        </TransitionGroup>
        <div class="relative z-10 flex min-h-dvh flex-col justify-end gap-3 px-6 pt-20 pb-16 sm:px-12">
          <p class="text-[13px] font-semibold tracking-widest text-green-100 uppercase">{{ ui('photosTitle') }}</p>
          <Transition name="rise" mode="out-in">
            <div :key="photoIndex" class="max-w-2xl">
              <span class="mb-2 inline-block rounded-xs px-2 py-0.5 text-[12px] font-semibold" :class="photoIndex ? 'bg-crit' : 'bg-white/20'">{{ INTRO_PHOTOS[photoIndex].tag[L] }}</span>
              <p class="text-[22px] leading-snug font-medium sm:text-[28px]">{{ INTRO_PHOTOS[photoIndex].line[L] }}</p>
            </div>
          </Transition>
          <div class="mt-2 flex gap-2"><span v-for="(p, i) in INTRO_PHOTOS" :key="p.id" class="h-1 w-10 rounded-full transition-colors" :class="i <= photoIndex ? 'bg-white' : 'bg-white/25'" /></div>
        </div>
      </div>

      <!-- ERP list -->
      <div v-else-if="stage === 'erp'" key="erp" class="mx-auto flex min-h-dvh max-w-[1000px] flex-col justify-center gap-4 px-4 pt-20 pb-10 sm:px-6">
        <div>
          <p class="flex items-center gap-2 text-[13px] font-semibold tracking-widest text-green-100 uppercase"><Database class="size-4" />{{ ui('erpTitle') }}</p>
          <p class="mt-1 max-w-3xl text-[15px] text-white/80">{{ ui('erpSub') }}</p>
        </div>
        <div class="overflow-hidden rounded-md border border-white/15 bg-white/5">
          <table class="w-full text-start text-[13px]">
            <thead class="bg-white/10 text-[11.5px] tracking-wide text-white/70 uppercase">
              <tr>
                <th class="px-3 py-2 text-start">{{ ui('colLoc') }}</th>
                <th class="px-3 py-2 text-start">{{ ui('colDesc') }}</th>
                <th class="px-3 py-2 text-start">{{ ui('colStatus') }}</th>
                <th class="hidden px-3 py-2 text-start md:table-cell">{{ ui('colProducts') }}</th>
                <th class="hidden px-3 py-2 text-start sm:table-cell">{{ ui('colLot') }}</th>
                <th class="px-3 py-2 text-start">{{ ui('colSync') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in ERP_LOCATIONS" :key="r.code" class="row-in border-t border-white/10" :style="{ animationDelay: i * 180 + 'ms' }">
                <td class="px-3 py-1.5 font-mono font-semibold">{{ r.code }}</td>
                <td class="px-3 py-1.5 text-white/85">{{ r.description }}</td>
                <td class="px-3 py-1.5"><span class="rounded-xs bg-white/15 px-1.5 py-0.5 text-[11.5px]">{{ r.status }}</span></td>
                <td class="hidden max-w-[260px] truncate px-3 py-1.5 text-white/75 md:table-cell" :title="(productsAt[r.code] ?? []).join(', ')">
                  <template v-if="productsAt[r.code]?.length">{{ productsAt[r.code].slice(0, 2).join(', ') }}<span v-if="productsAt[r.code].length > 2" class="text-white/50"> +{{ productsAt[r.code].length - 2 }}</span></template>
                  <span v-else class="text-white/35">{{ ui('none') }}</span>
                </td>
                <td class="hidden px-3 py-1.5 text-[#ffb4b4] sm:table-cell">? {{ ui('notTracked') }}</td>
                <td class="px-3 py-1.5 whitespace-nowrap text-[#ffd59a]"><WifiOff class="me-1 inline size-3.5" />{{ ui('notLive') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="gap-banner rounded-sm border-s-4 border-crit bg-white/10 px-3 py-2 text-[15px] font-medium">{{ ui('gap') }}</p>
      </div>

      <!-- launch -->
      <div v-else key="launch" class="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
        <p class="text-[13px] font-semibold tracking-widest text-green-100 uppercase">{{ ui('launchTitle') }}</p>
        <h2 class="max-w-2xl text-[30px] leading-tight font-semibold sm:text-[40px]">{{ ui('launchSub') }}</h2>
        <p class="flex items-center gap-2 text-[15px] text-white/80"><span class="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />{{ ui('launching') }}</p>
        <button class="btn btn-lg border-white bg-white font-semibold text-forest hover:bg-green-50" @click="enter">{{ ui('enter') }}<ArrowRight class="size-5 rtl:rotate-180" /></button>
      </div>
    </Transition>

    <p class="fixed inset-x-0 bottom-3 z-30 px-4 text-center text-[11.5px] text-white/55">{{ ui('note') }}</p>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.5s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.photo-enter-active, .photo-leave-active { transition: opacity 0.8s ease; }
.photo-enter-from, .photo-leave-to { opacity: 0; }
.rise-enter-active, .rise-leave-active { transition: all 0.45s ease; }
.rise-enter-from { opacity: 0; transform: translateY(12px); }
.rise-leave-to { opacity: 0; }
.kenburns { animation: kb 3.2s ease-out forwards; }
@keyframes kb { from { transform: scale(1); } to { transform: scale(1.08); } }
.row-in { opacity: 0; animation: rowin 0.4s ease forwards; }
@keyframes rowin { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: none; } }
.gap-banner { opacity: 0; animation: rowin 0.5s ease 3.2s forwards; }
@media (prefers-reduced-motion: reduce) {
  .kenburns, .row-in, .gap-banner { animation: none; opacity: 1; }
}
</style>
