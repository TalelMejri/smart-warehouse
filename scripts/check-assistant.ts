/**
 * Checks the AI assistant configuration without spending tokens:
 *   npm run assistant:check
 * Reads ANTHROPIC_API_KEY / ASSISTANT_MODEL from the environment or .env.local (same as `npm run dev`),
 * then asks the Models API whether the key is valid and the model is available to it.
 */
import Anthropic from '@anthropic-ai/sdk'
import { loadEnv } from 'vite'

const env = { ...process.env, ...loadEnv('development', process.cwd(), '') }
const key = env.ANTHROPIC_API_KEY?.trim()
const model = env.ASSISTANT_MODEL || 'claude-opus-5-5'

function fail(msg: string): never {
  console.error(`\n✖ ${msg}\n`)
  process.exit(1)
}

if (!key) fail('ANTHROPIC_API_KEY is missing. Create .env.local in the project folder with:\n  ANTHROPIC_API_KEY=sk-ant-...\nthen run this check again.')
if (!key.startsWith('sk-ant-')) fail('ANTHROPIC_API_KEY does not look like an Anthropic API key (it starts with "sk-ant-"). Copy it again from console.anthropic.com → API keys.')

const client = new Anthropic({ apiKey: key })
try {
  const m = await client.models.retrieve(model)
  console.log(`\n✔ API key accepted (…${key.slice(-4)}).`)
  console.log(`✔ Model available: ${m.display_name} (${m.id}).`)
  console.log('\nThe assistant is ready. Restart `npm run dev` if it was running, then ask it a question in the app.\n')
} catch (e) {
  if (e instanceof Anthropic.AuthenticationError) fail('The API key was refused (invalid or deleted). Create a new key at console.anthropic.com → API keys.')
  if (e instanceof Anthropic.PermissionDeniedError) fail('The key has no access. Check the workspace of the key and that billing is set up (console.anthropic.com → Billing).')
  if (e instanceof Anthropic.NotFoundError) fail(`Model "${model}" is not available to this key. Remove ASSISTANT_MODEL or set it to a model listed in the Console.`)
  if (e instanceof Anthropic.RateLimitError) fail('Rate limited. Wait a minute and try again.')
  if (e instanceof Anthropic.APIConnectionError) fail('No connection to api.anthropic.com. Check the internet connection / proxy.')
  if (e instanceof Anthropic.APIError) fail(`Anthropic API error ${e.status}: ${e.message}`)
  throw e
}
