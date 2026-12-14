// TypeScript view of schemas/react-datepicker.config.schema.json, the source
// of truth. Kept by hand; datepicker-schema.test.ts fails if the two disagree.
// Data only: ISO YYYY-MM-DD dates, enums, numbers, booleans, text and hex colours.

export const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const

export type Weekday = (typeof WEEKDAYS)[number]

export const DATE_FORMATS = [
  'yyyy-MM-dd',
  'dd/MM/yyyy',
  'MM/dd/yyyy',
  'd MMM yyyy',
  'EEEE, d MMMM yyyy',
] as const

export type DateFormat = (typeof DATE_FORMATS)[number]

/** Formats for the month title above the days. */
export const CALENDAR_TITLE_FORMATS = ['LLLL yyyy', 'LLL yyyy', 'MM/yyyy', 'yyyy-MM'] as const

export type CalendarTitleFormat = (typeof CALENDAR_TITLE_FORMATS)[number]

export const LOCALES = ['en-GB', 'en-US', 'de', 'fr', 'es', 'nl'] as const

export type Locale = (typeof LOCALES)[number]

export const MONTH_HEADER_POSITIONS = ['top', 'middle', 'bottom'] as const

export type MonthHeaderPosition = (typeof MONTH_HEADER_POSITIONS)[number]

export const POPPER_PLACEMENTS = [
  'top',
  'top-start',
  'top-end',
  'bottom',
  'bottom-start',
  'bottom-end',
  'left',
  'left-start',
  'left-end',
  'right',
  'right-start',
  'right-end',
] as const

export type PopperPlacement = (typeof POPPER_PLACEMENTS)[number]

/** A period of days; both ends are included and `end` is not before `start`. */
export type DateInterval = {
  start: string
  end: string
}

export type Holiday = {
  date: string
  name: string
}

/** A day that repeats every year. It exists in that month; 29 February applies in leap years only. */
export type MonthDay = {
  month: number
  day: number
}

export type YearlyHoliday = MonthDay & {
  name: string
}

export type DatePickerTheme = {
  accentColor?: string
  backgroundColor?: string
  textColor?: string
  borderRadius?: number
}

/** A config that has passed validation. See the schema for each setting's description. */
export type DatePickerConfig = {
  /** The settings version, set by the library on Keep, never by the AI. Missing means 1, from before configs recorded it. */
  version?: 1

  // Which dates can be picked
  selectsRange?: boolean
  allowSameDay?: boolean
  swapRange?: boolean
  selectsDisabledDaysInRange?: boolean
  minDate?: string
  maxDate?: string
  /** Days from the end user's today; worked out when the picker renders, so it never goes stale. */
  minDaysFromToday?: number
  maxDaysFromToday?: number
  openToDate?: string
  includeDates?: string[]
  excludeDates?: string[]
  excludeDateIntervals?: DateInterval[]
  includeDateIntervals?: DateInterval[]
  highlightDates?: string[]
  holidays?: Holiday[]
  blockedWeekdays?: Weekday[]
  highlightWeekdays?: Weekday[]
  yearlyHolidays?: YearlyHoliday[]
  yearlyExcludedDates?: MonthDay[]

  // How the calendar looks
  monthsShown?: number
  showPreviousMonths?: boolean
  monthHeaderPosition?: MonthHeaderPosition
  calendarStartDay?: Weekday
  locale?: Locale
  inline?: boolean
  fixedHeight?: boolean
  peekNextMonth?: boolean
  showWeekNumbers?: boolean
  weekLabel?: string
  useWeekdaysShort?: boolean
  dateFormat?: DateFormat
  dateFormatCalendar?: CalendarTitleFormat
  showMonthDropdown?: boolean
  showYearDropdown?: boolean
  showMonthYearDropdown?: boolean
  useShortMonthInDropdown?: boolean
  yearDropdownItemNumber?: number
  scrollableYearDropdown?: boolean
  scrollableMonthYearDropdown?: boolean
  forceShowMonthNavigation?: boolean
  showDisabledMonthNavigation?: boolean
  todayButton?: string
  isClearable?: boolean
  placeholderText?: string
  showIcon?: boolean
  toggleCalendarOnIconClick?: boolean
  showPopperArrow?: boolean
  popperPlacement?: PopperPlacement
  withPortal?: boolean
  rangeSeparator?: string

  // How it behaves
  shouldCloseOnSelect?: boolean
  closeOnScroll?: boolean
  startOpen?: boolean
  preventOpenOnFocus?: boolean
  strictParsing?: boolean
  enableTabLoop?: boolean

  // Labels
  clearButtonTitle?: string
  previousMonthButtonLabel?: string
  nextMonthButtonLabel?: string
  previousYearButtonLabel?: string
  nextYearButtonLabel?: string
  previousMonthAriaLabel?: string
  nextMonthAriaLabel?: string
  previousYearAriaLabel?: string
  nextYearAriaLabel?: string
  ariaLabelClose?: string
  chooseDayAriaLabelPrefix?: string
  disabledDayAriaLabelPrefix?: string
  weekAriaLabelPrefix?: string
  monthAriaLabelPrefix?: string

  theme?: DatePickerTheme
}
