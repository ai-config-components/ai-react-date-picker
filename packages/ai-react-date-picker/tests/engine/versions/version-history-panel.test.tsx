import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { ConfigChatPanel } from '../../../src/engine/chat/components/config-chat-panel'
import { useConfigChat } from '../../../src/engine/chat/hooks/use-config-chat'
import { createConfigValidator } from '../../../src/engine/validation/create-config-validator'
import type { ConfigVersion } from '../../../src/engine/versions/config-version'
import { VersionHistoryPanel } from '../../../src/engine/versions/version-history-panel'
import { askChat, jsonResponse, mockFetch, renderWithUser, type FetchMock } from '../../test-utils'

type TestConfig = { size?: number }

const validate = createConfigValidator<TestConfig>({
  type: 'object',
  additionalProperties: false,
  properties: { size: { type: 'integer', minimum: 1, maximum: 4 } },
})

type HarnessProps = {
  savedConfig: TestConfig
  versions?: unknown
  onSave: (config: TestConfig, newVersions: ConfigVersion<TestConfig>[]) => void
}

/** The chat hook with both panels, as config mode puts them together. */
function Harness({ savedConfig, versions, onSave }: HarnessProps) {
  const chat = useConfigChat({ componentType: 'test', endpoint: '/api/ai-config', savedConfig, validate, onSave, versions })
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
      <VersionHistoryPanel
        versions={chat.versions}
        keptConfig={chat.keptConfig}
        canUndo={chat.undoTarget !== undefined}
        busy={chat.busy}
        onUndo={chat.undo}
        onRestore={chat.restore}
      />
    </>
  )
}

const ok = (json: unknown) => jsonResponse(200, json)

const shown = () => screen.getByLabelText('Shown config').textContent
const history = () => within(screen.getByRole('region', { name: 'Version history' }))
// Each item also holds its time and a Restore button; our own summary class picks out just the summary text.
const summaries = () => history().getAllByRole('listitem').map((item) => item.querySelector('.ardp-history__summary')?.textContent)
const button = (name: string | RegExp) => screen.getByRole('button', { name })

async function askAndKeep(user: UserEvent, fetchMock: FetchMock, config: TestConfig, summary: string) {
  fetchMock.mockResolvedValueOnce(ok({ config, summary }))
  await askChat(user, 'change it')
  await screen.findByText(summary)
  await user.click(button('Keep'))
}

const stored: ConfigVersion<TestConfig>[] = [
  { savedAt: '2026-12-10T09:00:00.000Z', summary: 'Starting settings', config: { size: 1 } },
  { savedAt: '2026-12-10T10:00:00.000Z', summary: 'Size is 2.', config: { size: 2 } },
]

function setup(props: Partial<HarnessProps> = {}) {
  const fetchMock = mockFetch()
  const onSave = vi.fn<HarnessProps['onSave']>()
  const view = renderWithUser(<Harness savedConfig={{ size: 1 }} onSave={onSave} {...props} />)
  return { fetchMock, onSave, ...view }
}

describe('version history (hook and panels)', () => {
  beforeEach(() => {
    // Only Date is faked, so user-event's own timers still run. test-setup.ts turns fake timers off after each test.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-11T12:00:00.000Z'))
  })

  it('says there are no versions yet, and Undo is off', () => {
    setup()
    expect(history().getByText(/No versions yet/)).toBeInTheDocument()
    expect(button('Undo')).toBeDisabled()
  })

  it('reports the starting settings and the new version on the first Keep, with ISO times', async () => {
    const { user, fetchMock, onSave } = setup()
    await askAndKeep(user, fetchMock, { size: 2 }, 'Size is 2.')

    expect(onSave).toHaveBeenCalledWith({ size: 2 }, [
      { savedAt: '2026-12-11T11:59:59.999Z', summary: 'Starting settings', config: { size: 1 } },
      { savedAt: '2026-12-11T12:00:00.000Z', summary: 'Size is 2.', config: { size: 2 } },
    ])
    expect(summaries()).toEqual(['Size is 2.', 'Starting settings'])
    expect(history().getAllByRole('listitem')[0]).toHaveTextContent('Current')
  })

  it('reports one version per later Keep, joining the summaries of stacked changes', async () => {
    const { user, fetchMock, onSave } = setup({ savedConfig: { size: 2 }, versions: stored })
    fetchMock.mockResolvedValueOnce(ok({ config: { size: 3 }, summary: 'Size is 3.' }))
    await askChat(user, 'three')
    await screen.findByText('Size is 3.')
    await askAndKeep(user, fetchMock, { size: 4 }, 'Size is 4.')

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][1]).toEqual([
      { savedAt: '2026-12-11T12:00:00.000Z', summary: 'Size is 3. Size is 4.', config: { size: 4 } },
    ])
    expect(summaries()).toEqual(['Size is 3. Size is 4.', 'Size is 2.', 'Starting settings'])
  })

  it('lists stored versions newest first and marks the one matching the saved config', () => {
    setup({ savedConfig: { size: 2 }, versions: stored })
    expect(summaries()).toEqual(['Size is 2.', 'Starting settings'])
    const [newest, oldest] = history().getAllByRole('listitem')
    expect(newest).toHaveTextContent('Current')
    expect(within(newest).queryByRole('button', { name: /Restore/ })).not.toBeInTheDocument()
    expect(within(oldest).getByRole('button', { name: /Restore/ })).toBeInTheDocument()
  })

  it('Undo previews the earlier version; Keep saves it as a new version', async () => {
    const { user, onSave } = setup({ savedConfig: { size: 2 }, versions: stored })
    await user.click(button('Undo'))

    expect(shown()).toBe('{"size":1}')
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText(/Showing the version from .*Starting settings/)).toBeInTheDocument()

    await user.click(button('Keep'))
    expect(onSave).toHaveBeenCalledWith({ size: 1 }, [
      { savedAt: '2026-12-11T12:00:00.000Z', summary: expect.stringMatching(/^Restored the version from /), config: { size: 1 } },
    ])
    expect(history().getAllByRole('listitem')).toHaveLength(3)
  })

  it('Restore previews a chosen version; Discard goes back to the saved config', async () => {
    const { user, onSave } = setup({ savedConfig: { size: 2 }, versions: stored })
    await user.click(button(/Restore the version from/))
    expect(shown()).toBe('{"size":1}')

    await user.click(button('Discard'))
    expect(shown()).toBe('{"size":2}')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('Restore replaces an unkept preview from the chat', async () => {
    const { user, fetchMock } = setup({ savedConfig: { size: 2 }, versions: stored })
    fetchMock.mockResolvedValueOnce(ok({ config: { size: 4 }, summary: 'Size is 4.' }))
    await askChat(user, 'four')
    await screen.findByText('Size is 4.')

    await user.click(button(/Restore the version from/))
    expect(shown()).toBe('{"size":1}')
  })

  it('turns off Undo and Restore while a request is in flight', async () => {
    const { user, fetchMock } = setup({ savedConfig: { size: 2 }, versions: stored })
    fetchMock.mockReturnValueOnce(new Promise(() => {}))
    await askChat(user, 'wait')
    expect(button('Undo')).toBeDisabled()
    expect(button(/Restore the version from/)).toBeDisabled()
  })

  it('lists a stored version with invalid settings but offers no Restore', () => {
    setup({
      savedConfig: { size: 2 },
      versions: [{ savedAt: '2026-12-10T09:00:00.000Z', summary: 'Too big.', config: { size: 9 } }],
    })
    const [item] = history().getAllByRole('listitem')
    expect(item).toHaveTextContent('This version cannot be restored')
    expect(within(item).queryByRole('button', { name: /Restore/ })).not.toBeInTheDocument()
    expect(button('Undo')).toBeDisabled()
  })

  it('replaces this session’s versions when new versions come in through props', async () => {
    const { user, fetchMock, onSave, rerender } = setup()
    await askAndKeep(user, fetchMock, { size: 2 }, 'Size is 2.')
    expect(summaries()).toHaveLength(2)

    const saved = onSave.mock.calls[0][1]
    rerender(<Harness savedConfig={{ size: 2 }} versions={saved} onSave={onSave} />)
    expect(summaries()).toEqual(['Size is 2.', 'Starting settings'])
  })

  it('warns once and ignores versions that are not a list', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    setup({ versions: { not: 'a list' } })
    expect(warn).toHaveBeenCalledTimes(1)
    expect(history().getByText(/No versions yet/)).toBeInTheDocument()
  })
})
