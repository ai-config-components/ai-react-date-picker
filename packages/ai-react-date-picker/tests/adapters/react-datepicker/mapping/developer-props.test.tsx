import { render, screen } from '@testing-library/react'
import { expectTypeOf } from 'vitest'
import { AiReactDatePicker } from '../../../../src/adapters/react-datepicker/components/ai-react-date-picker'
import { PROP_INVENTORY, isDeveloperProp, type DeveloperPropName, type PropReview } from '../../../../src/adapters/react-datepicker/mapping/datepicker-props'
import { combineFilterDate, splitDeveloperProps, type DeveloperDatePickerProps } from '../../../../src/adapters/react-datepicker/mapping/developer-props'
import { calendarDay, mockFetch, renderWithUser } from '../../../test-utils'

type Inventory = typeof PROP_INVENTORY
type PropsWith<Decision extends PropReview['decision']> = {
  [Prop in keyof Inventory]: Inventory[Prop]['decision'] extends Decision ? Prop : never
}[keyof Inventory]

const entries = Object.entries(PROP_INVENTORY) as [string, PropReview][]

// January 2027 starts on a Friday: the 13th is a Wednesday, the 16th a Saturday.
const VALUE_IN_JANUARY_2027 = '2027-01-11'

describe('developer props: the type (checked by npm run typecheck)', () => {
  it('accepts host and never props, and filterDate', () => {
    const props: DeveloperDatePickerProps = {
      name: 'arrival',
      required: true,
      onCalendarOpen: () => {},
      'aria-label': 'Arrival date',
      className: 'my-input',
      renderDayContents: (dayOfMonth) => <span>{dayOfMonth}</span>,
      filterDate: (date) => date.getDate() !== 13,
    }
    expect(props.name).toBe('arrival')
  })

  it('rejects exposed, candidate, value and internal props', () => {
    const rejected: DeveloperDatePickerProps[] = [
      // @ts-expect-error exposed: the config controls it
      { inline: true },
      // @ts-expect-error exposed: the config controls it
      { minDate: new Date() },
      // @ts-expect-error exposed: the config controls it
      { includeDates: [] },
      // @ts-expect-error candidate: reserved for a future setting
      { focusSelectedMonth: true },
      // @ts-expect-error candidate: reserved for a future setting
      { showTimeSelect: true },
      // @ts-expect-error value prop: the component owns it
      { selected: new Date() },
      // @ts-expect-error value prop: the component owns it
      { onChange: () => {} },
      // @ts-expect-error the component sets the input id from its own id prop
      { id: 'other' },
      // @ts-expect-error internal calendar prop
      { date: new Date() },
      // @ts-expect-error works only with the selectsMultiple candidate
      { formatMultipleDates: () => '' },
    ]
    expect(rejected).toHaveLength(10)
  })

  it('blocks every exposed and candidate prop except combined filterDate, so exposing a candidate keeps it blocked', () => {
    expectTypeOf<Extract<DeveloperPropName, PropsWith<'exposed' | 'candidate'>>>().toEqualTypeOf<'filterDate'>()
  })
})

describe('developer props: the inventory at run time', () => {
  it('matches the type: only combined exposed props, and no candidates', () => {
    const accepted = entries.filter(([, review]) => isDeveloperProp(review))
    expect(accepted.filter(([, review]) => review.decision === 'exposed').map(([prop]) => prop)).toEqual([
      'filterDate',
    ])
    expect(accepted.some(([, review]) => review.decision === 'candidate')).toBe(false)
  })

  it('splits accepted props from blocked ones, saying why each is blocked', () => {
    const onCalendarOpen = () => {}
    const { accepted, blocked } = splitDeveloperProps({
      name: 'arrival',
      onCalendarOpen,
      inline: true,
      includeDates: [],
      focusSelectedMonth: true,
      selected: null,
      date: null,
      notAProp: 1,
    })
    expect(accepted).toEqual({ name: 'arrival', onCalendarOpen })
    expect(Object.fromEntries(blocked.map(({ name, why }) => [name, why]))).toEqual({
      inline: 'the config controls it (setting "inline")',
      includeDates: 'the config controls it (setting "includeDates")',
      focusSelectedMonth: expect.stringContaining('reserved for a future setting'),
      selected: expect.stringContaining('our component converts it'),
      date: expect.stringContaining('Internal calendar prop'),
      notAProp: 'it is not a react-datepicker prop',
    })
  })

  it('does not treat inherited object keys as props', () => {
    expect(splitDeveloperProps(Object.create({ name: 'inherited' }) as object).accepted).toEqual({})
    expect(splitDeveloperProps({ constructor: 1 }).blocked.map(({ name }) => name)).toEqual(['constructor'])
  })

  it('combines two date filters so both must allow a date', () => {
    const notSunday = (date: Date) => date.getDay() !== 0
    const notThe13th = (date: Date) => date.getDate() !== 13
    const both = combineFilterDate(notSunday, notThe13th)!
    expect(both(new Date(2027, 0, 13))).toBe(false)
    expect(both(new Date(2027, 0, 10))).toBe(false)
    expect(both(new Date(2027, 0, 14))).toBe(true)
    expect(combineFilterDate(undefined, notThe13th)).toBe(notThe13th)
    expect(combineFilterDate(notSunday, undefined)).toBe(notSunday)
    expect(combineFilterDate(undefined, undefined)).toBeUndefined()
  })
})

describe('AiReactDatePicker datePickerProps', () => {
  const formProps: DeveloperDatePickerProps = { name: 'arrival', required: true, 'aria-label': 'Arrival date' }

  /** The input, found by the aria-label the developer passed, with the other form attributes. */
  const expectFormAttributes = () => {
    const input = screen.getByRole('textbox', { name: 'Arrival date' })
    expect(input).toHaveAttribute('id', 'booking-date')
    expect(input).toHaveAttribute('name', 'arrival')
    expect(input).toBeRequired()
  }

  it('passes form attributes and callbacks to the picker in render mode', async () => {
    const onCalendarOpen = vi.fn()
    const { user } = renderWithUser(
      <AiReactDatePicker
        id="booking-date"
        mode="render"
        config={{}}
        datePickerProps={{ ...formProps, onCalendarOpen }}
      />,
    )
    expectFormAttributes()
    await user.click(screen.getByRole('textbox', { name: 'Arrival date' }))
    expect(onCalendarOpen).toHaveBeenCalledTimes(1)
  })

  it('passes them in config mode, where the preview uses the same picker', () => {
    mockFetch()
    render(
      <AiReactDatePicker
        id="booking-date"
        mode="config"
        config={{}}
        endpoint="/api/ai-config"
        onSave={() => {}}
        datePickerProps={formProps}
      />,
    )
    expectFormAttributes()
  })

  it('passes them when the saved config is invalid and the defaults are used', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(
      <AiReactDatePicker id="booking-date" mode="render" config={{ monthsShown: 'two' }} datePickerProps={formProps} />,
    )
    expectFormAttributes()
  })

  it('lets a date be picked only when both the config and the developer filterDate allow it', () => {
    render(
      <AiReactDatePicker
        id="booking-date"
        mode="render"
        config={{ inline: true, blockedWeekdays: ['saturday', 'sunday'] }}
        value={VALUE_IN_JANUARY_2027}
        datePickerProps={{ filterDate: (date) => date.getDate() !== 13 }}
      />,
    )
    expect(calendarDay('2027-01-13')).toHaveAttribute('aria-disabled', 'true') // the developer's rule
    expect(calendarDay('2027-01-16')).toHaveAttribute('aria-disabled', 'true') // the config's rule
    expect(calendarDay('2027-01-14')).toHaveAttribute('aria-disabled', 'false')
  })

  it('uses the developer filterDate alone when the config blocks no weekdays', () => {
    render(
      <AiReactDatePicker
        id="booking-date"
        mode="render"
        config={{ inline: true }}
        value={VALUE_IN_JANUARY_2027}
        datePickerProps={{ filterDate: (date) => date.getDate() !== 13 }}
      />,
    )
    expect(calendarDay('2027-01-13')).toHaveAttribute('aria-disabled', 'true')
    expect(calendarDay('2027-01-16')).toHaveAttribute('aria-disabled', 'false')
  })

  it('drops blocked props from plain JavaScript with one warning naming them, and the config wins', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fromPlainJavaScript = { name: 'arrival', inline: false, monthsShown: 3 } as DeveloperDatePickerProps
    const { container, rerender } = render(
      <AiReactDatePicker
        id="booking-date"
        mode="render"
        config={{ inline: true }}
        datePickerProps={fromPlainJavaScript}
      />,
    )
    // A new object with the same props on the next render does not warn again.
    rerender(
      <AiReactDatePicker
        id="booking-date"
        mode="render"
        config={{ inline: true }}
        datePickerProps={{ ...fromPlainJavaScript }}
      />,
    )
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toContain('AiReactDatePicker "booking-date"')
    expect(warn.mock.calls[0][0]).toContain('- inline: the config controls it')
    expect(warn.mock.calls[0][0]).toContain('- monthsShown: the config controls it')
    // Still inline, with one month: the config's settings, not the dropped props.
    // react-datepicker gives a month no accessible name, so months are counted by its class.
    expect(container.querySelectorAll('.react-datepicker__month-container')).toHaveLength(1)
  })
})
