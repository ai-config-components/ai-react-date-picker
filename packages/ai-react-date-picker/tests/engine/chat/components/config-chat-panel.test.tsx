import { screen } from '@testing-library/react'
import { createConfigValidator } from '../../../../src/engine/validation/create-config-validator'
import { ConfigChatPanel } from '../../../../src/engine/chat/components/config-chat-panel'
import { useConfigChat } from '../../../../src/engine/chat/hooks/use-config-chat'
import { askChat, jsonResponse, lastRequestBody, mockFetch, renderWithUser } from '../../../test-utils'

type TestConfig = { size?: number }

const validate = createConfigValidator<TestConfig>({
  type: 'object',
  additionalProperties: false,
  properties: { size: { type: 'integer', minimum: 1, maximum: 4 } },
})

type HarnessProps = {
  savedConfig: TestConfig
  onSave: (config: TestConfig, newVersions: unknown[]) => void
}

/** The hook and the panel together, showing the config the picker would show. */
function Harness({ savedConfig, onSave }: HarnessProps) {
  const chat = useConfigChat({ componentType: 'test', endpoint: '/api/ai-config', savedConfig, validate, onSave })
  return (
    <>
      <output aria-label="Shown config">{JSON.stringify(chat.shownConfig)}</output>
      <ConfigChatPanel
        entries={chat.entries}
        busy={chat.busy}
        hasPreview={chat.hasPreview}
        onSend={chat.send}
        onCancel={chat.cancel}
        onKeep={chat.keep}
        onDiscard={chat.discard}
      />
    </>
  )
}

type RequestBody = { request: string; currentConfig: TestConfig }

const shown = () => screen.getByLabelText('Shown config').textContent
const requestBox = () => screen.getByLabelText('Ask for a change')

function setup(savedConfig: TestConfig = { size: 1 }) {
  const fetchMock = mockFetch()
  const onSave = vi.fn()
  const view = renderWithUser(<Harness savedConfig={savedConfig} onSave={onSave} />)
  return { fetchMock, onSave, ...view }
}

describe('config chat (hook and panel)', () => {
  it('posts the request with the current config, previews the answer and keeps it', async () => {
    const { user, fetchMock, onSave } = setup()
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { size: 2 }, summary: 'Size is 2.' }))

    await askChat(user, '  make it 2  ')
    expect(lastRequestBody(fetchMock)).toEqual({ componentType: 'test', request: 'make it 2', currentConfig: { size: 1 } })
    expect(await screen.findByText('Size is 2.')).toBeInTheDocument()
    expect(shown()).toBe('{"size":2}')
    expect(onSave).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Keep' }))
    expect(onSave).toHaveBeenCalledWith({ size: 2 }, expect.any(Array))
    expect(shown()).toBe('{"size":2}')
    expect(screen.queryByRole('button', { name: 'Keep' })).not.toBeInTheDocument()
  })

  it('discard goes back to the saved config without saving', async () => {
    const { user, fetchMock, onSave } = setup()
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { size: 3 }, summary: 'Size is 3.' }))
    await askChat(user, 'make it 3')
    await screen.findByText('Size is 3.')

    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(shown()).toBe('{"size":1}')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('builds a second request on the unkept preview', async () => {
    const { user, fetchMock } = setup()
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { size: 2 }, summary: 'Size is 2.' }))
    await askChat(user, 'make it 2')
    await screen.findByText('Size is 2.')

    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { size: 3 }, summary: 'Size is 3.' }))
    await askChat(user, 'one more')
    expect(lastRequestBody<RequestBody>(fetchMock).currentConfig).toEqual({ size: 2 })
  })

  it('rejects a returned config that fails browser validation and keeps the config', async () => {
    const { user, fetchMock } = setup()
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { size: 9 }, summary: 'Size is 9.' }))
    await askChat(user, 'make it 9')

    expect(await screen.findByText(/suggested settings that are not valid/)).toBeInTheDocument()
    expect(screen.getByText(/^"size" /)).toBeInTheDocument()
    expect(shown()).toBe('{"size":1}')
    expect(screen.queryByRole('button', { name: 'Keep' })).not.toBeInTheDocument()
  })

  it.each([
    [jsonResponse(200, { notSupported: true, message: 'Cannot spin.' }), 'Cannot spin.'],
    [jsonResponse(400, { detail: 'Type what you would like to change.' }), 'Type what you would like to change.'],
    [jsonResponse(401, { detail: 'Sign in.' }), 'Sign in to change this picker.'],
    [jsonResponse(403, {}), 'You are not allowed to change this picker.'],
    [jsonResponse(422, {}), 'Could not make that change. Try rephrasing your request.'],
    [jsonResponse(502, {}), 'The assistant could not be reached. If this keeps happening, ask whoever looks after this site to check its setup.'],
    [jsonResponse(504, {}), 'The assistant took too long to answer. Try again.'],
  ])('shows a clear message and keeps the config (%#)', async (response, message) => {
    const { user, fetchMock, onSave } = setup()
    fetchMock.mockResolvedValueOnce(response)
    await askChat(user, 'do something')

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(shown()).toBe('{"size":1}')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('shows a network error and keeps the config', async () => {
    const { user, fetchMock } = setup()
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await askChat(user, 'do something')
    expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument()
    expect(shown()).toBe('{"size":1}')
  })

  it('keeps an error from replacing a pending preview', async () => {
    const { user, fetchMock } = setup()
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { size: 2 }, summary: 'Size is 2.' }))
    await askChat(user, 'make it 2')
    await screen.findByText('Size is 2.')

    fetchMock.mockResolvedValueOnce(jsonResponse(502, {}))
    await askChat(user, 'more')
    await screen.findByText(/could not be reached/)
    expect(shown()).toBe('{"size":2}')
    expect(screen.getByRole('button', { name: 'Keep' })).toBeEnabled()
  })

  it('can cancel a request in flight', async () => {
    const { user, fetchMock } = setup()
    fetchMock.mockImplementationOnce(
      (_input, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))),
        ),
    )
    await askChat(user, 'slow one')
    expect(screen.getByText('Working on it…')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Cancelled. Nothing changed.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument()
  })

  it('aborts the request when unmounted', async () => {
    const { user, fetchMock, unmount } = setup()
    let signal: AbortSignal | undefined
    fetchMock.mockImplementationOnce((_input, init) => {
      signal = init?.signal ?? undefined
      return new Promise(() => {})
    })
    await askChat(user, 'slow one')
    unmount()
    expect(signal?.aborted).toBe(true)
  })

  it('disables Send for empty or blank text and counts characters up to 500', async () => {
    const { user } = setup()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.type(requestBox(), '   ')
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.clear(requestBox())
    await user.type(requestBox(), 'abc')
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled()
    expect(screen.getByText('3 / 500')).toBeInTheDocument()
  })

  // A pasted request must not lose its end unnoticed.
  it('keeps text over 500 characters, says how much to remove and holds Send', async () => {
    const { user, fetchMock } = setup()
    await user.click(requestBox())
    await user.paste('x'.repeat(503))
    expect(requestBox()).toHaveValue('x'.repeat(503))
    expect(screen.getByText('Too long by 3 characters. Shorten it to 500 to send.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.keyboard('{Enter}')
    expect(fetchMock).not.toHaveBeenCalled()

    await user.clear(requestBox())
    await user.paste('x'.repeat(500))
    expect(screen.getByText('500 / 500')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled()
  })

  it('sends on Enter but not on Shift+Enter', async () => {
    const { user, fetchMock } = setup()
    fetchMock.mockResolvedValue(jsonResponse(200, { notSupported: true, message: 'No.' }))
    await user.type(requestBox(), 'hello')
    await user.keyboard('{Shift>}{Enter}{/Shift}')
    expect(fetchMock).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('starts again from a new saved config passed in after Keep', async () => {
    const { user, fetchMock, onSave, rerender } = setup()
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { size: 2 }, summary: 'Size is 2.' }))
    await askChat(user, 'make it 2')
    await screen.findByText('Size is 2.')
    await user.click(screen.getByRole('button', { name: 'Keep' }))

    rerender(<Harness savedConfig={{ size: 4 }} onSave={onSave} />)
    expect(shown()).toBe('{"size":4}')
  })
})
