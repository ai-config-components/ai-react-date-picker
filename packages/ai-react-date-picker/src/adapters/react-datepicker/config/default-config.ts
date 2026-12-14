import type { DatePickerConfig } from './datepicker-config'

/**
 * The config the demo starts with. Its range is in days from today and its blocked days repeat every
 * year, so the demo always has dates to pick, whatever day it is opened.
 */
export const DEFAULT_CONFIG: DatePickerConfig = {
  inline: true,
  monthsShown: 1,
  locale: 'en-GB',
  calendarStartDay: 'monday',
  blockedWeekdays: ['saturday', 'sunday'],
  minDaysFromToday: 1,
  maxDaysFromToday: 90,
  yearlyExcludedDates: [
    { month: 1, day: 1 },
    { month: 12, day: 25 },
    { month: 12, day: 26 },
  ],
  dateFormat: 'dd/MM/yyyy',
  placeholderText: 'Choose a date',
  theme: {
    accentColor: '#0969da',
    borderRadius: 8,
  },
}
