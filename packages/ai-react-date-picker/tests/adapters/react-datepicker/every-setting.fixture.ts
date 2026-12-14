import type { DatePickerConfig } from '../../../src/adapters/react-datepicker/config/datepicker-config'

// One value for every setting. `satisfies Required<...>` makes the compiler
// fail if a key is missing from, or extra to, the TypeScript type. The values
// fit together, so the config validates with no errors and no warnings: the
// picker is a popup (not inline) so the popup-only settings count.
//
// The bounds in days from today cannot be set together with minDate and
// maxDate, so they are in RELATIVE_BOUNDS; EVERY_SETTING with RELATIVE_BOUNDS
// in place of minDate and maxDate is also a valid config.
export const RELATIVE_BOUNDS = {
  minDaysFromToday: 0,
  maxDaysFromToday: 365,
} satisfies Required<Pick<DatePickerConfig, RelativeBound>>

type RelativeBound = 'minDaysFromToday' | 'maxDaysFromToday'

export const EVERY_SETTING = {
  version: 1,
  selectsRange: true,
  allowSameDay: true,
  swapRange: true,
  selectsDisabledDaysInRange: true,
  minDate: '2027-01-01',
  maxDate: '2027-12-31',
  openToDate: '2027-06-01',
  includeDates: ['2027-06-01', '2027-06-02', '2027-07-20'],
  excludeDates: ['2027-12-25'],
  excludeDateIntervals: [{ start: '2027-07-03', end: '2027-07-18' }],
  includeDateIntervals: [{ start: '2027-06-01', end: '2027-08-31' }],
  highlightDates: ['2027-06-01'],
  holidays: [{ date: '2027-06-14', name: "King's Birthday" }],
  blockedWeekdays: ['saturday', 'sunday'],
  highlightWeekdays: ['friday'],
  yearlyHolidays: [{ month: 12, day: 25, name: 'Christmas Day' }],
  yearlyExcludedDates: [{ month: 1, day: 1 }],
  monthsShown: 2,
  showPreviousMonths: true,
  monthHeaderPosition: 'middle',
  calendarStartDay: 'monday',
  locale: 'en-GB',
  inline: false,
  fixedHeight: true,
  peekNextMonth: true,
  showWeekNumbers: true,
  weekLabel: 'Wk',
  useWeekdaysShort: true,
  dateFormat: 'dd/MM/yyyy',
  dateFormatCalendar: 'LLL yyyy',
  showMonthDropdown: true,
  showYearDropdown: true,
  showMonthYearDropdown: true,
  useShortMonthInDropdown: true,
  yearDropdownItemNumber: 10,
  scrollableYearDropdown: true,
  scrollableMonthYearDropdown: true,
  forceShowMonthNavigation: true,
  showDisabledMonthNavigation: true,
  todayButton: 'Today',
  isClearable: true,
  placeholderText: 'Choose a date',
  showIcon: true,
  toggleCalendarOnIconClick: true,
  showPopperArrow: false,
  popperPlacement: 'bottom-start',
  withPortal: true,
  rangeSeparator: ' to ',
  shouldCloseOnSelect: false,
  closeOnScroll: true,
  startOpen: true,
  preventOpenOnFocus: true,
  strictParsing: true,
  enableTabLoop: false,
  clearButtonTitle: 'Clear date',
  previousMonthButtonLabel: 'Previous month',
  nextMonthButtonLabel: 'Next month',
  previousYearButtonLabel: 'Previous year',
  nextYearButtonLabel: 'Next year',
  previousMonthAriaLabel: 'Go to the previous month',
  nextMonthAriaLabel: 'Go to the next month',
  previousYearAriaLabel: 'Go to the previous year',
  nextYearAriaLabel: 'Go to the next year',
  ariaLabelClose: 'Clear the date',
  chooseDayAriaLabelPrefix: 'Choose',
  disabledDayAriaLabelPrefix: 'Not available',
  weekAriaLabelPrefix: 'week',
  monthAriaLabelPrefix: 'month',
  theme: { accentColor: '#0969da', backgroundColor: '#ffffff', textColor: '#1f2328', borderRadius: 8 },
} satisfies Required<Omit<DatePickerConfig, RelativeBound>>
