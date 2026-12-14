import { dateToIso } from '../../../../src/shared/iso-date'
import { datePickerAdapter } from '../../../../src/adapters/react-datepicker/datepicker-adapter'
import { mapConfig } from '../../../../src/adapters/react-datepicker/mapping/map-config'
import { monthDayExists, resolveBounds, weekdayDates, yearlyDates, yearsToGenerate } from '../../../../src/adapters/react-datepicker/mapping/relative-dates'

// Friday 11 December 2026, mid-morning in the test's local time zone.
const NOW = new Date(2026, 11, 11, 10, 30)
const isoDates = (dates: Date[] | undefined) => dates?.map(dateToIso)

describe('resolveBounds', () => {
  it('works out bounds in days from today, and keeps fixed bounds as they are', () => {
    expect(resolveBounds({ minDaysFromToday: 0, maxDaysFromToday: 30 }, NOW)).toEqual({ min: '2026-12-11', max: '2027-01-10' })
    expect(resolveBounds({ minDaysFromToday: -7 }, NOW)).toEqual({ min: '2026-12-04', max: undefined })
    expect(resolveBounds({ minDate: '2026-12-01', maxDaysFromToday: 1 }, NOW)).toEqual({ min: '2026-12-01', max: '2026-12-12' })
    expect(resolveBounds({}, NOW)).toEqual({ min: undefined, max: undefined })
  })

  it('counts calendar days, so a bound just before midnight is still today', () => {
    expect(resolveBounds({ minDaysFromToday: 0 }, new Date(2026, 11, 11, 23, 59))).toEqual({ min: '2026-12-11', max: undefined })
  })
})

describe('yearsToGenerate', () => {
  it('spans one year back to ten ahead when nothing limits it', () => {
    expect(yearsToGenerate({}, NOW)).toEqual([2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036])
  })

  it('narrows to the bounds', () => {
    expect(yearsToGenerate({ min: '2026-12-11', max: '2027-01-10' }, NOW)).toEqual([2026, 2027])
  })

  it('uses the years of a window wholly outside the usual span, up to twelve of them', () => {
    expect(yearsToGenerate({ min: '2040-01-01', max: '2041-06-30' }, NOW)).toEqual([2040, 2041])
    expect(yearsToGenerate({ min: '2040-01-01' }, NOW)).toHaveLength(12)
    expect(yearsToGenerate({ max: '2001-12-31' }, NOW)).toEqual([1990, 1991, 1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2000, 2001])
  })
})

describe('yearlyDates and weekdayDates', () => {
  it('puts each month and day in each year, and 29 February in leap years only', () => {
    const dates = yearlyDates([{ month: 12, day: 25 }, { month: 2, day: 29 }], [2027, 2028])
    expect(dates.map(({ date }) => date)).toEqual(['2027-12-25', '2028-12-25', '2028-02-29'])
  })

  it('lists every chosen weekday in the years', () => {
    const fridays = weekdayDates([5], [2027])
    expect(fridays).toHaveLength(53)
    expect(fridays.every((date) => date.getDay() === 5)).toBe(true)
    expect(weekdayDates([], [2027])).toEqual([])
  })

  it('knows which days exist in a month', () => {
    expect(monthDayExists({ month: 2, day: 29 })).toBe(true)
    expect(monthDayExists({ month: 2, day: 30 })).toBe(false)
    expect(monthDayExists({ month: 4, day: 31 })).toBe(false)
    expect(monthDayExists({ month: 12, day: 31 })).toBe(true)
  })
})

describe('mapConfig with dates relative to today', () => {
  it('sets minDate and maxDate from today, on whatever day it maps', () => {
    const config = { minDaysFromToday: 0, maxDaysFromToday: 30 }
    const today = mapConfig(config, NOW).props
    expect(dateToIso(today.minDate!)).toBe('2026-12-11')
    expect(dateToIso(today.maxDate!)).toBe('2027-01-10')

    const aMonthLater = mapConfig(config, new Date(2027, 0, 11, 9)).props
    expect(dateToIso(aMonthLater.minDate!)).toBe('2027-01-11')
    expect(dateToIso(aMonthLater.maxDate!)).toBe('2027-02-10')
  })

  it('merges yearly holidays and excluded dates with the fixed ones, within the bounds’ years', () => {
    const { props } = mapConfig(
      {
        minDaysFromToday: 0,
        maxDaysFromToday: 30,
        holidays: [{ date: '2026-12-31', name: 'Closing day' }],
        yearlyHolidays: [{ month: 12, day: 25, name: 'Christmas Day' }],
        excludeDates: ['2026-12-24'],
        yearlyExcludedDates: [{ month: 1, day: 1 }],
      },
      NOW,
    )
    expect(props.holidays).toEqual([
      { date: '2026-12-31', holidayName: 'Closing day' },
      { date: '2026-12-25', holidayName: 'Christmas Day' },
      { date: '2027-12-25', holidayName: 'Christmas Day' },
    ])
    expect(isoDates(props.excludeDates)).toEqual(['2026-12-24', '2026-01-01', '2027-01-01'])
  })

  it('highlights every chosen weekday, together with listed dates', () => {
    const { props } = mapConfig(
      { minDate: '2027-03-01', maxDate: '2027-03-31', highlightDates: ['2027-03-10'], highlightWeekdays: ['friday'] },
      NOW,
    )
    const highlighted = isoDates(props.highlightDates)!
    expect(highlighted[0]).toBe('2027-03-10')
    expect(highlighted).toContain('2027-03-05')
    expect(highlighted).toContain('2027-03-12')
    expect(highlighted).toHaveLength(1 + 53)
  })

  it('leaves the props out when no relative or yearly setting is set', () => {
    expect(mapConfig({}, NOW).props).toEqual({ selectsRange: false })
  })
})

describe('rule warnings that depend on today', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('uses the same messages as the server', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    const result = datePickerAdapter.validate({ minDate: '2027-02-01', maxDaysFromToday: 30, excludeDates: ['2027-03-01'] })
    expect(result.valid && result.warnings.map((warning) => warning.message)).toEqual([
      'Today the latest date people can pick (10 January 2027) is before the earliest (1 February 2027), so no date can be picked.',
      '1 March 2027 is outside the dates people can pick, so blocking it has no effect.',
    ])
  })
})
