import { describeIssue } from '../../../../src/engine/validation/validation-types'
import {
  CALENDAR_TITLE_FORMATS,
  DATE_FORMATS,
  LOCALES,
  MONTH_HEADER_POSITIONS,
  POPPER_PLACEMENTS,
  WEEKDAYS,
} from '../../../../src/adapters/react-datepicker/config/datepicker-config'
import { DATEPICKER_CONFIG_VERSION, DATEPICKER_SCHEMA } from '../../../../src/adapters/react-datepicker/config/datepicker-schema'
import { datePickerAdapter } from '../../../../src/adapters/react-datepicker/datepicker-adapter'
import { EVERY_SETTING, RELATIVE_BOUNDS } from '../every-setting.fixture'

const properties = DATEPICKER_SCHEMA.properties as Record<string, Record<string, unknown>>
const themeProperties = properties.theme.properties as Record<string, unknown>

const errorsFor = (value: unknown) => {
  const result = datePickerAdapter.validate(value)
  return result.valid ? [] : result.errors.map(describeIssue)
}

describe('schema and TypeScript type agree', () => {
  it('have the same settings', () => {
    expect(Object.keys(properties).sort()).toEqual(Object.keys({ ...EVERY_SETTING, ...RELATIVE_BOUNDS }).sort())
    expect(Object.keys(themeProperties).sort()).toEqual(Object.keys(EVERY_SETTING.theme).sort())
  })

  it('declare settings version 1', () => {
    expect(properties.version.enum).toEqual([1])
    expect(DATEPICKER_CONFIG_VERSION).toBe(1)
  })

  it('have the same enum values', () => {
    expect(properties.calendarStartDay.enum).toEqual([...WEEKDAYS])
    expect((properties.blockedWeekdays.items as { enum: unknown }).enum).toEqual([...WEEKDAYS])
    expect((properties.highlightWeekdays.items as { enum: unknown }).enum).toEqual([...WEEKDAYS])
    expect(properties.dateFormat.enum).toEqual([...DATE_FORMATS])
    expect(properties.locale.enum).toEqual([...LOCALES])
    expect(properties.dateFormatCalendar.enum).toEqual([...CALENDAR_TITLE_FORMATS])
    expect(properties.monthHeaderPosition.enum).toEqual([...MONTH_HEADER_POSITIONS])
    expect(properties.popperPlacement.enum).toEqual([...POPPER_PLACEMENTS])
  })

  it('accepts a config that sets everything, and the default config', () => {
    expect(errorsFor(EVERY_SETTING)).toEqual([])
    expect(datePickerAdapter.validate(EVERY_SETTING)).toMatchObject({ valid: true, warnings: [] })
    expect(errorsFor(datePickerAdapter.defaultConfig)).toEqual([])
    expect(errorsFor({})).toEqual([])
  })

  it('accepts every setting with the bounds in days from today instead of dates', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 0, 1, 12))
    const { minDate: _min, maxDate: _max, ...withoutFixedBounds } = EVERY_SETTING
    expect(datePickerAdapter.validate({ ...withoutFixedBounds, ...RELATIVE_BOUNDS })).toMatchObject({ valid: true, warnings: [] })
    vi.useRealTimers()
  })

  it('gives every setting a description and an example', () => {
    const all = { ...properties, ...(themeProperties as Record<string, Record<string, unknown>>) }
    for (const [name, setting] of Object.entries(all)) {
      expect(setting.description, name).toEqual(expect.any(String))
      expect(setting.examples, name).toEqual([expect.anything()])
      expect(errorsFor(name in properties ? { [name]: (setting.examples as unknown[])[0] } : { theme: { [name]: (setting.examples as unknown[])[0] } }), name).toEqual([])
    }
  })
})

describe('datePickerAdapter.validate', () => {
  it.each([
    [{ version: 0 }, '"version" must be one of: 1.'],
    [{ version: 2, monthsShown: 9 }, '"version" is 2: these settings were saved by a newer version of the package, which reads up to version 1. Update the package to use them.'],
    [{ weekStart: 'monday' }, '"weekStart" is not a supported setting.'],
    [{ theme: { fontFamily: 'serif' } }, '"theme.fontFamily" is not a supported setting.'],
    [{ minDate: '2027-02-30' }, '"minDate" must be a real date written as YYYY-MM-DD.'],
    [{ minDate: 'next monday' }, '"minDate" must be a real date written as YYYY-MM-DD.'],
    [{ excludeDates: ['2027-01-01', '01/02/2027'] }, '"excludeDates[1]" must be a real date written as YYYY-MM-DD.'],
    [{ blockedWeekdays: ['sat'] }, '"blockedWeekdays[0]" must be one of: sunday, monday, tuesday, wednesday, thursday, friday, saturday.'],
    [{ blockedWeekdays: [...WEEKDAYS] }, '"blockedWeekdays" must leave at least one weekday pickable, so it can list at most six days.'],
    [{ monthsShown: 5 }, '"monthsShown" must be a whole number from 1 to 4.'],
    [{ calendarStartDay: 1 }, '"calendarStartDay" must be one of: sunday, monday, tuesday, wednesday, thursday, friday, saturday.'],
    [{ locale: 'en' }, '"locale" must be one of: en-GB, en-US, de, fr, es, nl.'],
    [{ dateFormat: 'yyyy' }, '"dateFormat" must be one of: yyyy-MM-dd, dd/MM/yyyy, MM/dd/yyyy, d MMM yyyy, EEEE, d MMMM yyyy.'],
    [{ inline: 'yes' }, '"inline" must be true or false.'],
    [{ placeholderText: 'x'.repeat(101) }, '"placeholderText" must be at most 100 characters long.'],
    [{ theme: { accentColor: 'red; background: url(x)' } }, '"theme.accentColor" must look like #0969da.'],
    [{ theme: { borderRadius: 99 } }, '"theme.borderRadius" must be a whole number from 0 to 24.'],
    [{ theme: 'dark' }, '"theme" must be an object.'],
    [{ minDate: '2027-02-01', maxDate: '2027-01-01' }, '"maxDate" (2027-01-01) must not be before "minDate" (2027-02-01).'],
    [{ excludeDateIntervals: [{ start: '2027-07-18', end: '2027-07-03' }] }, '"excludeDateIntervals[0].end" (2027-07-03) must not be before "start" (2027-07-18).'],
    [{ includeDateIntervals: [{ start: '2027-04-01' }] }, '"includeDateIntervals[0]" is missing the required setting "end".'],
    [{ excludeDateIntervals: [{ start: '2027-07-03', end: '18/07/2027' }] }, '"excludeDateIntervals[0].end" must be a real date written as YYYY-MM-DD.'],
    [{ holidays: [{ date: '2027-12-25', name: '' }] }, '"holidays[0].name" must not be empty.'],
    [{ minDate: '2027-01-01', minDaysFromToday: 0 }, '"minDaysFromToday" cannot be used together with "minDate"; use one or the other.'],
    [{ maxDate: '2027-01-01', maxDaysFromToday: 30 }, '"maxDaysFromToday" cannot be used together with "maxDate"; use one or the other.'],
    [{ minDaysFromToday: 10, maxDaysFromToday: 5 }, '"maxDaysFromToday" (5) must not be smaller than "minDaysFromToday" (10).'],
    [{ maxDaysFromToday: 3651 }, '"maxDaysFromToday" must be a whole number from -3650 to 3650.'],
    [{ minDaysFromToday: 1.5 }, '"minDaysFromToday" must be a whole number from -3650 to 3650.'],
    [{ yearlyHolidays: [{ month: 2, day: 30, name: 'Never' }] }, '"yearlyHolidays[0].day" (30) is not a day in month 2.'],
    [{ yearlyExcludedDates: [{ month: 4, day: 31 }] }, '"yearlyExcludedDates[0].day" (31) is not a day in month 4.'],
    [{ yearlyExcludedDates: [{ month: 13, day: 1 }] }, '"yearlyExcludedDates[0].month" must be a whole number from 1 to 12.'],
    [{ highlightWeekdays: ['fri'] }, '"highlightWeekdays[0]" must be one of: sunday, monday, tuesday, wednesday, thursday, friday, saturday.'],
    [{ todayButton: 'x'.repeat(51) }, '"todayButton" must be at most 50 characters long.'],
    [{ popperPlacement: 'under' }, '"popperPlacement" must be one of: top, top-start, top-end, bottom, bottom-start, bottom-end, left, left-start, left-end, right, right-start, right-end.'],
  ])('rejects %j', (value, message) => {
    expect(errorsFor(value)).toEqual([message])
  })

  it('warns about listed dates outside the range but still accepts the config', () => {
    const result = datePickerAdapter.validate({
      minDate: '2027-01-01',
      maxDate: '2027-01-31',
      excludeDates: ['2027-01-10', '2027-02-14'],
      highlightDates: ['2026-12-31'],
    })
    expect(result.valid).toBe(true)
    expect(result.valid && result.warnings).toEqual([
      {
        path: 'excludeDates[1]',
        message: '14 February 2027 is outside the dates people can pick, so blocking it has no effect.',
      },
      {
        path: 'highlightDates[0]',
        message: '31 December 2026 is outside the dates people can pick, so highlighting it has no effect.',
      },
    ])
  })

  // Config mode shows warnings to the admin as they are, so they name no settings.
  it('warns about settings that have no effect in plain words, with the same messages as the server', () => {
    const result = datePickerAdapter.validate({
      inline: true,
      showIcon: true,
      allowSameDay: true,
      minDate: '2027-01-01',
      maxDate: '2027-01-31',
      openToDate: '2027-03-01',
      includeDates: ['2027-02-02'],
      excludeDateIntervals: [{ start: '2027-02-01', end: '2027-02-14' }],
      holidays: [{ date: '2026-12-25', name: 'Christmas Day' }],
    })
    expect(result.valid && result.warnings.map((warning) => warning.message)).toEqual([
      '1 March 2027 is outside the dates people can pick, so opening the calendar there has no effect.',
      '2 February 2027 is outside the dates people can pick, so allowing it has no effect.',
      '1 February 2027 to 14 February 2027 is outside the dates people can pick, so blocking it has no effect.',
      'Christmas Day (25 December 2026) is outside the dates people can pick, so marking it as a holiday has no effect.',
      'Letting a range start and end on the same day only works when people pick a range of dates, so it has no effect.',
      'The calendar icon has no effect while the calendar is always shown on the page, because there is no pop-up.',
    ])
  })
})
