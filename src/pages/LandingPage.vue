<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  Play, LayoutDashboard, Map as MapIcon, QrCode as QrIcon, ShieldCheck, ListOrdered, Bell, GitCompareArrows, FlaskConical, Gauge, ScrollText,
  FileText, Eye, ArrowRight, Smartphone, Award,
} from 'lucide-vue-next'
import type { AppLocale } from '@/i18n'
import { LOCALES } from '@/i18n'
import { useWarehouseStore } from '@/stores/warehouse'
import { useDemoStore } from '@/stores/demo'
import { appBaseUrl } from '@/services/qr'
import { COMPARISON } from '@/content/process'
import { TEAM } from '@/config/team'
import WarehouseMap from '@/components/map/WarehouseMap.vue'
import QrCode from '@/components/trace/QrCode.vue'

const { t, locale } = useI18n()
const wh = useWarehouseStore()
const demo = useDemoStore()
const router = useRouter()
const L = computed(() => locale.value as AppLocale)

const pending = computed(() => wh.onHand.filter((l) => l.qcStatus === 'PENDING_QC').length)
const openAlerts = computed(() => wh.openAlerts.length)

function goTo(id: string) {
  if (id === 'top') window.scrollTo({ top: 0, behavior: 'smooth' })
  else document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

function startDemo() {
  demo.start()
  router.push({ path: '/', hash: '#problem' })
  document.getElementById('problem')?.scrollIntoView({ behavior: 'smooth' })
}

const THEMES = [
  { id: 'stock', items: ['o1', 'o2', 'o3'] },
  { id: 'organization', items: ['o4', 'o5', 'o6', 'o7'] },
  { id: 'quality', items: ['o8', 'o9', 'o10'] },
  { id: 'paper', items: ['o11', 'o12'] },
]
const FEATURES = [
  { id: 'map', icon: MapIcon, to: '/map' },
  { id: 'qr', icon: QrIcon, to: '/scan' },
  { id: 'qc', icon: ShieldCheck, to: '/quality' },
  { id: 'fifo', icon: ListOrdered, to: '/inventory?tab=pick' },
  { id: 'alerts', icon: Bell, to: '/alerts' },
  { id: 'audit', icon: ScrollText, to: '/audit' },
  { id: 'lab', icon: FlaskConical, to: '/lab' },
  { id: 'impact', icon: Gauge, to: '/impact' },
]
const JOURNEY = ['discover', 'explore', 'simulate', 'validate', 'measure']
const COMPETENCIES = ['c1', 'c2', 'c3', 'c4', 'c5']
const METHOD = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <!-- top bar -->
    <header class="sticky top-0 z-30 border-b border-white/10 bg-forest/95 text-white backdrop-blur">
      <div class="mx-auto flex h-14 max-w-[1240px] items-center gap-4 px-4 sm:px-6">
        <a href="#/" @click.prevent="goTo('top')" class="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" class="size-8" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#159568" /><path d="M6 14 16 7l10 7v11H6z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" /><rect x="11" y="17" width="4" height="4" fill="#0C513B" /><rect x="17" y="17" width="4" height="4" fill="#fff" /><rect x="11" y="22" width="4" height="3" fill="#fff" /><rect x="17" y="22" width="4" height="3" fill="#0C513B" /></svg>
          <span class="font-semibold">Smart Warehouse</span>
        </a>
        <nav class="ms-6 hidden items-center gap-5 text-[14px] text-white/80 md:flex">
          <a href="#/" @click.prevent="goTo('problem')" class="hover:text-white">{{ t('landing.nav.problem') }}</a>
          <a href="#/" @click.prevent="goTo('features')" class="hover:text-white">{{ t('landing.nav.features') }}</a>
          <a href="#/" @click.prevent="goTo('process')" class="hover:text-white">{{ t('landing.nav.process') }}</a>
          <a href="#/" @click.prevent="goTo('team')" class="hover:text-white">{{ t('landing.nav.team') }}</a>
        </nav>
        <div class="ms-auto flex items-center gap-2">
          <select v-model="locale" class="rounded-sm border border-white/25 bg-transparent px-2 py-1.5 text-[13px] text-white [&>option]:text-ink" :aria-label="t('shell.language')">
            <option v-for="l in LOCALES" :key="l.code" :value="l.code">{{ l.label }}</option>
          </select>
          <RouterLink to="/intro" class="btn btn-sm border-white/30 bg-white text-forest hover:bg-green-50">{{ t('landing.openApp') }}</RouterLink>
        </div>
      </div>
    </header>

    <!-- hero -->
    <section id="top" class="relative overflow-hidden bg-forest text-white">
      <div class="mx-auto grid max-w-[1240px] items-center gap-10 px-4 pt-12 pb-14 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:pt-16 lg:pb-20">
        <div>
          <p class="mb-4 inline-flex items-center gap-2 rounded-xs bg-white/10 px-2.5 py-1 text-[13px] text-white/85"><Award class="size-4" />{{ t('landing.challenge') }}</p>
          <h1 class="text-[44px] leading-[0.95] font-bold tracking-[-0.02em] sm:text-[64px]">SMART<br />WAREHOUSE</h1>
          <p class="mt-4 text-[19px] leading-snug text-white/90 sm:text-[21px]">{{ t('landing.subtitle') }}</p>
          <p class="mt-2 text-[15px] text-green-100/90">{{ t('landing.tagline') }}</p>
          <div class="mt-8 flex flex-wrap gap-3">
            <button class="btn btn-lg border-white bg-white font-semibold text-forest hover:bg-green-50" @click="startDemo"><Play class="size-5" /> {{ t('landing.startDemo') }}</button>
            <RouterLink to="/intro" class="btn btn-lg border-white/40 bg-transparent text-white hover:bg-white/10"><LayoutDashboard class="size-5" /> {{ t('landing.explore') }}</RouterLink>
          </div>
          <dl class="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-white/15 pt-5">
            <div><dt class="text-[12px] text-white/65">{{ t('landing.stat.lots') }}</dt><dd class="num text-[26px] font-semibold">{{ wh.onHand.length }}</dd></div>
            <div><dt class="text-[12px] text-white/65">{{ t('landing.stat.pending') }}</dt><dd class="num text-[26px] font-semibold text-[#ffd59a]">{{ pending }}</dd></div>
            <div><dt class="text-[12px] text-white/65">{{ t('landing.stat.alerts') }}</dt><dd class="num text-[26px] font-semibold">{{ openAlerts }}</dd></div>
          </dl>
          <p class="mt-2 text-[12px] text-white/55">{{ t('landing.liveNote') }}</p>
        </div>
        <div class="relative">
          <div class="rounded-lg bg-white p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.5)] sm:p-3">
            <WarehouseMap compact @shelf="(id) => router.push(`/map?focus=${id}`)" @zone="() => router.push('/map')" />
          </div>
          <p class="mt-3 flex items-center gap-2 text-[12.5px] text-white/70"><span class="inline-block size-3 rounded-xs border border-[#d9a250] [background:var(--tape)]" />{{ t('landing.mapCaption') }}</p>
        </div>
      </div>
    </section>

    <!-- problem -->
    <section id="problem" class="scroll-mt-16 border-b border-line bg-white">
      <div class="mx-auto max-w-[1240px] px-4 py-14 sm:px-6">
        <div class="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <h2 class="text-[30px] leading-tight font-semibold tracking-tight">{{ t('landing.problemTitle') }}</h2>
            <p class="mt-3 text-[16px] text-ink-2">{{ t('landing.problemText') }}</p>
            <blockquote class="mt-6 border-s-4 border-crit ps-4">
              <p class="text-[17px] leading-snug font-medium">{{ t('landing.incident') }}</p>
              <footer class="mt-2 text-[13px] text-ink-3">{{ t('landing.incidentSource') }}</footer>
            </blockquote>
            <p class="mt-6 rounded-sm bg-canvas px-3 py-2 text-[13px] text-ink-2"><Eye class="me-1.5 inline size-4 text-warn" />{{ t('landing.observedNote') }}</p>
          </div>
          <div class="grid gap-6 sm:grid-cols-2">
            <div v-for="th in THEMES" :key="th.id">
              <h3 class="mb-2 border-b border-line pb-1.5 text-[15px] font-semibold">{{ t(`landing.theme.${th.id}`) }}</h3>
              <ul class="space-y-1.5 text-[14px] text-ink-2">
                <li v-for="o in th.items" :key="o" class="flex gap-2"><span class="mt-2 size-1.5 shrink-0 rounded-full bg-warn-500" />{{ t(`landing.obs.${o}`) }}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- features -->
    <section id="features" class="scroll-mt-16">
      <div class="mx-auto max-w-[1240px] px-4 py-14 sm:px-6">
        <h2 class="text-[30px] leading-tight font-semibold tracking-tight">{{ t('landing.featuresTitle') }}</h2>
        <p class="mt-2 max-w-2xl text-[16px] text-ink-2">{{ t('landing.featuresText') }}</p>
        <div class="mt-8 grid gap-x-10 gap-y-1 md:grid-cols-2">
          <RouterLink v-for="ft in FEATURES" :key="ft.id" :to="ft.to" class="group flex items-start gap-4 border-b border-line py-4">
            <span class="flex size-10 shrink-0 items-center justify-center rounded-md bg-green-50 text-forest group-hover:bg-forest group-hover:text-white"><component :is="ft.icon" class="size-5" /></span>
            <span class="min-w-0 flex-1">
              <span class="block text-[16px] font-semibold">{{ t(`landing.feature.${ft.id}.title`) }}</span>
              <span class="mt-0.5 block text-[14px] text-ink-2">{{ t(`landing.feature.${ft.id}.text`) }}</span>
            </span>
            <ArrowRight class="mt-3 size-4 shrink-0 text-ink-3 group-hover:text-forest rtl:rotate-180" />
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- AS-IS / TO-BE -->
    <section id="process" class="scroll-mt-16 border-y border-line bg-white">
      <div class="mx-auto max-w-[1240px] px-4 py-14 sm:px-6">
        <div class="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 class="text-[30px] leading-tight font-semibold tracking-tight">{{ t('landing.processTitle') }}</h2>
            <p class="mt-2 max-w-2xl text-[16px] text-ink-2">{{ t('landing.processText') }}</p>
          </div>
          <RouterLink to="/process" class="btn btn-primary"><GitCompareArrows class="size-4" /> {{ t('landing.processCta') }}</RouterLink>
        </div>
        <div class="mt-8 overflow-hidden rounded-md border border-line">
          <div class="grid grid-cols-[minmax(110px,0.6fr)_1fr_1fr] bg-canvas text-[13px] font-semibold">
            <div class="px-4 py-2.5" />
            <div class="flex items-center gap-2 px-4 py-2.5 text-ink-2"><FileText class="size-4" />{{ t('process.asis') }}</div>
            <div class="flex items-center gap-2 bg-forest px-4 py-2.5 text-white"><QrIcon class="size-4" />{{ t('process.tobe') }}</div>
          </div>
          <div v-for="c in COMPARISON" :key="c.id" class="grid grid-cols-[minmax(110px,0.6fr)_1fr_1fr] border-t border-line text-[14px]">
            <div class="px-4 py-3 font-medium">{{ c.text[L][0] }}</div>
            <div class="px-4 py-3 text-ink-2">{{ c.text[L][1] }}</div>
            <div class="bg-green-50/60 px-4 py-3 text-forest">{{ c.text[L][2] }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- journey + team -->
    <section id="team" class="scroll-mt-16">
      <div class="mx-auto grid max-w-[1240px] gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h2 class="text-[30px] leading-tight font-semibold tracking-tight">{{ t('landing.journeyTitle') }}</h2>
          <ol class="mt-6 space-y-4">
            <li v-for="(j, i) in JOURNEY" :key="j" class="flex gap-4">
              <span class="code flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-forest text-[14px] font-semibold text-forest">{{ i + 1 }}</span>
              <div>
                <div class="text-[16px] font-semibold">{{ t(`landing.journey.${j}.title`) }}</div>
                <p class="text-[14px] text-ink-2">{{ t(`landing.journey.${j}.text`) }}</p>
              </div>
            </li>
          </ol>
          <button class="btn btn-primary btn-lg mt-8" @click="startDemo"><Play class="size-5" /> {{ t('landing.startDemo') }}</button>
        </div>

        <div class="space-y-6">
          <div class="panel p-5">
            <h3 class="text-[18px] font-semibold">{{ TEAM.name || t('landing.teamTitle') }}</h3>
            <p v-if="TEAM.institution" class="text-[14px] text-ink-2">{{ TEAM.institution }}</p>
            <ul v-if="TEAM.members.length" class="mt-3 space-y-1.5 text-[14px]">
              <li v-for="m in TEAM.members" :key="m.name"><b class="font-medium">{{ m.name }}</b> <span class="text-ink-2">— {{ m.role }}</span></li>
            </ul>
            <template v-else>
              <p class="mt-1 text-[13px] text-ink-3">{{ t('landing.competencies') }}</p>
              <ul class="mt-2 space-y-1 text-[14px] text-ink-2">
                <li v-for="c in COMPETENCIES" :key="c" class="flex gap-2"><span class="mt-2 size-1.5 shrink-0 rounded-full bg-green" />{{ t(`landing.comp.${c}`) }}</li>
              </ul>
            </template>
            <div class="mt-5 border-t border-line pt-4">
              <div class="text-[13px] font-medium">{{ t('landing.challengeInfo') }}</div>
              <p class="mt-1 text-[13.5px] text-ink-2">{{ t('landing.focus') }}</p>
              <ol class="mt-3 flex flex-wrap items-center gap-1.5 text-[12.5px]">
                <template v-for="(m, i) in METHOD" :key="m">
                  <li class="rounded-xs bg-canvas px-2 py-1">{{ t(`landing.method.${m}`) }}</li>
                  <ArrowRight v-if="i < METHOD.length - 1" class="size-3 text-ink-3 rtl:rotate-180" />
                </template>
              </ol>
            </div>
          </div>
          <div class="panel flex items-center gap-5 p-5">
            <QrCode :value="appBaseUrl(wh.settings.qrBaseUrl)" :size="120" />
            <div>
              <div class="flex items-center gap-2 font-semibold"><Smartphone class="size-4 text-green" />{{ t('landing.qrTitle') }}</div>
              <p class="mt-1 text-[13.5px] text-ink-2">{{ t('landing.qrText') }}</p>
              <p class="code mt-1 text-[11.5px] break-all text-ink-3">{{ appBaseUrl(wh.settings.qrBaseUrl) }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <footer class="border-t border-line bg-white">
      <div class="mx-auto flex max-w-[1240px] flex-wrap items-center gap-3 px-4 py-6 text-[13px] text-ink-3 sm:px-6">
        <span class="demo-badge">{{ t('common.demoData') }}</span>
        <span>{{ t('landing.footer') }}</span>
      </div>
    </footer>
  </div>
</template>
