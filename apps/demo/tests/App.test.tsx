import { render, screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import App from '../src/App'
import { CHAT_ENDPOINT } from '../src/constants/demo-data'
import { SCRIPTED_EXAMPLES } from '../src/constants/scripted-examples'
import { createScriptedFetch } from '../src/utils/scripted-chat'
import { askChat, calendarDay, renderWithUser } from '../../../packages/ai-react-date-picker/tests/test-utils'

// The demo's picker uses the en-GB locale: "Wednesday, 13 January 2027".
const GB_DAY_LABEL = 'EEEE, d MMMM yyyy'

const editor = () => screen.getByLabelText('Config (JSON)')

/** Replaces the editor's text. Pasted, not typed: user-event would read the JSON's braces as key names. */
async function setEditorText(user: UserEvent, text: string) {
  await user.clear(editor())
  await user.click(editor())
  await user.paste(text)
}

// react-datepicker gives a month no accessible name, so months are counted by its class.
const monthCount = (container: HTMLElement) =>
  container.querySelectorAll('.react-datepicker__month-container').length

/** The app, switched to the JSON workbench view. */
async function renderWorkbench() {
  const view = renderWithUser(<App />)
  await view.user.click(screen.getByRole('button', { name: 'JSON workbench' }))
  return view
}

describe('App', () => {
  it('opens on config mode with the chat', () => {
    render(<App />)
    expect(screen.getByLabelText('Ask for a change')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Saved config' })).toHaveTextContent('"inline": true')
  })

  it('blocks the developer\'s booked days alongside the admin\'s weekends, and logs callbacks', async () => {
    // Only Date is faked, so user-event's own timers still run. test-setup.ts turns fake timers off after the test.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 5) })
    const { user } = renderWithUser(<App />)
    expect(calendarDay('2027-01-13', GB_DAY_LABEL)).toHaveAttribute('aria-disabled', 'true') // booked
    expect(calendarDay('2027-01-16', GB_DAY_LABEL)).toHaveAttribute('aria-disabled', 'true') // Saturday
    expect(calendarDay('2027-01-14', GB_DAY_LABEL)).toHaveAttribute('aria-disabled', 'false')

    await user.click(screen.getByRole('button', { name: 'Next Month' }))
    expect(screen.getByRole('list', { name: 'Callback log' })).toHaveTextContent('onMonthChange: 2027-02')
  })

  it('shows the default config and an inline calendar', async () => {
    const { container } = await renderWorkbench()
    expect((editor() as HTMLTextAreaElement).value).toContain('"inline": true')
    // The calendar has no accessible name of its own; react-datepicker's class marks it.
    expect(container.querySelector('.react-datepicker')).toBeInTheDocument()
    expect(editor()).toHaveAttribute('aria-invalid', 'false')
  })

  it('applies a valid config as you type', async () => {
    const { user, container } = await renderWorkbench()
    await setEditorText(user, '{ "inline": true, "monthsShown": 2 }')
    expect(monthCount(container)).toBe(2)
  })

  it('keeps the last valid config when the JSON is invalid', async () => {
    const { user, container } = await renderWorkbench()
    await setEditorText(user, '{ "inline": true, "monthsShown": 3 }')
    await setEditorText(user, '{ "inline": true, "monthsShown": ')
    expect(screen.getByText(/^Not valid JSON/)).toBeInTheDocument()
    expect(editor()).toHaveAttribute('aria-invalid', 'true')
    expect(monthCount(container)).toBe(3)
  })

  it('rejects the whole config when any setting is invalid, listing every error', async () => {
    const { user, container } = await renderWorkbench()
    await setEditorText(user, '{ "inline": true, "monthsShown": 3 }')
    await setEditorText(user, '{ "inline": true, "monthsShown": 2, "colour": "red", "minDate": "2027-02-30" }')
    expect(screen.getByText('Not applied. The preview shows the last valid config.')).toBeInTheDocument()
    expect(screen.getByText('"colour" is not a supported setting.')).toBeInTheDocument()
    expect(screen.getByText('"minDate" must be a real date written as YYYY-MM-DD.')).toBeInTheDocument()
    expect(monthCount(container)).toBe(3)
  })

  it('applies a config with warnings and shows them', async () => {
    const { user, container } = await renderWorkbench()
    await setEditorText(
      user,
      '{ "inline": true, "monthsShown": 2, "minDate": "2027-01-01", "maxDate": "2027-01-31", "excludeDates": ["2027-03-01"] }',
    )
    expect(monthCount(container)).toBe(2)
    expect(
      screen.getByText('1 March 2027 is outside the dates people can pick, so blocking it has no effect.'),
    ).toBeInTheDocument()
  })

  it('shows an input instead of a calendar when inline is off', async () => {
    const { user, container } = await renderWorkbench()
    await setEditorText(user, '{ "placeholderText": "Pick a day" }')
    expect(screen.getByPlaceholderText('Pick a day')).toBeInTheDocument()
    expect(monthCount(container)).toBe(0)
  })

  it('uses the locale for month names', async () => {
    const { user } = await renderWorkbench()
    await setEditorText(user, '{ "inline": true, "locale": "de", "minDate": "2027-03-01" }')
    expect(screen.getByText('März 2027')).toBeInTheDocument()
  })

  it('lists every schema setting in the reference, but not the version the picker fills in', async () => {
    await renderWorkbench()
    expect(screen.getByText('Settings reference (75)')).toBeInTheDocument()
    expect(screen.queryByText('version')).not.toBeInTheDocument()
    expect(screen.getByText('theme.accentColor')).toBeInTheDocument()
  })
})

describe('App (public site)', () => {
  beforeEach(() => {
    // Keep writes to local storage, which jsdom keeps between tests.
    localStorage.clear()
    vi.stubGlobal('fetch', createScriptedFetch(CHAT_ENDPOINT, vi.fn<typeof fetch>(), 0))
  })

  it('says the chat is scripted and offers its examples', () => {
    render(<App site />)
    expect(screen.getByRole('note')).toHaveTextContent('This chat is scripted.')
    const examples = screen.getByRole('list', { name: 'Try:' })
    expect(within(examples).getAllByRole('button')).toHaveLength(SCRIPTED_EXAMPLES.length)
  })

  it('previews an example, keeps it and can undo it', async () => {
    const { user, container } = renderWithUser(<App site />)
    await user.click(screen.getByRole('button', { name: 'show two months' }))
    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('Two months are shown side by side.')).toBeInTheDocument()
    expect(monthCount(container)).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Keep' }))
    expect(await screen.findByText('Kept. The new settings are saved.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Saved config' })).toHaveTextContent('"monthsShown": 2')

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(monthCount(container)).toBe(1)
  })

  it('can make the next save fail, which keeps nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { user } = renderWithUser(<App site />)
    await user.click(screen.getByRole('button', { name: 'show two months' }))
    await user.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText('Two months are shown side by side.')

    await user.click(screen.getByRole('checkbox', { name: /Make the next save fail/ }))
    await user.click(screen.getByRole('button', { name: 'Keep' }))

    expect(await screen.findByText('The demo was asked to fail this save, so nothing was stored.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Saved config' })).not.toHaveTextContent('"monthsShown": 2')
    expect(screen.getByRole('checkbox', { name: /Make the next save fail/ })).not.toBeChecked()
  })

  it('answers any other request with the demo reply, not an error', async () => {
    const { user } = renderWithUser(<App site />)
    await askChat(user, 'block every school holiday')
    expect(await screen.findByText(/only answers its examples/)).toBeInTheDocument()
  })

  it('shows getting started', async () => {
    const { user } = renderWithUser(<App site />)
    await user.click(screen.getByRole('button', { name: 'Getting started' }))
    expect(screen.getByText('npm install ai-react-date-picker')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'the package guide' })).toHaveAttribute(
      'href',
      expect.stringContaining('packages/ai-react-date-picker'),
    )
  })

  it('development build has no notice and no examples', () => {
    render(<App />)
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Try:' })).not.toBeInTheDocument()
  })
})
