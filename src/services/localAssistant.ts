/**
 * Free built-in assistant: no API key, no cost, works offline. It recognises the usual warehouse questions
 * in English, French and Arabic (keywords + lot / product / location codes), answers from the live data with
 * the same read-only tools as the AI version, and answers "how do I…?" questions from the user guide.
 * When an Anthropic key is configured on the server, the AI version takes over (services/assistant.ts).
 */
import { translate, type AppLocale } from '@/i18n'
import { GUIDE, type GuideSection } from '@/content/guide'
import { warehouse } from '@/stores/warehouse'
import { useSession } from '@/services/session'
import { blockReasons } from '@/rules/stock'
import type { Lot, Product } from '@/models/types'
import { runTool } from './assistantTools'

export interface LocalAnswer {
  text: string
  tools: string[]
}

/* ------------------------------------------------------------------ text helpers */
/** Lower-case, no Latin accents, Arabic without diacritics and with one alef form. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[’'`´]/g, ' ')
    .replace(/[^\p{L}\p{N}\s.-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
const has = (q: string, words: string[]) => words.some((w) => q.includes(norm(w)))

const W = {
  greet: ['hello', 'hi ', 'hey', 'bonjour', 'salut', 'bonsoir', 'مرحبا', 'السلام', 'اهلا'],
  howto: ['how do', 'how to', 'how can', 'how should', 'comment faire', 'comment ', 'كيف', 'what is', 'what does', "c'est quoi", 'qu est', 'que signifie', 'ما هو', 'ما معنى', 'can an', 'can a ', 'peut-on', 'peut on', 'est-ce qu', 'هل يمكن', 'why would', 'pourquoi un', 'explain', 'explique'],
  risk: ['risk', 'risque', 'score', 'مخاطر', 'درجة', 'why count', 'pourquoi compter', 'لماذا نعد'],
  move: ['dispatch', 'ship', 'send', 'expedi', 'envoy', 'livr', 'شحن', 'pick', 'prelev', 'سحب', 'block', 'bloqu', 'محظور', 'can ', 'peut', 'يمكن', 'allowed', 'autoris'],
  history: ['history', 'historique', 'timeline', 'trace', 'تاريخ', 'سجل', 'events', 'evenements'],
  count: ['count', 'compt', 'inventaire', 'inventory', 'جرد', 'عد', 'اعد'],
  adjust: ['adjust', 'ajust', 'تسوية', 'difference', 'ecart', 'فروق', 'discrepanc'],
  expiry: ['expir', 'perim', 'peremp', 'صلاحية', 'تنتهي', 'منتهي'],
  pendingQc: ['waiting for my qc', 'qc decision', 'pending qc', 'awaiting qc', 'decision qualite', 'attente de cq', 'attendent ma decision', 'en attente', 'قرار الجودة', 'تنتظر', 'quarantine', 'quarantaine'],
  tasks: ['task', 'tache', 'to do', 'todo', 'put away', 'ranger', 'a ranger', 'ready to ship', 'pret a expedier', 'prets a expedier', 'جاهز', 'مهام', 'مهامي', 'what should i do', 'que dois-je faire'],
  alerts: ['alert', 'alerte', 'تنبيه', 'تنبيهات', 'warning', 'avertissement'],
  critical: ['critical', 'critique', 'urgent', 'حرج', 'عاجل'],
  kpi: ['kpi', 'accuracy', 'exactitude', 'دقة', 'performance', 'اداء', 'briefing', 'point du jour', 'attention', 'priorit', 'اولويات', 'ملخص اليوم', 'today s briefing'],
  fifo: ['fifo', 'first', 'premier', 'en premier', 'd abord', 'اولا', 'oldest', 'plus ancien', 'الاقدم', 'which lot', 'quel lot', 'اي دفعة'],
  where: ['where', 'ou est', 'ou se trouve', 'ou sont', 'ou ', 'locat', 'emplacement', 'stocke', 'stored', 'find', 'trouve', 'اين', 'موقع', 'مكان'],
  stock: ['stock', 'how much', 'how many', 'combien', 'quantit', 'available', 'disponible', 'كمية', 'كم', 'متوفر'],
  summary: ['summary', 'overview', 'situation', 'status', 'etat', 'resume', 'حالة', 'ملخص', 'نظرة'],
}

/** Words that never identify a product. */
const STOP = new Set(
  norm(
    'the a an of to is are in on at for and or my me i do does what which where how many much can be this that it its lot lots product products stock stored store ' +
      'le la les un une des du de d l au aux et ou est sont dans sur pour quel quelle quels quelles ou combien mon ma mes je il elle ce cette lot lots produit produits stocke stockee ' +
      'في من على الى عن ما هل اين كم هو هي هذا هذه دفعة دفعات منتج منتجات المخزون مخزون',
  ).split(' '),
)

/** English / Arabic words → the French product vocabulary of the data. */
const SYNONYMS: Record<string, string> = {
  cement: 'ciment', polymer: 'polymere', adhesive: 'mortier-colle', glue: 'colle', primer: 'primaire', sealant: 'mastic', bitumen: 'bitum',
  veil: 'voile', glass: 'verre', fleece: 'voile', bag: 'sac', bags: 'sacs', film: 'film', stretch: 'etirable', retarder: 'retardateur', solvent: 'solvant',
  talc: 'talc', tape: 'bande', joint: 'joint', grout: 'jointoiement', roofing: 'membrane', membranes: 'membrane', slate: 'ardoisee', roots: 'racines',
  اسمنت: 'ciment', بوليمر: 'polymere', غشاء: 'membrane', اغشيه: 'membrane', لاصق: 'colle', غراء: 'colle', برايمر: 'primaire', ماستيك: 'mastic',
  تلك: 'talc', اكياس: 'sacs', كيس: 'sac', مذيب: 'solvant', شريط: 'bande',
}

/* ------------------------------------------------------------------ data helpers */
const tool = (name: string, input: Record<string, unknown> = {}) => {
  const r = runTool(name, input)
  if (r.is_error) throw new Error(r.content)
  return JSON.parse(r.content)
}
const lotRe = /\blot-\d{3}(?:\.\d+)?\b/i
const productRe = /\b(?:mp|em|pf)-\d{4}-\d{3}\b/i

function findProducts(q: string): Product[] {
  const wh = warehouse.api
  const terms = q
    .split(' ')
    .map((w) => SYNONYMS[w] ?? SYNONYMS[w.replace(/^ال/, '')] ?? (w.startsWith('ال') && w.length > 4 ? w.slice(2) : w))
    .flatMap((w) => w.split('-'))
    .filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w))
  if (!terms.length) return []
  const scored = wh.products
    .map((p) => {
      const hay = norm(`${p.id} ${p.name} ${p.supplier}`)
      return { p, score: terms.filter((t) => hay.includes(t)).length }
    })
    .filter((x) => x.score > 0)
  const best = Math.max(0, ...scored.map((x) => x.score))
  return scored.filter((x) => x.score === best).map((x) => x.p).slice(0, 4)
}

function daysIn(q: string, fallback: number): number {
  const m = /(\d{1,3})\s*(?:d|days?|j|jours?|يوم|ايام|أيام)\b/.exec(q) ?? /\b(\d{1,3})\b/.exec(q)
  return m ? Math.min(365, Math.max(0, Number(m[1]))) : fallback
}

/* ------------------------------------------------------------------ answers */
export function localAnswer(question: string, locale: AppLocale): LocalAnswer {
  const t = (k: string, p?: Record<string, string | number>) => translate(locale, k, p)
  const L = (k: string, p?: Record<string, string | number>) => translate(locale, `assistant.local.${k}`, p)
  const wh = warehouse.api
  const role = useSession.getState().profile?.role
  const q = norm(question)
  const used: string[] = []
  const run = (name: string, input: Record<string, unknown> = {}) => {
    if (!used.includes(name)) used.push(name)
    return tool(name, input)
  }
  const lotLink = (id: string) => `[${id}](#/lots/${id})`
  const mapLink = (id: string) => `[${L('onMap')}](#/map?focus=${id})`
  const qc = (s: string) => t(`qc.${s}`)
  const out = (text: string): LocalAnswer => ({ text, tools: used })
  /** Quantity of a lot with its unit in the user's language (56 sacs, 1 200 kg…). */
  const qtyOf = (id: string) => {
    const l = wh.lot(id)
    const p = wh.product(l?.productId)
    return l ? `${l.quantity.toLocaleString(locale === 'ar' ? 'ar-TN-u-nu-latn' : locale)} ${p ? t(`unit.${p.unit}`) : ''}`.trim() : ''
  }

  const lotId = question.match(lotRe)?.[0].toUpperCase()
  const productId = question.match(productRe)?.[0].toUpperCase()
  const howTo = has(` ${q} `, W.howto)

  try {
    /* ---- a lot is named */
    if (lotId) {
      if (!wh.lot(lotId)) return out(L('lotUnknown', { id: lotId }))
      if (has(q, W.risk)) {
        const r = run('explain_risk', { lot_id: lotId })
        const lines = (r.factors as { factor: string; weight: number; normalized: number; points: number }[]).map(
          (f) => `- ${t(`why.f.${f.factor}`)}: ${f.normalized.toFixed(2)} × ${Math.round(f.weight * 100)} % = **${f.points.toFixed(2)}**`,
        )
        const trig = (r.mandatory_triggers as string[]).map((x) => t(`trigger.${x}`)).join(', ')
        return out(`${L('riskIntro', { loc: r.location, score: r.risk_score.toFixed(2) })}\n${lines.join('\n')}${trig ? `\n\n${L('mandatory', { list: trig })}` : ''}\n\n[${t('inventory.tab.count')}](#/inventory?tab=count)`)
      }
      const lot = run('get_lot', { lot_id: lotId })
      if (has(q, W.history) && !has(q, W.move)) {
        const ev = (lot.last_events as { at: string; type: string; by: string; from: string | null; to: string | null }[])
          .map((e) => `- ${e.at.slice(0, 16).replace('T', ' ')} · **${t(`event.${e.type}`)}** · ${e.by}${e.to ? ` → ${e.to}` : ''}`)
          .join('\n')
        return out(`${L('historyIntro', { id: lotId, product: lot.product })}\n${ev}\n\n${lotLink(lotId)}`)
      }
      const head = L('lotLine', { id: lotId, product: lot.product, location: lot.location, qty: qtyOf(lotId), status: qc(lot.qc_status) }) +
        (lot.expiry ? ` ${lot.days_to_expiry < 0 ? L('expiredSince', { n: -lot.days_to_expiry }) : L('expiresIn', { n: lot.days_to_expiry, date: lot.expiry })}` : '')
      if (has(q, W.move)) {
        const finished = wh.product(wh.lot(lotId)!.productId)?.category === 'FINISHED'
        const reasons = (finished ? lot.can_dispatch : lot.can_pick_for_production) as string[]
        const verdict = reasons.length
          ? L(finished ? 'cannotDispatch' : 'cannotPick', { reasons: reasons.map((r) => t(`block.${r}`)).join(', ') }) + `\n${L('whatToDo')} ${t(`gate.action.${reasons[0]}`)}`
          : L(finished ? 'canDispatch' : 'canPick')
        return out(`${head}\n\n${verdict}\n\n${lotLink(lotId)} · ${mapLink(lotId)}`)
      }
      return out(`${head}\n\n${lotLink(lotId)} · ${mapLink(lotId)}`)
    }

    /* ---- "how do I…?" questions: the user guide first */
    if (howTo) {
      const g = guideAnswer(q, locale, role)
      if (g) return out(g)
    }

    /* ---- lots waiting for QC */
    if (has(q, W.pendingQc) || (has(q, ['qc', 'qualite', 'جودة', 'quality']) && has(q, ['wait', 'attente', 'attend', 'pending', 'تنتظر', 'which', 'quels', 'ما ']))) {
      const lots = wh.onHand.filter((l) => l.qcStatus === 'PENDING_QC').sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
      if (!lots.length) return out(L('noPendingQc'))
      const now = Date.now()
      const lines = lots.map((l) => `- ${lotLink(l.id)} · ${wh.product(l.productId)?.name} · ${wh.location(l)} · ${L('waitingHours', { n: Math.floor((now - new Date(l.receivedAt).getTime()) / 3_600_000) })}`)
      used.push('warehouse_summary')
      return out(`${L('pendingQcIntro', { n: lots.length })}\n${lines.join('\n')}\n\n[${t('nav.quality')}](#/quality)`)
    }

    /* ---- count plan / differences waiting for an adjustment */
    if (has(q, W.adjust) && !has(q, W.pendingQc)) {
      const p = run('count_plan')
      const list = p.waiting_for_supervisor_adjustment as { location: string; lot: string }[]
      return out(list.length
        ? `${L('awaiting', { n: list.length })}\n${list.map((x) => `- **${x.location}** · ${lotLink(x.lot)}`).join('\n')}\n\n[${t('inventory.tab.count')}](#/inventory?tab=count)`
        : L('noneAwaiting'))
    }
    if (has(q, W.count) && !has(q, W.expiry) && !has(q, W.kpi)) {
      const p = run('count_plan')
      const tasks = p.to_count as { location: string; lot: string; reason: string; risk_score: number; recount_not_by: string[] }[]
      if (!tasks.length) return out(`${L('planDone')}\n\n[${t('inventory.tab.count')}](#/inventory?tab=count)`)
      const lines = tasks.map((x, i) => `${i + 1}. **${x.location}** · ${x.lot} · ${t(`trigger.${x.reason}`)} (${x.risk_score.toFixed(2)})${x.recount_not_by.length ? ` — ${L('notBy', { op: x.recount_not_by.join(', ') })}` : ''}`)
      return out(`${L('planIntro', { n: tasks.length, done: p.counted_today.length, min: tasks.length * 2 })}\n${lines.join('\n')}\n\n${L('coverage', { pct: p.coverage_180_days_pct, overdue: p.overdue_locations })}\n\n[${t('inventory.tab.count')}](#/inventory?tab=count)`)
    }

    /* ---- expiry */
    if (has(q, W.expiry)) {
      const days = daysIn(q, 30)
      const list = run('expiring_stock', { days }) as { lot: string; product: string; location: string; quantity: string; days_to_expiry: number; value_tnd: number | null }[]
      if (!list.length) return out(L('noExpiry', { n: days }))
      const total = list.reduce((s, x) => s + (x.value_tnd ?? 0), 0)
      const lines = list.map((x) => `- ${lotLink(x.lot)} · ${x.product} · ${qtyOf(x.lot)} · ${x.location} · ${x.days_to_expiry < 0 ? L('expiredSince', { n: -x.days_to_expiry }) : L('inDays', { n: x.days_to_expiry })}${x.value_tnd !== null ? ` · ${x.value_tnd.toLocaleString()} TND` : ''}`)
      return out(`${L('expiryIntro', { n: list.length, days })}\n${lines.join('\n')}${total ? `\n\n${L('totalValue', { v: Math.round(total).toLocaleString() })}` : ''}\n\n[${t('nav.alerts')}](#/alerts)`)
    }

    /* ---- my tasks (put away, return, QC, ready to ship) */
    if (has(q, W.tasks)) {
      const tasks = run('my_tasks') as { type: string; lot: string; product: string; details: Record<string, string> }[]
      if (!tasks.length) return out(L('noTasks'))
      const lines = tasks.map((x) => `- ${t(`notif.msg.${x.type}`, { lot: x.lot, product: wh.product(x.product)?.name ?? x.product, location: x.details.location ?? '' })}`)
      return out(`${L('tasksIntro', { n: tasks.length })}\n${lines.join('\n')}`)
    }

    /* ---- alerts */
    if (has(q, W.alerts)) {
      const critical = has(q, W.critical)
      const list = run('list_alerts', { severity: critical ? 'CRITICAL' : 'ANY' }) as { type: string; severity: string; lot: string | null; product: string | null; recommended_action: string }[]
      if (!list.length) return out(L('noAlerts'))
      const lines = list.slice(0, 12).map((a) => `- **${t(`severity.${a.severity}`)}** · ${t(`alertType.${a.type}`)} · ${a.lot ? lotLink(a.lot) : a.product ?? ''} — ${a.recommended_action}`)
      return out(`${L('alertsIntro', { n: list.length })}\n${lines.join('\n')}\n\n[${t('nav.alerts')}](#/alerts)`)
    }

    /* ---- supervisor briefing and KPIs */
    if (has(q, W.kpi) || (has(q, W.summary) && role === 'SUPERVISOR')) {
      const s = run('warehouse_summary')
      const brief = [
        L('briefPendingQc', { n: s.pending_qc.length }),
        L('briefExpired', { n: s.expired_on_hand.length, list: s.expired_on_hand.join(', ') || '—' }),
        L('briefExpiring', { n: s.expiring_within_30_days.length, list: s.expiring_within_30_days.join(', ') || '—' }),
        L('briefAlerts', { c: s.open_alerts.critical, w: s.open_alerts.warning }),
        L('briefCount', { done: s.count_plan_today.done, total: s.count_plan_today.done + s.count_plan_today.to_count }),
      ]
      if (role !== 'SUPERVISOR') return out(`${L('briefIntro')}\n${brief.map((b) => `- ${b}`).join('\n')}\n\n${L('kpiSupervisorOnly')}`)
      const days = daysIn(q, 90)
      const k = run('performance_kpis', { days: [30, 90, 365].includes(days) ? days : 90 })
      const acc = k.record_accuracy.pct === null ? '—' : `${Math.round(k.record_accuracy.pct)} %`
      const kpis = [
        L('kpiAccuracy', { v: acc, ok: k.record_accuracy.counted - k.record_accuracy.wrong, n: k.record_accuracy.counted }),
        L('kpiCoverage', { v: k.coverage_180_days_pct, n: k.overdue_locations }),
        L('kpiQc', { v: k.qc_lead_time_median_hours === null ? '—' : k.qc_lead_time_median_hours.toFixed(1) }),
        L('kpiFifo', { v: k.fifo_adherence.pct === null ? '—' : Math.round(k.fifo_adherence.pct) }),
        L('kpiDisc', { n: k.open_discrepancies.open }),
        L('kpiExpired', { v: k.expired_value_tnd.toLocaleString() }),
      ]
      return out(`${L('briefIntro')}\n${brief.map((b) => `- ${b}`).join('\n')}\n\n${L('kpiIntro', { days: k.period_days })}\n${kpis.map((b) => `- ${b}`).join('\n')}\n\n[${t('nav.impact')}](#/impact) · [${t('nav.overview')}](#/overview)`)
    }

    /* ---- products: FIFO order, location, quantity */
    const products = productId ? [wh.product(productId)].filter((p): p is Product => !!p) : findProducts(q)
    if (products.length) {
      used.push('search_stock')
      const fifo = has(q, W.fifo)
      const blocks = products.map((p) => {
        const lots = wh.lots
          .filter((l) => l.productId === p.id && l.stockStatus === 'IN_STOCK' && l.quantity > 0)
          .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
        const mode = p.category === 'FINISHED' ? 'DISPATCH' : 'PICK'
        const eligible = (l: Lot) => blockReasons(l, p, wh.today, mode).length === 0
        const lines = lots.map((l, i) => {
          const ok = eligible(l)
          const first = fifo && ok && lots.filter(eligible)[0]?.id === l.id
          return `${fifo ? `${i + 1}. ` : '- '}${lotLink(l.id)} · **${wh.location(l) ?? L('noLocation')}** · ${qtyOf(l.id)} · ${qc(l.qcStatus)}${first ? ` ← ${L('useFirst')}` : ''}${!ok && fifo ? ` (${L('notEligible')})` : ''}`
        })
        return `**${p.name}** (${p.id}) — ${L('available', { q: wh.available(p.id), unit: t(`unit.${p.unit}`) })}\n${lines.join('\n') || `- ${L('noLotOnHand')}`}\n[${L('onMap')}](#/map?focus=${p.id}) · [${t('nav.products')}](#/products/${p.id})`
      })
      return out(`${fifo ? L('fifoIntro') + '\n\n' : ''}${blocks.join('\n\n')}`)
    }

    /* ---- warehouse summary */
    if (has(q, W.summary)) {
      const s = run('warehouse_summary')
      return out(`${L('briefIntro')}\n- ${L('summaryLots', { n: s.lots_on_hand })}\n- ${L('briefPendingQc', { n: s.pending_qc.length })}\n- ${L('briefExpired', { n: s.expired_on_hand.length, list: s.expired_on_hand.join(', ') || '—' })}\n- ${L('briefAlerts', { c: s.open_alerts.critical, w: s.open_alerts.warning })}\n\n[${t('nav.overview')}](#/overview)`)
    }

    /* ---- greeting, then the guide as a last resort */
    if (has(` ${q} `, W.greet) && q.split(' ').length <= 4) return out(L('hello'))
    const g = guideAnswer(q, locale, role)
    if (g) return out(g)
    return out(L('notUnderstood'))
  } catch (e) {
    return out(`${L('error')} ${(e as Error).message}`)
  }
}

/** Best matching guide section (or FAQ) for the question, in the user's language, for their role first. */
function guideAnswer(q: string, locale: AppLocale, role: string | undefined): string | null {
  const g = GUIDE[locale]
  const terms = q.split(' ').filter((w) => w.length > 2 && !STOP.has(w))
  if (!terms.length) return null
  // Arabic words carry prefixes (ال, أ/ي/ت/ن verb prefixes, و/ب/ل/ف): also try the word without them.
  const variants = (w: string) => {
    const v = [w]
    if (/^[؀-ۿ]/.test(w)) {
      if (w.startsWith('ال') && w.length > 4) v.push(w.slice(2))
      if (/^[اينتوبلف]/.test(w) && w.length > 3) v.push(w.slice(1))
    }
    return v
  }
  const score = (text: string) => {
    const hay = norm(text)
    return terms.reduce((s, w) => s + (variants(w).some((x) => hay.includes(x)) ? 1 : 0), 0)
  }
  const faq = g.faq.map((f) => ({ f, s: score(f.q) * 2 + score(f.a) })).sort((a, b) => b.s - a.s)[0]
  const forRole = (s: GuideSection) => s.roles === 'all' || (role ? s.roles.includes(role as never) : true)
  const sec = g.sections
    .map((s) => ({ s, sc: score(s.title) * 3 + score(s.intro) + score(s.steps.join(' ')) + (forRole(s) ? 1 : 0) }))
    .sort((a, b) => b.sc - a.sc)[0]
  if (faq && faq.s >= 4 && faq.s >= (sec?.sc ?? 0)) return `**${faq.f.q}**\n${faq.f.a}`
  if (!sec || sec.sc < 3) return null
  const s = sec.s
  return `**${s.title}**\n${s.intro}\n${s.steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}${s.tips?.length ? `\n\n${s.tips.join(' ')}` : ''}${s.route ? `\n\n[${translate(locale, 'help.open')} →](#${s.route})` : ''}`
}
