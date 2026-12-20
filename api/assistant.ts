/**
 * Vercel Function: POST /api/assistant — the AI assistant (see server/assistant.ts).
 * Set ANTHROPIC_API_KEY in Vercel → Project → Settings → Environment Variables.
 */
import { handleAssistant } from '../server/assistant.js'

// Time limit: vercel.json → functions → api/assistant.ts → maxDuration (60 s).

export async function POST(request: Request): Promise<Response> {
  return handleAssistant(request, process.env)
}
