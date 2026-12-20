import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Bot, Eraser, Loader2, SendHorizontal, Sparkles, Square, X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useProfile } from '@/hooks/useAuth'
import { ask, stopAssistant, useAssistant, type ChatItem } from '@/services/assistant'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

/* ----------------------------------------------------------- minimal, safe markdown */
function inline(text: string, onNav: () => void): ReactNode[] {
  const out: ReactNode[] = []
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\((#\/[^)\s]*)\)/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    if (m[1]) out.push(<strong key={k++}>{m[1]}</strong>)
    else if (m[2]) out.push(<code key={k++} className="code rounded-xs bg-canvas px-1 text-[12.5px]">{m[2]}</code>)
    else if (m[3] && m[4]) {
      // Only in-app links (#/path) are rendered as links.
      out.push(<Link key={k++} to={m[4].slice(1)} onClick={onNav} className="link">{m[3]}</Link>)
    }
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function Markdown({ text, onNav }: { text: string; onNav: () => void }) {
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flush = () => {
    if (!list) return
    const L = list
    blocks.push(
      L.ordered ? (
        <ol key={blocks.length} className="ms-5 list-decimal space-y-0.5">{L.items.map((x, i) => <li key={i}>{inline(x, onNav)}</li>)}</ol>
      ) : (
        <ul key={blocks.length} className="ms-5 list-disc space-y-0.5">{L.items.map((x, i) => <li key={i}>{inline(x, onNav)}</li>)}</ul>
      ),
    )
    list = null
  }
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line)
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    if (ul || ol) {
      const ordered = !!ol
      if (!list || list.ordered !== ordered) flush()
      list ??= { ordered, items: [] }
      list.items.push((ul ?? ol)![1])
      continue
    }
    flush()
    if (!line.trim()) continue
    const h = /^#{1,4}\s+(.*)$/.exec(line)
    blocks.push(h ? <p key={blocks.length} className="font-semibold">{inline(h[1], onNav)}</p> : <p key={blocks.length}>{inline(line, onNav)}</p>)
  }
  flush()
  return <div className="space-y-2">{blocks}</div>
}

/* ----------------------------------------------------------- panel */
const SUGGESTIONS = 4

export function AssistantPanel() {
  const { t } = useI18n()
  const profile = useProfile()
  const { open, busy, working, items, setOpen, reset, mode } = useAssistant()
  const [q, setQ] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // A shared tablet: never show one employee's conversation to the next one.
  const uid = profile?.uid
  useEffect(() => reset(), [uid, reset])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [items, working])
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  if (!profile) return null
  const close = () => setOpen(false)
  const send = (text: string) => {
    if (!text.trim() || busy) return
    setQ('')
    void ask(text)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    send(q)
  }
  const suggestions = Array.from({ length: SUGGESTIONS }, (_, i) => t(`assistant.s.${profile.role}.${i + 1}`))

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="no-print fixed end-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-forest py-2.5 ps-3 pe-4 text-[14px] font-semibold text-white shadow-lg ring-2 ring-brand/70 transition hover:scale-[1.03] pb-[max(0.625rem,env(safe-area-inset-bottom))]"
          aria-label={t('assistant.open')}
        >
          <Sparkles className="size-5 text-brand" />
          <span className="max-sm:hidden">{t('assistant.button')}</span>
        </button>
      )}

      {open && (
        <>
          <div className="no-print fixed inset-0 z-40 bg-ink/30 sm:hidden" onClick={close} />
          <section
            className="no-print fixed inset-0 z-50 flex flex-col bg-surface shadow-2xl sm:inset-y-0 sm:start-auto sm:end-0 sm:w-[420px] sm:border-s sm:border-line"
            role="dialog"
            aria-label={t('assistant.title')}
          >
            <header className="flex items-center gap-2 border-b border-line bg-forest px-4 py-3 text-white pt-[max(0.75rem,env(safe-area-inset-top))]">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand text-[#001134]"><Bot className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] leading-5 font-semibold">{t('assistant.title')}</h2>
                <p className="flex items-center gap-1.5 truncate text-[12px] text-white/70">
                  {mode !== 'auto' && (
                    <span className={cn('rounded-xs px-1.5 py-px text-[10.5px] font-semibold', mode === 'free' ? 'bg-green/25 text-[#8ff0c4]' : 'bg-brand/25 text-[#ffc29e]')}>
                      {t(mode === 'free' ? 'assistant.modeFree' : 'assistant.modeAi')}
                    </span>
                  )}
                  <span className="truncate">{t('assistant.subtitle')}</span>
                </p>
              </div>
              {items.length > 0 && (
                <button className="rounded-sm p-1.5 hover:bg-white/10" onClick={reset} disabled={busy} title={t('assistant.clear')} aria-label={t('assistant.clear')}>
                  <Eraser className="size-4" />
                </button>
              )}
              <button className="rounded-sm p-1.5 hover:bg-white/10" onClick={close} aria-label={t('common.close')}>
                <X className="size-5" />
              </button>
            </header>

            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[14px] leading-relaxed" aria-live="polite">
              {items.length === 0 && (
                <div className="space-y-4">
                  <div className="rounded-md border border-line bg-canvas p-3.5">
                    <p className="font-medium text-ink">{t('assistant.hello', { name: profile.name.split(' ')[0] })}</p>
                    <ul className="mt-2 space-y-1 text-[13px] text-ink-2">
                      <li>• {t('assistant.can1')}</li>
                      <li>• {t('assistant.can2')}</li>
                      <li>• {t('assistant.can3')}</li>
                    </ul>
                    <p className="mt-2 text-[12px] text-ink-3">{t('assistant.readOnly')}</p>
                  </div>
                  <div>
                    <p className="mb-2 text-[12px] font-medium text-ink-3">{t('assistant.try')}</p>
                    <div className="flex flex-col gap-2">
                      {suggestions.map((s) => (
                        <button key={s} onClick={() => send(s)} className="rounded-md border border-line px-3 py-2 text-start text-[13.5px] text-ink hover:border-brand hover:bg-brand-50">
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {items.map((it) => (
                <Message key={it.id} item={it} onNav={() => window.matchMedia('(max-width: 639px)').matches && close()} />
              ))}
              {busy && (
                <p className="flex items-center gap-2 text-[12.5px] text-ink-3">
                  <Loader2 className="size-3.5 animate-spin" />
                  {working ? t(`assistant.tool.${working}`) : t('assistant.thinking')}
                </p>
              )}
            </div>

            <form onSubmit={submit} className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={q}
                  maxLength={2000}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      send(q)
                    }
                  }}
                  placeholder={t('assistant.placeholder')}
                  aria-label={t('assistant.placeholder')}
                  className="max-h-32 min-h-[42px] flex-1 resize-none rounded-md border border-line-strong bg-surface px-3 py-2.5 text-[14px] text-ink outline-none placeholder:text-ink-3 focus:border-brand focus:ring-2 focus:ring-brand/30"
                />
                {busy ? (
                  <Button type="button" variant="secondary" className="h-[42px]" onClick={stopAssistant} aria-label={t('assistant.stop')}>
                    <Square className="size-4" />
                  </Button>
                ) : (
                  <Button type="submit" variant="brand" className="h-[42px]" disabled={!q.trim()} aria-label={t('assistant.send')}>
                    <SendHorizontal className="size-4 rtl:rotate-180" />
                  </Button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-ink-3">{t(mode === 'free' ? 'assistant.freeNote' : 'assistant.disclaimer')}</p>
            </form>
          </section>
        </>
      )}
    </>
  )
}

function Message({ item, onNav }: { item: ChatItem; onNav: () => void }) {
  const { t } = useI18n()
  if (item.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-lg rounded-ee-sm bg-forest px-3 py-2 text-white">{item.text}</p>
      </div>
    )
  }
  return (
    <div className="max-w-[95%] text-ink">
      {item.text && <Markdown text={item.text} onNav={onNav} />}
      {item.error && (
        <p className={cn('mt-1 rounded-sm px-2.5 py-1.5 text-[13px]', item.error === 'stopped' ? 'bg-canvas text-ink-2' : 'bg-crit-50 text-crit')}>
          {t(`assistant.err.${['not_configured', 'not_deployed', 'rate_limited', 'overloaded', 'refusal', 'too_long', 'stopped', 'unauthenticated', 'inactive'].includes(item.error) ? item.error : 'failed'}`)}
        </p>
      )}
      {!!item.tools?.length && (
        <p className="mt-1.5 flex flex-wrap gap-1">
          {item.tools.map((x) => (
            <span key={x} className="chip bg-canvas text-ink-3">{t(`assistant.used.${x}`)}</span>
          ))}
        </p>
      )}
    </div>
  )
}
