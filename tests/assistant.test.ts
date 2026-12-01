import { afterEach, describe, expect, it, vi } from 'vitest'
import { runTool } from '@/services/assistantTools'
import { handleAssistant, TOOLS } from '../server/assistant'
import { ask, useAssistant } from '@/services/assistant'
import { useSession } from '@/services/session'

const parse = (r: { content: string }) => JSON.parse(r.content)

describe('assistant tools (read-only, run in the browser)', () => {
  it('finds stock and explains why a lot cannot leave', () => {
    const found = parse(runTool('search_stock', { query: 'LOT-006' }))
    expect(found.lots_on_hand[0].lot).toBe('LOT-006')
    expect(found.lots_on_hand[0].location).toBe('RM-Z02-S02-P1')
    const lot = parse(runTool('get_lot', { lot_id: 'lot-019' }))
    expect(lot.can_dispatch).toContain('PENDING_QC')
    expect(lot.last_events.length).toBeGreaterThan(0)
  })
  it('reads the count plan and the risk explanation', () => {
    const plan = parse(runTool('count_plan', {}))
    expect(plan.to_count.length).toBeGreaterThan(0)
    const risk = parse(runTool('explain_risk', { lot_id: plan.to_count[0].lot }))
    expect(risk.factors).toHaveLength(5)
  })
  it('keeps KPIs for supervisors and rejects bad input', () => {
    useSession.setState({ profile: null })
    expect(runTool('performance_kpis', { days: 90 }).is_error).toBe(true)
    useSession.setState({ profile: { uid: 'u', name: 'S', email: 's@x', role: 'SUPERVISOR', code: 'SUP-01', active: true, createdAt: '', createdBy: null } })
    expect(parse(runTool('performance_kpis', { days: 90 })).record_accuracy.counted).toBeGreaterThan(0)
    expect(runTool('nope', {}).is_error).toBe(true)
    expect(runTool('search_stock', 'x').is_error).toBe(true)
    expect(runTool('search_stock', {}).is_error).toBe(true)
  })
  it('every server tool has a browser implementation', () => {
    for (const tool of TOOLS) expect(runTool(tool.name, { query: 'x', lot_id: 'LOT-006', days: 30 }).content).not.toMatch(/^Unknown tool/)
  })
})

describe('assistant endpoint security', () => {
  const req = (init: RequestInit = {}) => new Request('http://x/api/assistant', { method: 'POST', body: '{}', ...init })
  it('refuses other methods, a missing key and anonymous callers', async () => {
    expect((await handleAssistant(req({ method: 'GET', body: undefined }), { ANTHROPIC_API_KEY: 'k' })).status).toBe(405)
    expect((await handleAssistant(req(), {})).status).toBe(503)
    expect((await handleAssistant(req(), { ANTHROPIC_API_KEY: 'k' })).status).toBe(401)
    expect((await handleAssistant(req({ headers: { authorization: 'Bearer not-a-jwt' } }), { ANTHROPIC_API_KEY: 'k' })).status).toBe(401)
  })
})

describe('assistant conversation loop', () => {
  afterEach(() => vi.unstubAllGlobals())
  const sse = (...events: unknown[]) =>
    new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } })

  it('runs the requested tool locally, sends the result back and shows the streamed answer', async () => {
    const bodies: { messages: { role: string; content: unknown }[] }[] = []
    const replies = [
      sse({ type: 'message', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'search_stock', input: { query: 'LOT-006' } }] } }),
      sse({ type: 'text', text: 'LOT-006 is at ' }, { type: 'text', text: '**RM-Z02-S02-P1**.' }, { type: 'message', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'LOT-006 is at **RM-Z02-S02-P1**.' }] } }),
    ]
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)))
      return replies.shift()!
    }))
    useAssistant.setState({ mode: 'auto' })
    useAssistant.getState().reset()
    await ask('Where is LOT-006?')
    const st = useAssistant.getState()
    expect(st.items.at(-1)!.text).toContain('RM-Z02-S02-P1')
    expect(st.items.at(-1)!.tools).toEqual(['search_stock'])
    // Second request carries the tool result, in one user message, after the unchanged assistant turn.
    const second = bodies[1].messages
    expect(second.map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
    const result = (second[2].content as { type: string; tool_use_id: string; content: string }[])[0]
    expect(result.type).toBe('tool_result')
    expect(result.tool_use_id).toBe('t1')
    expect(JSON.parse(result.content).lots_on_hand[0].lot).toBe('LOT-006')
    expect(st.history).toHaveLength(4)
  })

  it('switches to the free built-in assistant when the server has no API key', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ error: 'not_configured' }), { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    useAssistant.setState({ mode: 'auto' })
    useAssistant.getState().reset()
    await ask('Where is LOT-006?')
    let st = useAssistant.getState()
    expect(st.mode).toBe('free')
    expect(st.items.at(-1)!.error).toBeUndefined()
    expect(st.items.at(-1)!.text).toContain('RM-Z02-S02-P1')
    // Next questions are answered locally, without calling the server again.
    await ask('What do I have to count today?')
    st = useAssistant.getState()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(st.items.at(-1)!.tools).toContain('count_plan')
  })
})
