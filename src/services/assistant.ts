/**
 * Assistant conversation: sends the history to /api/assistant (which holds the API key), streams the reply,
 * runs the requested read-only tools in the browser and sends their results back, until the answer is complete.
 * The history is kept unchanged (append-only) as the API requires, including thinking blocks.
 */
import { create } from 'zustand'
import type Anthropic from '@anthropic-ai/sdk'
import { auth } from './firebase'
import { runTool } from './assistantTools'
import { localAnswer } from './localAssistant'
import { useLocaleStore } from '@/i18n'
import { warehouse } from '@/stores/warehouse'

type Param = Anthropic.Beta.BetaMessageParam
type Block = Anthropic.Beta.BetaContentBlock

export interface ChatItem {
  id: number
  role: 'user' | 'assistant'
  text: string
  /** Tools used to answer (shown as small chips). */
  tools?: string[]
  error?: string
}

/**
 * free = built-in assistant (no API key, no cost); ai = Claude through /api/assistant.
 * Default "auto": try the AI once; if the server has no key (or is unreachable), switch to free for the session.
 * VITE_ASSISTANT_MODE=free never calls the server.
 */
export type AssistantMode = 'auto' | 'free' | 'ai'

interface AssistantState {
  mode: AssistantMode
  open: boolean
  busy: boolean
  /** Name of the tool being run (progress line). */
  working: string | null
  items: ChatItem[]
  history: Param[]
  setOpen: (v: boolean) => void
  reset: () => void
}

export const useAssistant = create<AssistantState>((set) => ({
  mode: import.meta.env.VITE_ASSISTANT_MODE === 'free' ? 'free' : 'auto',
  open: false,
  busy: false,
  working: null,
  items: [],
  history: [],
  setOpen: (open) => set({ open }),
  reset: () => set({ items: [], history: [], busy: false, working: null }),
}))

let nextId = 1
const MAX_ROUNDS = 6
let controller: AbortController | null = null

export function stopAssistant() {
  controller?.abort()
}

function update(id: number, patch: Partial<ChatItem>) {
  useAssistant.setState((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
}

/** One request: streams text into the item, resolves with the final assistant message. */
async function turn(history: Param[], itemId: number, prefix: string, signal: AbortSignal) {
  const token = await auth.currentUser?.getIdToken()
  const res = await fetch('api/assistant', {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token ?? ''}` },
    body: JSON.stringify({ messages: history, locale: useLocaleStore.getState().locale, page: typeof location === 'undefined' ? '' : location.hash.slice(1, 120), today: warehouse.api.today }),
  })
  // Static hosting (no server function) answers with a 404 page or the app's HTML: not an assistant stream.
  if (res.ok && !res.headers.get('content-type')?.includes('event-stream')) throw new Error('not_deployed')
  if (!res.ok || !res.body) {
    const code = ((await res.json().catch(() => ({}))) as { error?: string }).error
    throw new Error(code || ([404, 405].includes(res.status) ? 'not_deployed' : 'failed'))
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let text = prefix
  type Final = { content: Block[]; stop_reason: string | null }
  let final = null as Final | null
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let i: number
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, i).replace(/^data: /, '')
      buf = buf.slice(i + 2)
      if (!line) continue
      const ev = JSON.parse(line) as { type: string; text?: string; message?: Final; error?: string }
      if (ev.type === 'text') {
        text += ev.text
        update(itemId, { text })
      } else if (ev.type === 'message') final = ev.message ?? null
      else if (ev.type === 'error') throw new Error(ev.error || 'failed')
    }
  }
  if (!final) throw new Error('failed')
  return { final: final as Final, text }
}

export async function ask(question: string) {
  const q = question.trim().slice(0, 2000)
  const st = useAssistant.getState()
  if (!q || st.busy) return
  const userItem: ChatItem = { id: nextId++, role: 'user', text: q }
  const reply: ChatItem = { id: nextId++, role: 'assistant', text: '', tools: [] }
  if (st.mode === 'free') {
    const a = localAnswer(q, useLocaleStore.getState().locale)
    useAssistant.setState({ items: [...st.items, userItem, { ...reply, text: a.text, tools: a.tools }] })
    return
  }
  const history: Param[] = [...st.history, { role: 'user', content: q }]
  useAssistant.setState({ busy: true, working: null, items: [...st.items, userItem, reply], history })
  controller = new AbortController()
  let text = ''
  const used: string[] = []
  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const { final, text: t } = await turn(history, reply.id, text, controller.signal)
      text = t
      history.push({ role: 'assistant', content: final.content as Anthropic.Beta.BetaContentBlockParam[] })
      if (final.stop_reason === 'refusal') throw new Error('refusal')
      const calls = final.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use')
      if (final.stop_reason !== 'tool_use' || !calls.length) break
      if (round === MAX_ROUNDS - 1) throw new Error('too_long')
      // All results of one turn go back in a single user message.
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = calls.map((c) => {
        useAssistant.setState({ working: c.name })
        if (!used.includes(c.name)) used.push(c.name)
        const r = runTool(c.name, c.input)
        return { type: 'tool_result', tool_use_id: c.id, content: r.content, ...(r.is_error ? { is_error: true } : {}) }
      })
      update(reply.id, { tools: [...used] })
      history.push({ role: 'user', content: results })
      if (text && !text.endsWith('\n')) text += '\n\n'
    }
    useAssistant.setState({ history, mode: 'ai' })
  } catch (e) {
    const code = (e as Error).name === 'AbortError' ? 'stopped' : (e as Error).message
    // No key on the server, no server function, no network, or the AI is busy: the free assistant answers.
    const toFree = ['not_configured', 'not_deployed'].includes(code) || e instanceof TypeError
    if (toFree || code === 'rate_limited' || code === 'overloaded') {
      const a = localAnswer(q, useLocaleStore.getState().locale)
      update(reply.id, { text: a.text, tools: a.tools, error: undefined })
      useAssistant.setState({ history: st.history, ...(toFree ? { mode: 'free' as const } : {}) })
      return
    }
    update(reply.id, { error: code })
    // Keep the conversation valid for the next question: drop this exchange from the history.
    useAssistant.setState({ history: st.history })
  } finally {
    controller = null
    useAssistant.setState({ busy: false, working: null })
  }
}
