import type { ConfigChatProblem, ConfigChatResponse, DatePickerConfig } from 'ai-react-date-picker'
import { SCRIPTED_EXAMPLES, type ScriptedExample } from '../constants/scripted-examples'

/** How long the scripted chat "thinks", so the busy state and Cancel show as they do with a real server. */
export const SCRIPTED_DELAY_MS = 600

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, '')

export function findScriptedExample(request: string): ScriptedExample | undefined {
  const wanted = normalise(request)
  return SCRIPTED_EXAMPLES.find((example) => normalise(example.request) === wanted)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The config after an example's change, as the model would return it. */
export function applyScriptedChange(
  currentConfig: Record<string, unknown>,
  example: Extract<ScriptedExample, { summary: string }>,
): Record<string, unknown> {
  const config: Record<string, unknown> = { ...currentConfig }
  for (const key of example.remove ?? []) delete config[key]
  for (const [key, value] of Object.entries(example.set ?? {})) {
    const existing = config[key]
    config[key] = isObject(existing) && isObject(value) ? { ...existing, ...value } : value
  }
  return config
}

const examplesList = () =>
  SCRIPTED_EXAMPLES.filter((example) => 'summary' in example)
    .map((example) => `"${example.request}"`)
    .join(', ')

/**
 * The scripted answer to one chat request body, following the chat contract in docs/design.md.
 * A request that isn't an example gets a "not supported" answer that lists the examples.
 */
export function answerScripted(body: unknown): { status: number; json: ConfigChatResponse | ConfigChatProblem } {
  if (!isObject(body) || typeof body.request !== 'string' || !isObject(body.currentConfig)) {
    return { status: 400, json: { title: 'Bad request', detail: 'The request is not a chat contract request.', status: 400 } }
  }

  const example = findScriptedExample(body.request)
  if (example === undefined) {
    return {
      status: 200,
      json: {
        notSupported: true,
        message: `This demo has no AI model, so it only answers its examples: ${examplesList()}. To ask anything, run it with your own server.`,
      },
    }
  }
  if ('notSupported' in example) return { status: 200, json: { notSupported: true, message: example.notSupported } }

  // `version` is not the model's to change: a backend takes it out before the model sees the config.
  const { version: _version, ...currentConfig } = body.currentConfig
  return {
    status: 200,
    json: { config: applyScriptedChange(currentConfig, example) as DatePickerConfig, summary: example.summary },
  }
}

function wait(ms: number, signal: AbortSignal | null | undefined) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'))
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })
}

/**
 * A `fetch` that answers POSTs to the chat endpoint with `answerScripted` and passes
 * everything else to `realFetch`. Nothing reaches a server or a model.
 */
export function createScriptedFetch(endpoint: string, realFetch: typeof fetch, delayMs = SCRIPTED_DELAY_MS): typeof fetch {
  const endpointUrl = new URL(endpoint, location.href).href

  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    if (new URL(url, location.href).href !== endpointUrl || method !== 'POST') return realFetch(input, init)

    await wait(delayMs, init?.signal)
    let body: unknown
    try {
      body = JSON.parse(typeof init?.body === 'string' ? init.body : '')
    } catch {
      body = undefined
    }
    const { status, json } = answerScripted(body)
    return new Response(JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } })
  }
}

/** For the site build only (main.tsx): answer the chat endpoint from the scripted examples. */
export function installScriptedChat(endpoint: string) {
  window.fetch = createScriptedFetch(endpoint, window.fetch.bind(window))
}
