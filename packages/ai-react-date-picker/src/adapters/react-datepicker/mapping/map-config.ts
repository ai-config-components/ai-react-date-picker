import type { Day } from 'date-fns'
import { isoToDate } from '../../../shared/iso-date'
import {
  WEEKDAYS,
  type DateInterval,
  type DatePickerConfig,
  type DatePickerTheme,
  type Holiday,
  type Weekday,
} from '../config/datepicker-config'
import { resolveBounds, weekdayDates, yearlyDates, yearsToGenerate } from './relative-dates'

/** Settings whose value is handed to react-datepicker unchanged (booleans, numbers, enums and text). */
const PASS_THROUGH = [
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
  'showMonthDropdown',
  'showYearDropdown',
  'useShortMonthInDropdown',
  'yearDropdownItemNumber',
  'scrollableYearDropdown',
  'scrollableMonthYearDropdown',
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

type PassThroughProps = Pick<DatePickerConfig, (typeof PASS_THROUGH)[number]>

type DateRangeProp = { start: Date; end: Date }

/** react-datepicker types this as `true` or absent, never `false`. */
type MonthYearDropdownProp = { showMonthYearDropdown: true } | { showMonthYearDropdown?: never }

/** The react-datepicker props this adapter controls. */
export type MappedDatePickerProps = PassThroughProps & MonthYearDropdownProp & {
  selectsRange: boolean
  minDate?: Date
  maxDate?: Date
  openToDate?: Date
  includeDates?: Date[]
  excludeDates?: Date[]
  excludeDateIntervals?: DateRangeProp[]
  includeDateIntervals?: DateRangeProp[]
  highlightDates?: Date[]
  /** react-datepicker takes a holiday's date as an ISO `yyyy-MM-dd` string and parses it as local time. */
  holidays?: { date: string; holidayName: string }[]
  filterDate?: (date: Date) => boolean
  calendarStartDay?: Day
  dropdownMode?: 'select' | 'scroll'
}

/** CSS custom properties read by datepicker-theme.css. */
export type ThemeStyle = Partial<
  Record<'--ardp-accent' | '--ardp-background' | '--ardp-text' | '--ardp-radius', string>
>

export type MappedDatePicker = {
  props: MappedDatePickerProps
  themeStyle: ThemeStyle
}

/**
 * Turns a validated config into react-datepicker props: ISO strings become
 * Date objects (except holiday dates, which react-datepicker parses itself), weekday names become numbers or a filterDate function, and
 * the theme becomes CSS custom properties. Call only after validation.
 *
 * Bounds in days from today, highlighted weekdays and yearly dates are worked
 * out from `now` (the end user's local date); see relative-dates.ts
 * for the years generated.
 */
export function mapConfig(config: DatePickerConfig, now: Date = new Date()): MappedDatePicker {
  const passThrough = Object.fromEntries(PASS_THROUGH.map((key) => [key, config[key]])) as PassThroughProps
  const bounds = resolveBounds(config, now)
  const years = yearsToGenerate(bounds, now)

  const props: MappedDatePickerProps = {
    ...passThrough,
    selectsRange: config.selectsRange ?? false,
    minDate: optionalDate(bounds.min),
    maxDate: optionalDate(bounds.max),
    openToDate: optionalDate(config.openToDate),
    includeDates: config.includeDates?.map(isoToDate),
    excludeDates: merged(
      config.excludeDates?.map(isoToDate),
      config.yearlyExcludedDates && yearlyDates(config.yearlyExcludedDates, years).map(({ date }) => isoToDate(date)),
    ),
    excludeDateIntervals: config.excludeDateIntervals?.map(toDateRange),
    includeDateIntervals: config.includeDateIntervals?.map(toDateRange),
    highlightDates: merged(
      config.highlightDates?.map(isoToDate),
      config.highlightWeekdays && weekdayDates(config.highlightWeekdays.map(weekdayNumber), years),
    ),
    holidays: merged(
      config.holidays?.map(toHoliday),
      config.yearlyHolidays &&
        yearlyDates(config.yearlyHolidays, years).map(({ date, item }) => toHoliday({ date, name: item.name })),
    ),
    filterDate: buildFilterDate(config.blockedWeekdays),
    calendarStartDay:
      config.calendarStartDay === undefined
        ? undefined
        : (WEEKDAYS.indexOf(config.calendarStartDay) as Day),
    ...(config.showMonthYearDropdown ? { showMonthYearDropdown: true as const } : {}),
    dropdownMode: dropdownMode(config),
  }

  return { props: withoutUndefined(props), themeStyle: mapTheme(config.theme) }
}

/** Fixed and generated dates together; undefined when neither setting is set, an empty list when both are empty. */
function merged<T>(fixed: T[] | undefined, generated: T[] | undefined): T[] | undefined {
  return fixed === undefined && generated === undefined ? undefined : [...(fixed ?? []), ...(generated ?? [])]
}

function weekdayNumber(day: Weekday): number {
  return WEEKDAYS.indexOf(day)
}

function optionalDate(iso: string | undefined): Date | undefined {
  return iso === undefined ? undefined : isoToDate(iso)
}

function toDateRange({ start, end }: DateInterval): DateRangeProp {
  return { start: isoToDate(start), end: isoToDate(end) }
}

function toHoliday({ date, name }: Holiday) {
  return { date, holidayName: name }
}

/** Scrolling lists when a scrollable dropdown is asked for; otherwise plain selects, as before. */
function dropdownMode(config: DatePickerConfig): MappedDatePickerProps['dropdownMode'] {
  if (config.scrollableYearDropdown || config.scrollableMonthYearDropdown) return 'scroll'
  if (config.showMonthDropdown || config.showYearDropdown || config.showMonthYearDropdown) return 'select'
  return undefined
}

function buildFilterDate(blockedWeekdays: DatePickerConfig['blockedWeekdays']) {
  if (!blockedWeekdays?.length) return undefined
  const blocked = new Set(blockedWeekdays.map((day) => WEEKDAYS.indexOf(day)))
  return (date: Date) => !blocked.has(date.getDay())
}

function mapTheme(theme: DatePickerTheme | undefined): ThemeStyle {
  return withoutUndefined({
    '--ardp-accent': theme?.accentColor,
    '--ardp-background': theme?.backgroundColor,
    '--ardp-text': theme?.textColor,
    '--ardp-radius': theme?.borderRadius === undefined ? undefined : `${theme.borderRadius}px`,
  })
}

function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T
}
