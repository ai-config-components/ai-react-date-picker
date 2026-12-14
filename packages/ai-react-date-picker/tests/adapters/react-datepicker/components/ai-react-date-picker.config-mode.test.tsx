import { render, screen, within } from '@testing-library/react'
import { AiReactDatePicker } from '../../../../src/adapters/react-datepicker/components/ai-react-date-picker'
import { askChat, jsonResponse, lastRequestBody, mockFetch, renderWithUser, type FetchMock } from '../../../test-utils'

// react-datepicker gives a month no accessible name, so months are counted by its class.
const monthCount = (container: HTMLElement) =>
  container.querySelectorAll('.react-datepicker__month-container').length

// The preview has no accessible role of its own; our class marks the picker while a change is unkept.
const previewPicker = (container: HTMLElement) => container.querySelector('.ardp-config-mode__picker--preview')

describe('AiReactDatePicker (config mode)', () => {
  let fetchMock: FetchMock

  beforeEach(() => {
    fetchMock = mockFetch()
  })

  it('requires endpoint and onSave in config mode only (checked by the type-check)', () => {
    // @ts-expect-error endpoint and onSave are required in config mode
    const missing = <AiReactDatePicker id="d" mode="config" config={{}} />
    // @ts-expect-error render mode has no endpoint
    const extra = <AiReactDatePicker id="d" mode="render" config={{}} endpoint="/x" />
    expect([missing, extra]).toHaveLength(2)
  })

  it('render mode shows no chat and makes no request', () => {
    render(<AiReactDatePicker id="booking-date" mode="render" config={{ inline: true }} />)
    expect(screen.queryByLabelText('Ask for a change')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('previews a change from the chat and saves it on Keep', async () => {
    const onSave = vi.fn()
    const { user, container } = renderWithUser(
      <AiReactDatePicker
        id="booking-date"
        mode="config"
        config={{ inline: true }}
        endpoint="/api/ai-config"
        onSave={onSave}
      />,
    )
    expect(monthCount(container)).toBe(1)
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { config: { inline: true, monthsShown: 2 }, summary: 'Two months are shown.' }),
    )

    await askChat(user, 'show two months')
    expect(fetchMock.mock.calls[0][0]).toBe('/api/ai-config')
    expect(lastRequestBody(fetchMock)).toEqual({
      componentType: 'datepicker',
      request: 'show two months',
      currentConfig: { inline: true },
    })

    await screen.findByText('Two months are shown.')
    expect(monthCount(container)).toBe(2)
    expect(previewPicker(container)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Keep' }))
    expect(onSave).toHaveBeenCalledWith({ version: 1, inline: true, monthsShown: 2 }, [
      expect.objectContaining({ summary: 'Starting settings', config: { version: 1, inline: true } }),
      expect.objectContaining({ summary: 'Two months are shown.', config: { version: 1, inline: true, monthsShown: 2 } }),
    ])
    expect(monthCount(container)).toBe(2)
    expect(previewPicker(container)).not.toBeInTheDocument()
  })

  it('Discard restores the saved config', async () => {
    const onSave = vi.fn()
    const { user, container } = renderWithUser(
      <AiReactDatePicker id="d" mode="config" config={{ inline: true }} endpoint="/x" onSave={onSave} />,
    )
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { inline: true, monthsShown: 3 }, summary: 'Three.' }))
    await askChat(user, 'three months')
    await screen.findByText('Three.')
    expect(monthCount(container)).toBe(3)

    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(monthCount(container)).toBe(1)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('rejects a returned config that breaks a datepicker rule', async () => {
    const { user, container } = renderWithUser(
      <AiReactDatePicker id="d" mode="config" config={{ inline: true }} endpoint="/x" onSave={() => {}} />,
    )
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        config: { inline: true, monthsShown: 2, minDate: '2027-03-01', maxDate: '2027-01-01' },
        summary: 'Done.',
      }),
    )
    await askChat(user, 'limit dates')
    expect(await screen.findByText(/suggested settings that are not valid/)).toBeInTheDocument()
    expect(monthCount(container)).toBe(1)
  })

  it('offers the suggestions; clicking one fills the request box to send or edit', async () => {
    const { user } = renderWithUser(
      <AiReactDatePicker
        id="booking-date"
        mode="config"
        config={{ inline: true }}
        endpoint="/api/ai-config"
        onSave={vi.fn()}
        suggestions={['block weekends', 'show two months']}
      />,
    )
    const suggestions = screen.getByRole('list', { name: 'Try:' })
    expect(within(suggestions).getAllByRole('button').map((button) => button.textContent)).toEqual([
      'block weekends',
      'show two months',
    ])

    await user.click(within(suggestions).getByRole('button', { name: 'show two months' }))
    const box = screen.getByLabelText('Ask for a change')
    expect(box).toHaveValue('show two months')
    expect(box).toHaveFocus()
    expect(fetchMock).not.toHaveBeenCalled()

    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { config: { inline: true, monthsShown: 2 }, summary: 'Two months are shown.' }),
    )
    await user.click(screen.getByRole('button', { name: 'Send' }))
    expect(lastRequestBody(fetchMock)).toMatchObject({ request: 'show two months' })
  })

  it('shows no suggestions unless given', () => {
    render(<AiReactDatePicker id="d" mode="config" config={{}} endpoint="/api/ai-config" onSave={vi.fn()} />)
    expect(screen.queryByRole('list', { name: 'Try:' })).not.toBeInTheDocument()
  })

  it('starts from default settings when the saved config is invalid', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { user } = renderWithUser(
      <AiReactDatePicker id="d" mode="config" config={{ monthsShown: 9 }} endpoint="/x" onSave={() => {}} />,
    )
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { notSupported: true, message: 'No.' }))
    await askChat(user, 'anything')
    expect(lastRequestBody(fetchMock).currentConfig).toEqual({})
  })

  it('sends the custom headers', async () => {
    const { user } = renderWithUser(
      <AiReactDatePicker
        id="d"
        mode="config"
        config={{}}
        endpoint="/x"
        onSave={() => {}}
        headers={{ Authorization: 'Bearer t' }}
      />,
    )
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { notSupported: true, message: 'No.' }))
    await askChat(user, 'anything')
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({ Authorization: 'Bearer t' })
  })

  it('lists the stored versions; Undo previews the earlier one and Keep saves it', async () => {
    const onSave = vi.fn()
    const versions = [
      { savedAt: '2026-12-10T09:00:00.000Z', summary: 'Starting settings', config: { inline: true } },
      { savedAt: '2026-12-10T10:00:00.000Z', summary: 'Two months are shown.', config: { inline: true, monthsShown: 2 } },
    ]
    const { user, container } = renderWithUser(
      <AiReactDatePicker
        id="booking-date"
        mode="config"
        config={{ inline: true, monthsShown: 2 }}
        versions={versions}
        endpoint="/x"
        onSave={onSave}
      />,
    )
    expect(screen.getByText('Two months are shown.')).toBeInTheDocument()
    expect(monthCount(container)).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(monthCount(container)).toBe(1)
    expect(onSave).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Keep' }))
    expect(onSave).toHaveBeenCalledWith({ version: 1, inline: true }, [
      expect.objectContaining({ config: { version: 1, inline: true }, summary: expect.stringMatching(/^Restored the version from /) }),
    ])
  })

  it('lists a stored version from a newer package version without Restore', () => {
    const versions = [
      { savedAt: '2026-12-10T09:00:00.000Z', summary: 'From the future.', config: { version: 2, disabledDays: ['sunday'] } },
    ]
    render(<AiReactDatePicker id="booking-date" mode="config" config={{}} versions={versions} endpoint="/x" onSave={() => {}} />)
    const [item] = within(screen.getByRole('region', { name: 'Version history' })).getAllByRole('listitem')
    expect(item).toHaveTextContent('From the future.')
    expect(item).toHaveTextContent('This version cannot be restored')
    expect(item).toHaveTextContent('newer version of the package')
    expect(screen.queryByRole('button', { name: 'Restore' })).not.toBeInTheDocument()
  })
  describe('Keep with a save that takes time or fails', () => {
    /** A promise the test settles, standing in for the customer's save to their storage. */
    function deferredSave() {
      let resolve!: () => void
      let reject!: (error: unknown) => void
      const promise = new Promise<void>((res, rej) => {
        resolve = res
        reject = rej
      })
      return { promise, resolve, reject }
    }

    async function previewTwoMonths(onSave: (config: unknown, versions: unknown[]) => void | Promise<void>) {
      const rendered = renderWithUser(
        <AiReactDatePicker id="d" mode="config" config={{ inline: true }} endpoint="/x" onSave={onSave} />,
      )
      fetchMock.mockResolvedValueOnce(jsonResponse(200, { config: { inline: true, monthsShown: 2 }, summary: 'Two months.' }))
      await askChat(rendered.user, 'show two months')
      await screen.findByText('Two months.')
      return rendered
    }

    it('waits for the save before keeping, and every control waits too', async () => {
      const save = deferredSave()
      const { user, container } = await previewTwoMonths(() => save.promise)

      await user.click(screen.getByRole('button', { name: 'Keep' }))
      expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
      expect(previewPicker(container)).toBeInTheDocument()
      expect(screen.queryByText('Kept. The new settings are saved.')).not.toBeInTheDocument()

      save.resolve()
      expect(await screen.findByText('Kept. The new settings are saved.')).toBeInTheDocument()
      expect(previewPicker(container)).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled()
    })

    it('keeps nothing when the save fails, shows why, and lets Keep be tried again', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      const first = deferredSave()
      const onSave = vi.fn<(config: unknown, versions: unknown[]) => Promise<void>>().mockReturnValueOnce(first.promise)
      const { user, container } = await previewTwoMonths(onSave)

      await user.click(screen.getByRole('button', { name: 'Keep' }))
      first.reject(new Error('Someone else saved first. Reload to see their settings.'))

      expect(
        await screen.findByText('The settings were not saved, so the change is still a preview. Try Keep again.'),
      ).toBeInTheDocument()
      expect(screen.getByText('Someone else saved first. Reload to see their settings.')).toBeInTheDocument()
      expect(previewPicker(container)).toBeInTheDocument()
      expect(screen.getByText('No versions yet. Each change you keep is listed here.')).toBeInTheDocument()
      expect(consoleError).toHaveBeenCalled()

      onSave.mockResolvedValueOnce(undefined)
      await user.click(screen.getByRole('button', { name: 'Keep' }))
      expect(await screen.findByText('Kept. The new settings are saved.')).toBeInTheDocument()
      // The retry saves the same change, including the starting settings, since the failed save added nothing.
      const [retryConfig, retryVersions] = onSave.mock.calls[1]
      expect(retryConfig).toEqual(onSave.mock.calls[0][0])
      expect(retryVersions).toEqual([
        expect.objectContaining({ summary: 'Starting settings', config: { version: 1, inline: true } }),
        expect.objectContaining({ summary: 'Two months.', config: { version: 1, inline: true, monthsShown: 2 } }),
      ])
    })

    it('treats an onSave that throws as a failed save', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { user, container } = await previewTwoMonths(() => {
        throw new Error('Storage is offline.')
      })

      await user.click(screen.getByRole('button', { name: 'Keep' }))
      expect(screen.getByText('Storage is offline.')).toBeInTheDocument()
      expect(previewPicker(container)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Keep' })).toBeEnabled()
    })

    it('ignores a save that settles after the picker is gone', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      const save = deferredSave()
      const { user, unmount } = await previewTwoMonths(() => save.promise)

      await user.click(screen.getByRole('button', { name: 'Keep' }))
      unmount()
      save.reject(new Error('too late'))
      await save.promise.catch(() => {})

      expect(consoleError).not.toHaveBeenCalled()
    })
  })
})
