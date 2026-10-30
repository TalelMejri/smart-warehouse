<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, ChevronDown, Eye, ShieldCheck } from 'lucide-vue-next'
import type { AppLocale } from '@/i18n'
import { LOCALES } from '@/i18n'
import { VISIT_CHAPTERS, VISIT_INTRO, VISIT_LOGO, VISIT_UI } from '@/content/visit'

const { locale } = useI18n()
const L = computed(() => locale.value as AppLocale)
const ui = (k: string) => VISIT_UI[k][L.value]

const TONE = { warn: 'bg-warn-500', crit: 'bg-crit', info: 'bg-green' } as const

const progress = ref(0)
const revealed = ref<Set<string>>(new Set())
let io: IntersectionObserver | null = null

function scrollToFirst() {
  document.getElementById('indoor')?.scrollIntoView({ behavior: 'smooth' })
}

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight
  progress.value = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) revealed.value = new Set(revealed.value).add((e.target as HTMLElement).dataset.id!)
      }
    },
    { threshold: 0.15 },
  )
  document.querySelectorAll('[data-id]').forEach((el) => io!.observe(el))
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  io?.disconnect()
})
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <div class="fixed inset-x-0 top-0 z-40 h-1 bg-forest/20"><div class="h-full bg-green transition-[width] duration-150" :style="{ width: progress + '%' }" /></div>

    <header class="sticky top-0 z-30 border-b border-white/10 bg-forest/95 text-white backdrop-blur">
      <div class="mx-auto flex h-14 max-w-[1100px] items-center gap-4 px-4 sm:px-6">
        <RouterLink to="/" class="text-[14px] text-white/80 hover:text-white">{{ ui('back') }}</RouterLink>
        <div class="ms-auto flex items-center gap-2">
          <select v-model="locale" class="rounded-sm border border-white/25 bg-transparent px-2 py-1.5 text-[13px] text-white [&>option]:text-ink">
            <option v-for="l in LOCALES" :key="l.code" :value="l.code">{{ l.label }}</option>
          </select>
          <RouterLink to="/overview" class="btn btn-sm border-white/30 bg-white text-forest hover:bg-green-50">{{ ui('skip') }}</RouterLink>
        </div>
      </div>
    </header>

    <section class="bg-forest text-white">
      <div class="mx-auto flex min-h-[70dvh] max-w-[1100px] flex-col items-start justify-center gap-6 px-4 py-14 sm:px-6">
        <img :src="VISIT_LOGO" alt="Derbigum Africa" class="size-28 rounded-lg bg-white p-2" />
        <h1 class="text-[38px] leading-tight font-bold tracking-tight sm:text-[54px]">{{ VISIT_INTRO.title[L] }}<br /><span class="text-green-100">Derbigum Africa</span></h1>
        <p class="max-w-2xl text-[18px] text-white/90">{{ VISIT_INTRO.text[L] }}</p>
        <ul class="max-w-2xl space-y-1.5 text-[15px] text-white/80">
          <li v-for="c in VISIT_INTRO.company[L]" :key="c" class="flex gap-2"><span class="mt-2 size-1.5 shrink-0 rounded-full bg-green" />{{ c }}</li>
        </ul>
        <a href="#/visit" @click.prevent="scrollToFirst" class="mt-4 inline-flex items-center gap-2 text-[14px] text-white/80 hover:text-white"><ChevronDown class="size-5 animate-bounce" />{{ ui('scroll') }}</a>
      </div>
    </section>

    <section
      v-for="(c, i) in VISIT_CHAPTERS" :id="c.id" :key="c.id" :data-id="c.id"
      class="scroll-mt-14 border-b border-line py-14 transition-all duration-700"
      :class="[i % 2 ? 'bg-white' : 'bg-canvas', revealed.has(c.id) ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0']"
    >
      <div class="mx-auto grid max-w-[1100px] items-start gap-10 px-4 sm:px-6 lg:grid-cols-2">
        <figure :class="i % 2 ? 'lg:order-2' : ''" class="lg:sticky lg:top-20">
          <img :src="c.image" :alt="c.title[L]" loading="lazy" class="max-h-[78dvh] w-full rounded-lg border border-line object-cover shadow-md" />
          <figcaption class="mt-2 text-[13px] text-ink-3">{{ c.caption[L] }}</figcaption>
        </figure>
        <div>
          <p class="mb-2 inline-flex items-center gap-2 text-[13px] font-semibold tracking-wide text-ink-2 uppercase"><span class="size-2.5 rounded-full" :class="TONE[c.tone]" />{{ c.kicker[L] }}</p>
          <h2 class="text-[28px] leading-tight font-semibold tracking-tight">{{ c.title[L] }}</h2>
          <h3 class="mt-6 flex items-center gap-2 text-[14px] font-semibold"><Eye class="size-4 text-warn" />{{ ui('seen') }}</h3>
          <ul class="mt-2 space-y-2 text-[15px] text-ink-2">
            <li v-for="p in c.points[L]" :key="p" class="flex gap-2"><span class="mt-2 size-1.5 shrink-0 rounded-full bg-warn-500" />{{ p }}</li>
          </ul>
          <div class="mt-6 rounded-md border border-green/30 bg-green-50 p-4">
            <h3 class="flex items-center gap-2 text-[14px] font-semibold text-forest"><ShieldCheck class="size-4" />{{ ui('answer') }}</h3>
            <p class="mt-1 text-[15px] text-ink-2">{{ c.answer[L] }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="bg-forest text-white">
      <div class="mx-auto max-w-[1100px] px-4 py-16 sm:px-6">
        <h2 class="text-[32px] font-semibold tracking-tight">{{ ui('problemTitle') }}</h2>
        <p class="mt-3 max-w-3xl text-[17px] text-white/90">{{ ui('problemText') }}</p>
        <blockquote class="mt-6 max-w-3xl border-s-4 border-crit ps-4 text-[17px] font-medium">{{ ui('incident') }}</blockquote>
        <p class="mt-4 text-[13px] text-white/60">{{ ui('note') }}</p>
        <RouterLink to="/intro" class="btn btn-lg mt-8 border-white bg-white font-semibold text-forest hover:bg-green-50">{{ ui('open') }}<ArrowRight class="size-5 rtl:rotate-180" /></RouterLink>
      </div>
    </section>
  </div>
</template>
