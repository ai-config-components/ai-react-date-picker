import { render, screen } from '@testing-library/react'
import { AiReactDatePicker } from '../../../../src/adapters/react-datepicker/components/ai-react-date-picker'
import { calendarDay, renderWithUser } from '../../../test-utils'
import { EVERY_SETTING } from '../every-setting.fixture'

// react-datepicker gives a month no accessible name, so months are found by its class.
const monthContainers = (container: HTMLElement) => container.querySelectorAll('.react-datepicker__month-container')

/** With no value, the calendar opens on today's month: pin today so the days can be named. */
const todayIsJanuary2027 = () => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 5) })

describe('AiReactDatePicker (render mode)', () => {
  it('applies a saved config with or without its settings version', () => {
    for (const config of [{ inline: true }, { version: 1, inline: true }]) {
      const { container, unmount } = render(<AiReactDatePicker id="booking-date" mode="render" config={config} />)
      expect(monthContainers(container)).toHaveLength(1)
      unmount()
    }
  })

  it('renders a config that sets every setting without errors or warnings', () => {
    const consoleError = vi.spyOn(console, 'error')
    const consoleWarn = vi.spyOn(console, 'warn')

    render(<AiReactDatePicker id="booking-date" mode="render" config={EVERY_SETTING} />)

    // startOpen and withPortal open the calendar in a portal on document.body. The portal, Today
    // (a plain div), week numbers, holiday marks and calendar icon have no role, so they are found by class.
    expect(document.querySelector('.react-datepicker__portal')).toBeInTheDocument()
    expect(document.querySelector('.react-datepicker__today-button')).toHaveTextContent('Today')
    expect(document.querySelector('.react-datepicker__week-number')).toBeInTheDocument()
    expect(document.querySelector('.react-datepicker__day--holidays')).toBeInTheDocument()
    expect(document.querySelector('.react-datepicker__calendar-icon')).toBeInTheDocument()
    expect(consoleError).not.toHaveBeenCalled()
    expect(consoleWarn).not.toHaveBeenCalled()
  })

  it('applies a valid saved config', () => {
    const { container } = render(
      <AiReactDatePicker id="booking-date" mode="render" config={{ inline: true, monthsShown: 2 }} />,
    )
    expect(monthContainers(container)).toHaveLength(2)
  })

  it('puts the id on the text input so a label can point at it', () => {
    render(<AiReactDatePicker id="booking-date" mode="render" config={{}} />)
    expect(screen.getByRole('textbox')).toHaveAttribute('id', 'booking-date')
  })

  it('returns a picked date as an ISO string', async () => {
    const onChange = vi.fn()
    const { user } = renderWithUser(
      <AiReactDatePicker
        id="booking-date"
        mode="render"
        config={{ inline: true }}
        value="2027-01-10"
        onChange={onChange}
      />,
    )
    await user.click(calendarDay('2027-01-20'))
    expect(onChange).toHaveBeenCalledWith('2027-01-20')
  })

  it('keeps its own value when no value is passed', async () => {
    todayIsJanuary2027()
    const onChange = vi.fn()
    const { user } = renderWithUser(
      <AiReactDatePicker id="booking-date" mode="render" config={{ inline: true }} onChange={onChange} />,
    )
    await user.click(calendarDay('2027-01-12'))
    expect(calendarDay('2027-01-12')).toHaveAttribute('aria-selected', 'true')
    expect(onChange).toHaveBeenCalledWith('2027-01-12')
  })

  it('returns a range as [start, end] ISO strings', async () => {
    const onChange = vi.fn()
    const { user } = renderWithUser(
      <AiReactDatePicker
        id="stay"
        mode="render"
        config={{ inline: true, selectsRange: true }}
        value={['2027-01-10', null]}
        onChange={onChange}
      />,
    )
    await user.click(calendarDay('2027-01-20'))
    expect(onChange).toHaveBeenCalledWith(['2027-01-10', '2027-01-20'])
  })

  it('starts a range with a null end', async () => {
    todayIsJanuary2027()
    const onChange = vi.fn()
    const { user } = renderWithUser(
      <AiReactDatePicker
        id="stay"
        mode="render"
        config={{ inline: true, selectsRange: true }}
        value={[null, null]}
        onChange={onChange}
      />,
    )
    await user.click(calendarDay('2027-01-15'))
    expect(onChange).toHaveBeenCalledWith(['2027-01-15', null])
  })

  describe('with an invalid saved config', () => {
    const invalidConfig = { inline: true, monthsShown: 99, colour: 'red' }

    it('renders with default settings instead of crashing', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const { container } = render(<AiReactDatePicker id="booking-date" mode="render" config={invalidConfig} />)
      // Defaults: a text input, not the inline calendar the config asked for.
      expect(screen.getByRole('textbox')).toHaveAttribute('id', 'booking-date')
      expect(monthContainers(container)).toHaveLength(0)
    })

    it('warns once with every problem and calls onConfigError', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const onConfigError = vi.fn()
      const { rerender } = render(
        <AiReactDatePicker id="booking-date" mode="render" config={invalidConfig} onConfigError={onConfigError} />,
      )
      // A config parsed again from storage is a new object with the same content.
      rerender(
        <AiReactDatePicker
          id="booking-date"
          mode="render"
          config={{ ...invalidConfig }}
          onConfigError={(errors) => onConfigError(errors)}
        />,
      )

      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0][0]).toContain('AiReactDatePicker "booking-date"')
      expect(warn.mock.calls[0][0]).toContain('"monthsShown"')
      expect(onConfigError).toHaveBeenCalledTimes(1)
      expect(onConfigError.mock.calls[0][0].length).toBeGreaterThanOrEqual(2)
    })

    it('rejects a config that breaks a rule the schema cannot express', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(
        <AiReactDatePicker id="booking-date" mode="render" config={{ minDate: '2027-03-01', maxDate: '2027-01-01' }} />,
      )
      expect(warn.mock.calls[0][0]).toContain('"maxDate"')
    })

    it('falls back on a config from a newer version and says the package needs updating', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const onConfigError = vi.fn()
      const { container } = render(
        <AiReactDatePicker
          id="booking-date"
          mode="render"
          config={{ version: 2, inline: true, disabledDays: ['sunday'] }}
          onConfigError={onConfigError}
        />,
      )
      expect(monthContainers(container)).toHaveLength(0)
      expect(warn.mock.calls[0][0]).toContain('newer version of the package')
      expect(onConfigError.mock.calls[0][0]).toEqual([{ path: 'version', message: expect.stringContaining('version 1') }])
    })

    it.each([[null], ['{"inline":true}'], [[]]])('handles %j without crashing', (config) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(<AiReactDatePicker id="booking-date" mode="render" config={config} />)
      expect(screen.getByRole('textbox')).toHaveAttribute('id', 'booking-date')
    })
  })

  it('ignores a value that is not a real ISO date', () => {
    render(<AiReactDatePicker id="booking-date" mode="render" config={{}} value="2027-02-30" onChange={() => {}} />)
    expect(screen.getByRole('textbox')).toHaveValue('')
  })
})
