import { chatErrorMessage } from '../../../../src/engine/chat/utils/chat-error-message'
import { sendConfigChat, type ConfigChatResult } from '../../../../src/engine/chat/services/config-chat-client'
import { jsonResponse } from '../../../test-utils'

const body = { componentType: 'datepicker', request: 'block weekends', currentConfig: { inline: true } }

/** A fetch that answers once with the given response. */
const answering = (response: Response) => vi.fn<typeof fetch>().mockResolvedValue(response)

/** A fetch that never answers until its signal aborts. */
const hanging = () =>
  vi.fn<typeof fetch>(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
      }),
  )

const send = (fetchImpl: typeof fetch, options: Partial<Parameters<typeof sendConfigChat>[0]> = {}) =>
  sendConfigChat({ endpoint: '/api/ai-config', body, fetchImpl, ...options })

const asError = (result: ConfigChatResult) => {
  if (result.kind !== 'error') throw new Error(`Expected an error, got ${result.kind}`)
  return result
}

describe('sendConfigChat', () => {
  it('posts the contract body as JSON with same-origin cookies', async () => {
    const fetchImpl = answering(jsonResponse(200, { config: {}, summary: 'ok' }))
    await send(fetchImpl, { headers: { Authorization: 'Bearer t' } })

    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('/api/ai-config')
    expect(init?.method).toBe('POST')
    expect(init?.credentials).toBe('same-origin')
    expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json', Authorization: 'Bearer t' })
    expect(JSON.parse(init?.body as string)).toEqual(body)
  })

  it('calls a headers function before each request', async () => {
    const fetchImpl = answering(jsonResponse(200, { config: {}, summary: 'ok' }))
    await send(fetchImpl, { headers: async () => ({ Authorization: 'Bearer fresh' }) })
    expect(fetchImpl.mock.calls[0][1]?.headers).toMatchObject({ Authorization: 'Bearer fresh' })
  })

  it('returns a config with its summary', async () => {
    const result = await send(answering(jsonResponse(200, { config: { monthsShown: 2 }, summary: 'Two months.' })))
    expect(result).toEqual({ kind: 'config', config: { monthsShown: 2 }, summary: 'Two months.' })
  })

  it('returns "not supported" with its message', async () => {
    const result = await send(answering(jsonResponse(200, { notSupported: true, message: 'No wheels.' })))
    expect(result).toEqual({ kind: 'not-supported', message: 'No wheels.' })
  })

  it.each([
    ['a non-object body', [1, 2]],
    ['a config that is not an object', { config: 'x', summary: 's' }],
    ['a missing summary', { config: {} }],
    ['notSupported without a message', { notSupported: true }],
  ])('treats a 200 with %s as unreadable', async (_name, json) => {
    expect(asError(await send(answering(jsonResponse(200, json)))).reason).toBe('unreadable')
  })

  it('treats a 200 that is not JSON as unreadable', async () => {
    expect(asError(await send(answering(new Response('<html>', { status: 200 })))).reason).toBe('unreadable')
  })

  it.each([
    [400, 'bad-request'],
    [401, 'sign-in'],
    [403, 'forbidden'],
    [422, 'rejected'],
    [502, 'unavailable'],
    [504, 'timeout'],
    [500, 'unexpected'],
  ])('maps status %i to %s', async (status, reason) => {
    const result = asError(await send(answering(jsonResponse(status, { detail: 'Server says.' }))))
    expect(result).toMatchObject({ reason, status, detail: 'Server says.' })
  })

  it('keeps the errors list of a 400', async () => {
    const problem = {
      detail: 'The current settings are not valid.',
      errors: [{ path: 'monthsShown', message: 'must be from 1 to 4.' }, { bad: true }],
    }
    const result = asError(await send(answering(jsonResponse(400, problem))))
    expect(result.issues).toEqual([{ path: 'monthsShown', message: 'must be from 1 to 4.' }])
  })

  it('copes with an error status that has no body', async () => {
    const result = asError(await send(answering(new Response(null, { status: 502 }))))
    expect(result).toEqual({ kind: 'error', reason: 'unavailable', status: 502 })
  })

  it('reports a network failure', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'))
    expect(asError(await send(fetchImpl)).reason).toBe('network')
  })

  it('gives up after timeoutMs', async () => {
    vi.useFakeTimers()
    const pending = send(hanging(), { timeoutMs: 1000 })
    await vi.advanceTimersByTimeAsync(1000)
    expect(asError(await pending).reason).toBe('timeout')
  })

  it('returns cancelled when the caller aborts', async () => {
    const controller = new AbortController()
    const pending = send(hanging(), { signal: controller.signal })
    controller.abort()
    expect(await pending).toEqual({ kind: 'cancelled' })
  })

  it('does not call fetch when already aborted', async () => {
    const fetchImpl = hanging()
    const controller = new AbortController()
    controller.abort()
    expect(await send(fetchImpl, { signal: controller.signal })).toEqual({ kind: 'cancelled' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

describe('chatErrorMessage', () => {
  it('uses the server detail and issues for a 400', () => {
    expect(
      chatErrorMessage({
        kind: 'error',
        reason: 'bad-request',
        status: 400,
        detail: 'Fix them first.',
        issues: [{ path: 'monthsShown', message: 'must be from 1 to 4.' }],
      }),
    ).toEqual({ message: 'Fix them first.', details: ['"monthsShown" must be from 1 to 4.'] })
  })

  // The server's detail says nearly the same as the fixed wording, so showing both doubles the message.
  it('uses fixed wording alone, without the server detail, otherwise', () => {
    expect(chatErrorMessage({ kind: 'error', reason: 'unavailable', status: 502, detail: 'Could not be reached.' })).toEqual({
      message: 'The assistant could not be reached. If this keeps happening, ask whoever looks after this site to check its setup.',
      details: [],
    })
    expect(chatErrorMessage({ kind: 'error', reason: 'timeout', status: 504, detail: 'Did not answer in time.' }).details).toEqual([])
  })

  it('shows the server detail under an unexpected status', () => {
    expect(chatErrorMessage({ kind: 'error', reason: 'unexpected', status: 500, detail: 'Database down.' })).toEqual({
      message: 'Something went wrong (HTTP 500). Try again.',
      details: ['Database down.'],
    })
  })

  it('names the status of an unexpected error', () => {
    expect(chatErrorMessage({ kind: 'error', reason: 'unexpected', status: 500 }).message).toBe(
      'Something went wrong (HTTP 500). Try again.',
    )
  })

  it('has its own message for every reason', () => {
    const reasons = ['sign-in', 'forbidden', 'rejected', 'unavailable', 'timeout', 'network', 'unreadable'] as const
    const messages = reasons.map((reason) => chatErrorMessage({ kind: 'error', reason }).message)
    expect(new Set(messages).size).toBe(reasons.length)
  })
})
