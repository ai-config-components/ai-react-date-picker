import {
  isNotSupported,
  type ConfigChatProblem,
  type ConfigChatProblemIssue,
  type ConfigChatRequest,
  type ConfigChatResponse,
} from '../../chat-contract/chat-contract'

/** Extra request headers, for example a bearer token. A function is called before every request. */
export type ConfigChatHeaders = Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>)

/** How long the browser waits for an answer before giving up, unless `timeoutMs` says otherwise. */
export const DEFAULT_CHAT_TIMEOUT_MS = 60_000

export type SendConfigChatOptions = {
  endpoint: string
  body: ConfigChatRequest<unknown>
  headers?: ConfigChatHeaders
  timeoutMs?: number
  /** Aborting it cancels the request; the result is then `{ kind: 'cancelled' }`. */
  signal?: AbortSignal
  /** For tests; defaults to the global `fetch`. */
  fetchImpl?: typeof fetch
}

/** Why a chat request failed. Each one has its own message (`chatErrorMessage`). */
export type ChatErrorReason =
  | 'bad-request' // 400
  | 'sign-in' // 401
  | 'forbidden' // 403
  | 'rejected' // 422
  | 'unavailable' // 502
  | 'timeout' // 504, or no answer within timeoutMs
  | 'network' // fetch failed: offline, DNS, CORS
  | 'unreadable' // 200 with a body that is not a contract response
  | 'unexpected' // any other status

export type ConfigChatResult =
  /** The server's config, not yet validated in the browser. */
  | { kind: 'config'; config: unknown; summary: string }
  | { kind: 'not-supported'; message: string }
  | { kind: 'error'; reason: ChatErrorReason; status?: number; detail?: string; issues?: ConfigChatProblemIssue[] }
  /** The caller aborted (a newer request, unmount, Cancel). Show nothing. */
  | { kind: 'cancelled' }

const REASON_BY_STATUS: Record<number, ChatErrorReason> = {
  400: 'bad-request',
  401: 'sign-in',
  403: 'forbidden',
  422: 'rejected',
  502: 'unavailable',
  504: 'timeout',
}

/**
 * Posts one chat request (docs/design.md "Chat contract") and sorts the answer
 * into a result. Never throws: every failure, including a network error or a
 * timeout, comes back as `{ kind: 'error' }`. Same-origin cookies are sent.
 */
export async function sendConfigChat({
  endpoint,
  body,
  headers,
  timeoutMs = DEFAULT_CHAT_TIMEOUT_MS,
  signal,
  fetchImpl = fetch,
}: SendConfigChatOptions): Promise<ConfigChatResult> {
  if (signal?.aborted) return { kind: 'cancelled' }

  // One controller for both the caller's cancel and our timeout, so we can tell them apart.
  const controller = new AbortController()
  let timedOut = false
  const onCallerAbort = () => controller.abort()
  signal?.addEventListener('abort', onCallerAbort)
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    const extraHeaders = typeof headers === 'function' ? await headers() : (headers ?? {})
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { ...extraHeaders, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    const json = await readJson(response)
    return response.ok ? toSuccessResult(json) : toErrorResult(response.status, json)
  } catch {
    if (timedOut) return { kind: 'error', reason: 'timeout' }
    if (signal?.aborted) return { kind: 'cancelled' }
    return { kind: 'error', reason: 'network' }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onCallerAbort)
  }
}

/** The body as JSON, or undefined when it is empty or not JSON. Abort errors still throw. */
async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toSuccessResult(json: unknown): ConfigChatResult {
  if (!isObject(json)) return { kind: 'error', reason: 'unreadable' }

  const response = json as ConfigChatResponse<unknown>
  if (isNotSupported(response)) {
    return typeof response.message === 'string'
      ? { kind: 'not-supported', message: response.message }
      : { kind: 'error', reason: 'unreadable' }
  }

  if ('config' in response && isObject(response.config) && typeof response.summary === 'string') {
    return { kind: 'config', config: response.config, summary: response.summary }
  }
  return { kind: 'error', reason: 'unreadable' }
}

function toErrorResult(status: number, json: unknown): ConfigChatResult {
  const problem: ConfigChatProblem = isObject(json) ? json : {}
  const detail = typeof problem.detail === 'string' && problem.detail.trim() ? problem.detail : undefined
  const issues = Array.isArray(problem.errors)
    ? problem.errors.filter(
        (issue): issue is ConfigChatProblemIssue =>
          isObject(issue) && typeof issue.path === 'string' && typeof issue.message === 'string',
      )
    : []

  return {
    kind: 'error',
    reason: REASON_BY_STATUS[status] ?? 'unexpected',
    status,
    ...(detail ? { detail } : {}),
    ...(issues.length > 0 ? { issues } : {}),
  }
}
