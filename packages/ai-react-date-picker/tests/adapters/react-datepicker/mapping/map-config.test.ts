import { isoToDate } from '../../../../src/shared/iso-date'
import type { DatePickerConfig } from '../../../../src/adapters/react-datepicker/config/datepicker-config'
import { EVERY_SETTING } from '../every-setting.fixture'
import { mapConfig } from '../../../../src/adapters/react-datepicker/mapping/map-config'

/** Settings handed to react-datepicker unchanged, under the same name. */
const PASS_THROUGH_SETTINGS = [
  'allowSameDay',
  'swapRange',
  'selectsDisabledDaysInRange',
  'monthsShown',
  'showPreviousMonths',
  'monthHeaderPosition',
  'locale',
  'inline',
  'fixedHeight',
  'peekNextMonth',
  'showWeekNumbers',
  'weekLabel',
  'useWeekdaysShort',
  'dateFormat',
  'dateFormatCalendar',
  'useShortMonthInDropdown',
  'yearDropdownItemNumber',
  'forceShowMonthNavigation',
  'showDisabledMonthNavigation',
  'todayButton',
  'isClearable',
  'placeholderText',
  'showIcon',
  'toggleCalendarOnIconClick',
  'showPopperArrow',
  'popperPlacement',
  'withPortal',
  'rangeSeparator',
  'shouldCloseOnSelect',
  'closeOnScroll',
  'startOpen',
  'preventOpenOnFocus',
  'strictParsing',
  'enableTabLoop',
  'clearButtonTitle',
  'previousMonthButtonLabel',
  'nextMonthButtonLabel',
  'previousYearButtonLabel',
  'nextYearButtonLabel',
  'previousMonthAriaLabel',
  'nextMonthAriaLabel',
  'previousYearAriaLabel',
  'nextYearAriaLabel',
  'ariaLabelClose',
  'chooseDayAriaLabelPrefix',
  'disabledDayAriaLabelPrefix',
  'weekAriaLabelPrefix',
  'monthAriaLabelPrefix',
] as const satisfies (keyof DatePickerConfig)[]

describe('mapConfig', () => {
  it('maps an empty config to a plain single-date picker', () => {
    expect(mapConfig({})).toEqual({ props: { selectsRange: false }, themeStyle: {} })
  })

  it('converts ISO date strings to Date objects', () => {
    const { props } = mapConfig({
      minDate: '2027-01-01',
      maxDate: '2027-01-31',
      excludeDates: ['2027-01-15', '2027-01-16'],
      highlightDates: ['2027-01-20'],
    })
    expect(props.minDate).toEqual(isoToDate('2027-01-01'))
    expect(props.maxDate).toEqual(isoToDate('2027-01-31'))
    expect(props.excludeDates).toEqual([isoToDate('2027-01-15'), isoToDate('2027-01-16')])
    expect(props.highlightDates).toEqual([isoToDate('2027-01-20')])
  })

  it('builds filterDate from blocked weekdays', () => {
    const filterDate = mapConfig({ blockedWeekdays: ['saturday', 'sunday'] }).props.filterDate!
    expect(filterDate(isoToDate('2026-12-12'))).toBe(false) // Saturday
    expect(filterDate(isoToDate('2026-12-13'))).toBe(false) // Sunday
    expect(filterDate(isoToDate('2026-12-14'))).toBe(true) // Monday
  })

  it('adds no filterDate for an empty weekday list', () => {
    expect(mapConfig({ blockedWeekdays: [] }).props.filterDate).toBeUndefined()
  })

  it('maps simple options, weekday start and locale', () => {
    expect(
      mapConfig({
        selectsRange: true,
        monthsShown: 2,
        calendarStartDay: 'monday',
        locale: 'de',
        inline: true,
        dateFormat: 'dd/MM/yyyy',
        showYearDropdown: true,
        isClearable: true,
        placeholderText: 'Pick a date',
      }).props,
    ).toEqual({
      selectsRange: true,
      monthsShown: 2,
      calendarStartDay: 1,
      locale: 'de',
      inline: true,
      dateFormat: 'dd/MM/yyyy',
      showYearDropdown: true,
      dropdownMode: 'select',
      isClearable: true,
      placeholderText: 'Pick a date',
    })
  })

  it.each(PASS_THROUGH_SETTINGS)('passes %s to react-datepicker unchanged', (setting) => {
    const value = EVERY_SETTING[setting]
    expect(mapConfig({ [setting]: value }).props).toEqual({ selectsRange: false, [setting]: value })
  })

  it('passes false values on, so a setting can be turned off', () => {
    expect(mapConfig({ showPopperArrow: false, shouldCloseOnSelect: false, enableTabLoop: false }).props).toEqual({
      selectsRange: false,
      showPopperArrow: false,
      shouldCloseOnSelect: false,
      enableTabLoop: false,
    })
  })

  it('converts openToDate and includeDates to Date objects', () => {
    const { props } = mapConfig({ openToDate: '2027-06-01', includeDates: ['2027-03-06', '2027-03-13'] })
    expect(props.openToDate).toEqual(isoToDate('2027-06-01'))
    expect(props.includeDates).toEqual([isoToDate('2027-03-06'), isoToDate('2027-03-13')])
  })

  it('converts date intervals to Date pairs', () => {
    const { props } = mapConfig({
      excludeDateIntervals: [{ start: '2027-07-03', end: '2027-07-18' }],
      includeDateIntervals: [{ start: '2027-04-01', end: '2027-04-30' }],
    })
    expect(props.excludeDateIntervals).toEqual([{ start: isoToDate('2027-07-03'), end: isoToDate('2027-07-18') }])
    expect(props.includeDateIntervals).toEqual([{ start: isoToDate('2027-04-01'), end: isoToDate('2027-04-30') }])
  })

  it('renames a holiday\'s name to holidayName and keeps its ISO date, which react-datepicker parses', () => {
    expect(mapConfig({ holidays: [{ date: '2027-12-25', name: 'Christmas Day' }] }).props.holidays).toEqual([
      { date: '2027-12-25', holidayName: 'Christmas Day' },
    ])
  })

  it('sets showMonthYearDropdown only when it is true, as react-datepicker expects', () => {
    expect(mapConfig({ showMonthYearDropdown: true }).props).toEqual({
      selectsRange: false,
      showMonthYearDropdown: true,
      dropdownMode: 'select',
    })
    expect(mapConfig({ showMonthYearDropdown: false }).props).toEqual({ selectsRange: false })
  })

  it.each([
    [{ showYearDropdown: true, scrollableYearDropdown: true }, 'scroll'],
    [{ showMonthYearDropdown: true, scrollableMonthYearDropdown: true }, 'scroll'],
    [{ showMonthDropdown: true }, 'select'],
    [{ showMonthYearDropdown: true }, 'select'],
    [{ scrollableYearDropdown: false, showYearDropdown: true }, 'select'],
  ] as [DatePickerConfig, string][])('sets dropdownMode for %j to %s', (config, mode) => {
    const { props } = mapConfig(config)
    expect(props.dropdownMode).toBe(mode)
    expect(props.scrollableYearDropdown).toBe(config.scrollableYearDropdown)
    expect(props.scrollableMonthYearDropdown).toBe(config.scrollableMonthYearDropdown)
  })

  it('maps the theme to CSS custom properties', () => {
    expect(
      mapConfig({
        theme: { accentColor: '#0969da', backgroundColor: '#fff', textColor: '#1f2328', borderRadius: 0 },
      }).themeStyle,
    ).toEqual({
      '--ardp-accent': '#0969da',
      '--ardp-background': '#fff',
      '--ardp-text': '#1f2328',
      '--ardp-radius': '0px',
    })
  })
})
