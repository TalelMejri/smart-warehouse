import { describe, expect, it } from 'vitest'
import { localAnswer } from '@/services/localAssistant'
import { useSession } from '@/services/session'
import { translate, type AppLocale } from '@/i18n'
import type { UserProfile } from '@/models/types'

const as = (role: UserProfile['role']) =>
  useSession.setState({ profile: { uid: role, name: role, email: `${role}@x`, role, code: 'X-01', active: true, createdAt: '', createdBy: null } })
const ask = (q: string, locale: AppLocale = 'en') => localAnswer(q, locale).text

describe('free built-in assistant', () => {
  it('answers every suggested question of every role, in the three languages', () => {
    for (const role of ['SUPERVISOR', 'STOREKEEPER', 'QC_INSPECTOR', 'PRODUCTION', 'SHIPPING'] as const) {
      as(role)
      for (const locale of ['en', 'fr', 'ar'] as const) {
        const notUnderstood = translate(locale, 'assistant.local.notUnderstood')
        for (const i of [1, 2, 3, 4]) {
          const q = translate(locale, `assistant.s.${role}.${i}`)
          const a = ask(q, locale)
          expect(a, `${role} ${locale}: ${q}`).not.toBe(notUnderstood)
          expect(a, `${role} ${locale}: ${q}`).not.toContain(translate(locale, 'assistant.local.error'))
        }
      }
    }
  })

  it('finds lots and explains the QC gate', () => {
    as('SHIPPING')
    expect(ask('Where is LOT-006?')).toContain('RM-Z02-S02-P1')
    expect(ask('Can LOT-019 be dispatched? Why not?')).toContain('⛔')
    expect(ask('Can LOT-018 be dispatched?')).toContain('✅')
    expect(ask('Which finished lots are ready to ship?')).toContain('LOT-018')
    expect(ask('Where is the APP 4 mm membrane stored?')).toContain('FGA-Z01-S01-P1')
  })

  it('reads the count plan, expiry, QC queue and tasks', () => {
    as('STOREKEEPER')
    const plan = localAnswer('What do I have to count today?', 'en')
    expect(plan.text).toContain('RM-Z02-S02-P1')
    expect(plan.tools).toContain('count_plan')
    expect(ask('Which lots expire in the next 30 days and what are they worth?')).toMatch(/LOT-006[\s\S]*TND/)
    expect(ask('Which lots must I put away?')).toContain('LOT-037')
    as('QC_INSPECTOR')
    expect(ask('Which lots are waiting for my QC decision?')).toMatch(/LOT-019[\s\S]*LOT-021|LOT-021[\s\S]*LOT-019/)
    expect(ask('Show the history of LOT-019.')).toContain(translate('en', 'event.RECEIPT'))
  })

  it('gives FIFO order and product locations from everyday words', () => {
    as('PRODUCTION')
    const cement = ask('Which cement lot should I use first (FIFO)?')
    expect(cement).toContain('Ciment')
    expect(cement.indexOf('LOT-006')).toBeLessThan(cement.indexOf('LOT-007'))
    expect(ask('Where is the SBS polymer stored?')).toContain('RM-Z01-S01-P1')
  })

  it('answers how-to questions from the guide', () => {
    as('STOREKEEPER')
    expect(ask('How do I recount a difference?')).toMatch(/recount/i)
    expect(ask('How do I receive a delivery?')).toContain('QC quarantine')
  })

  it('keeps KPIs for supervisors', () => {
    as('SUPERVISOR')
    expect(ask('How is inventory accuracy over the last 90 days?')).toContain('Record accuracy')
    as('STOREKEEPER')
    expect(ask('Show me the KPIs')).toContain(translate('en', 'assistant.local.kpiSupervisorOnly'))
  })

  it('understands French and Arabic', () => {
    as('STOREKEEPER')
    expect(ask('Où est le LOT-006 ?', 'fr')).toContain('RM-Z02-S02-P1')
    expect(ask('Que dois-je compter aujourd’hui ?', 'fr')).toContain('Plan de comptage du jour')
    expect(ask('أين LOT-006؟', 'ar')).toContain('RM-Z02-S02-P1')
    expect(ask('ماذا أعدّ اليوم؟', 'ar')).toContain('خطة جرد اليوم')
    expect(ask('أين يُخزَّن الإسمنت؟', 'ar')).toContain('RM-Z02-S02')
  })

  it('says so when it does not understand', () => {
    expect(ask('blabla xyz')).toBe(translate('en', 'assistant.local.notUnderstood'))
  })
})
