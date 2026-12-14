import { addDays, getDaysInMonth, startOfDay } from 'date-fns'
import { dateToIso, isoToDate } from '../../../shared/iso-date'
import type { DatePickerConfig, MonthDay } from '../config/datepicker-config'

// Settings that are worked out from the end user's today when the picker
// renders, so saved configs never go stale: bounds in days from today, and dates that repeat every
// year. "Today" is the browser's local date. The server works out the same
// bounds from its own date for rule warnings (DatePickerRules.cs).

/** The years generated before and after today's year when no bound limits them. */
export const YEARS_BEFORE_TODAY = 1
export const YEARS_AFTER_TODAY = 10
/** At most this many years are generated, so a wide fixed window stays cheap. */
export const MAX_YEARS = YEARS_BEFORE_TODAY + YEARS_AFTER_TODAY + 1

/** The days in each month, with 29 for February: 29 February is allowed and applies in leap years only. */
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const

/** True when the day exists in that month in at least some years. */
export function monthDayExists({ month, day }: MonthDay): boolean {
  return day <= DAYS_IN_MONTH[month - 1]
}

/** The end user's today, at local midnight. */
export function today(now: Date = new Date()): Date {
  return startOfDay(now)
}

/** Today plus a whole number of days, as YYYY-MM-DD. */
export function daysFromToday(days: number, now: Date = new Date()): string {
  return dateToIso(addDays(today(now), days))
}

export type Bounds = { min?: string; max?: string }

/** The pickable range as ISO dates: the fixed bound, or the relative one worked out from today. */
export function resolveBounds(config: DatePickerConfig, now: Date = new Date()): Bounds {
  return {
    min: config.minDate ?? relative(config.minDaysFromToday, now),
    max: config.maxDate ?? relative(config.maxDaysFromToday, now),
  }
}

function relative(days: number | undefined, now: Date): string | undefined {
  return days === undefined ? undefined : daysFromToday(days, now)
}

/**
 * The years to generate repeating dates for: today's year from one year back to
 * ten ahead, narrowed to the bounds. When the bounds lie wholly outside that
 * span, the years of the bounds themselves, at most MAX_YEARS of them.
 */
export function yearsToGenerate(bounds: Bounds, now: Date = new Date()): number[] {
  const year = now.getFullYear()
  const minYear = bounds.min === undefined ? undefined : Number(bounds.min.slice(0, 4))
  const maxYear = bounds.max === undefined ? undefined : Number(bounds.max.slice(0, 4))

  let first = Math.max(year - YEARS_BEFORE_TODAY, minYear ?? -Infinity)
  let last = Math.min(year + YEARS_AFTER_TODAY, maxYear ?? Infinity)
  if (first > last) {
    first = minYear ?? (maxYear as number) - MAX_YEARS + 1
    last = Math.min(maxYear ?? Infinity, first + MAX_YEARS - 1)
  }
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index)
}

/** Each month and day in each year, as ISO dates; 29 February only in leap years. */
export function yearlyDates<T extends MonthDay>(items: T[], years: number[]): { date: string; item: T }[] {
  return years.flatMap((year) =>
    items
      .filter(({ month, day }) => day <= getDaysInMonth(new Date(year, month - 1, 1)))
      .map((item) => ({ date: dateToIso(new Date(year, item.month - 1, item.day)), item })),
  )
}

/** Every date in the given years that falls on one of the weekdays (0 = Sunday). */
export function weekdayDates(weekdays: number[], years: number[]): Date[] {
  if (weekdays.length === 0 || years.length === 0) return []
  const wanted = new Set(weekdays)
  const dates: Date[] = []
  const end = isoToDate(`${years[years.length - 1]}-12-31`)
  for (let date = isoToDate(`${years[0]}-01-01`); date <= end; date = addDays(date, 1)) {
    if (wanted.has(date.getDay())) dates.push(date)
  }
  return dates
}
