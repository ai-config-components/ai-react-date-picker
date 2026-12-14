import type { DatePickerConfig } from 'ai-react-date-picker'
import { DEFAULT_CONFIG } from '@package-src/adapters/react-datepicker/config/default-config'
import { validateDatePickerConfig } from '@package-src/adapters/react-datepicker/config/validate-datepicker-config'
import { MAX_REQUEST_LENGTH } from '@package-src/engine/chat-contract/chat-contract'
import { sendConfigChat } from '@package-src/engine/chat/services/config-chat-client'
import { SCRIPTED_EXAMPLES } from '../../src/constants/scripted-examples'
import {
  answerScripted,
  applyScriptedChange,
  createScriptedFetch,
  findScriptedExample,
} from '../../src/utils/scripted-chat'

const ENDPOINT = '/api/ai-config'
const changes = SCRIPTED_EXAMPLES.filter((example) => 'summary' in example)
const requestBody = (request: string, currentConfig: unknown = DEFAULT_CONFIG) => ({
  componentType: 'datepicker',
  request,
  currentConfig,
})

/** The config an answer would preview, after the browser's own validation. */
function validated(config: unknown) {
  const result = validateDatePickerConfig(config)
  if (!result.valid) throw new Error(result.errors.map((issue) => `${issue.path} ${issue.message}`).join('; '))
  return result.config
}

describe('scripted examples', () => {
  it('are distinct requests that fit the request box', () => {
    const requests = SCRIPTED_EXAMPLES.map((example) => example.request.toLowerCase())
    expect(new Set(requests).size).toBe(requests.length)
    for (const request of requests) expect(request.length).toBeLessThanOrEqual(MAX_REQUEST_LENGTH)
  })

  it.each(changes.map((example) => [example.request, example] as const))(
    '"%s" gives a valid config from the starting config',
    (_request, example) => {
      expect(() => validated(applyScriptedChange({ ...DEFAULT_CONFIG }, example))).not.toThrow()
    },
  )

  it('give a valid config after any other example', () => {
    for (const first of changes) {
      const afterFirst = validated(applyScriptedChange({ ...DEFAULT_CONFIG }, first))
      for (const second of changes) {
        expect(() => validated(applyScriptedChange({ ...afterFirst }, second)), `${first.request}, then ${second.request}`).not.toThrow()
      }
    }
  })
})

describe('answerScripted', () => {
  it('answers an example with the changed config and its summary, ignoring case and a full stop', () => {
    const { status, json } = answerScripted(requestBody('  Show TWO months. '))
    expect(status).toBe(200)
    expect(json).toEqual({
      config: { ...DEFAULT_CONFIG, monthsShown: 2 },
      summary: 'Two months are shown side by side.',
    })
  })

  it('merges a theme change into the current theme', () => {
    const { json } = answerScripted(requestBody('make it green'))
    expect((json as { config: DatePickerConfig }).config.theme).toEqual({ accentColor: '#1a7f37', borderRadius: 8 })
  })

  it('leaves out the settings version, as a backend does', () => {
    const { json } = answerScripted(requestBody('show week numbers', { version: 1, inline: true }))
    expect(json).toEqual({ config: { inline: true, showWeekNumbers: true }, summary: 'Week numbers are shown.' })
  })

  it('answers "not supported" for its not-supported example', () => {
    expect(answerScripted(requestBody('show a scrolling wheel')).json).toEqual({
      notSupported: true,
      message: 'This date picker cannot show a scrolling wheel.',
    })
  })

  it('answers anything else with "not supported", listing the examples', () => {
    const { status, json } = answerScripted(requestBody('block all public holidays in Victoria'))
    expect(status).toBe(200)
    expect(json).toMatchObject({ notSupported: true, message: expect.stringContaining('"show two months"') })
    expect(findScriptedExample('block all public holidays in Victoria')).toBeUndefined()
  })

  it('answers 400 to a body that is not a chat request', () => {
    expect(answerScripted({ request: 'show two months' }).status).toBe(400)
  })
})

describe('createScriptedFetch', () => {
  it('answers the chat endpoint in the chat contract, as the real client reads it', async () => {
    const realFetch = vi.fn<typeof fetch>()
    const result = await sendConfigChat({
      endpoint: ENDPOINT,
      body: requestBody('show two months'),
      fetchImpl: createScriptedFetch(ENDPOINT, realFetch, 0),
    })
    expect(result).toEqual({
      kind: 'config',
      config: { ...DEFAULT_CONFIG, monthsShown: 2 },
      summary: 'Two months are shown side by side.',
    })
    expect(realFetch).not.toHaveBeenCalled()
  })

  it('passes every other request to the real fetch', async () => {
    const realFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response('ok'))
    const scripted = createScriptedFetch(ENDPOINT, realFetch, 0)
    await scripted('/favicon.svg')
    await scripted(ENDPOINT, { method: 'GET' })
    expect(realFetch).toHaveBeenCalledTimes(2)
  })

  it('stops when the request is cancelled', async () => {
    const controller = new AbortController()
    const pending = sendConfigChat({
      endpoint: ENDPOINT,
      body: requestBody('show two months'),
      signal: controller.signal,
      fetchImpl: createScriptedFetch(ENDPOINT, vi.fn<typeof fetch>(), 10_000),
    })
    controller.abort()
    expect(await pending).toEqual({ kind: 'cancelled' })
  })
})
