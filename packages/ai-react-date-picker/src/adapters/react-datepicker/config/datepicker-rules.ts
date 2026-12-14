import { format } from 'date-fns'
import type { ConfigRule, ValidationIssue } from '../../../engine/validation/validation-types'
import { isoToDate } from '../../../shared/iso-date'
import type { DatePickerConfig } from './datepicker-config'
import { monthDayExists, resolveBounds } from '../mapping/relative-dates'

// Rules the JSON Schema cannot express. ISO YYYY-MM-DD strings compare
// correctly as text, so no Date conversion is needed here. Warnings about
// bounds in days from today use the browser's today; the server uses its own
// date, so near midnight the two can differ by a day. The server twin is
// server/src/AiReactDatePicker.Server/DatePicker/DatePickerRules.cs; the shared cases
// in schemas/react-datepicker.config.cases.json keep the two in step.

const INTERVAL_SETTINGS = ['excludeDateIntervals', 'includeDateIntervals'] as const

const YEARLY_SETTINGS = ['yearlyHolidays', 'yearlyExcludedDates'] as const

/** Settings that only do something on a range picker (`selectsRange: true`). */
const RANGE_ONLY_SETTINGS = ['allowSameDay', 'swapRange', 'selectsDisabledDaysInRange', 'rangeSeparator'] as const

/** Settings for the popup that do nothing when the calendar is always open (`inline: true`). */
const POPUP_ONLY_SETTINGS = ['startOpen', 'withPortal', 'showIcon', 'popperPlacement'] as const

/** What listing a date or period in each setting does, for the warnings the admin reads. */
const LISTED_EFFECT = {
  includeDates: 'allowing it',
  excludeDates: 'blocking it',
  highlightDates: 'highlighting it',
  excludeDateIntervals: 'blocking it',
  includeDateIntervals: 'allowing it',
} as const

/** Plain names for the settings `settingsThatDoNothing` warns about, so the admin never reads a setting name. */
const PLAIN_NAMES: Record<(typeof RANGE_ONLY_SETTINGS)[number] | (typeof POPUP_ONLY_SETTINGS)[number], string> = {
  allowSameDay: 'Letting a range start and end on the same day',
  swapRange: 'Swapping a range picked backwards',
  selectsDisabledDaysInRange: 'Letting a range include blocked days',
  rangeSeparator: 'The text between the two dates',
  startOpen: 'Opening the calendar when the page loads',
  withPortal: 'Showing the calendar over the page',
  showIcon: 'The calendar icon',
  popperPlacement: 'Where the calendar pops up',
}

/** "2027-02-15" -> "15 February 2027". The server twin writes dates the same way. */
export function readableDate(iso: string): string {
  return format(isoToDate(iso), 'd MMMM yyyy')
}

export const minDateNotAfterMaxDate: ConfigRule<DatePickerConfig> = ({ minDate, maxDate }) =>
  minDate && maxDate && minDate > maxDate
    ? { errors: [{ path: 'maxDate', message: `(${maxDate}) must not be before "minDate" (${minDate}).` }] }
    : {}

export const intervalEndNotBeforeStart: ConfigRule<DatePickerConfig> = (config) => {
  const errors: ValidationIssue[] = []
  for (const key of INTERVAL_SETTINGS) {
    config[key]?.forEach(({ start, end }, index) => {
      if (end < start) {
        errors.push({ path: `${key}[${index}].end`, message: `(${end}) must not be before "start" (${start}).` })
      }
    })
  }
  return { errors }
}

/** A bound is set either as a date or in days from today, never both; and the relative bounds are in order. */
export const relativeBoundsConsistent: ConfigRule<DatePickerConfig> = (config) => {
  const errors: ValidationIssue[] = []
  for (const [relative, fixed] of [['minDaysFromToday', 'minDate'], ['maxDaysFromToday', 'maxDate']] as const) {
    if (config[relative] !== undefined && config[fixed] !== undefined) {
      errors.push({ path: relative, message: `cannot be used together with "${fixed}"; use one or the other.` })
    }
  }
  const { minDaysFromToday: min, maxDaysFromToday: max } = config
  if (min !== undefined && max !== undefined && max < min) {
    errors.push({ path: 'maxDaysFromToday', message: `(${max}) must not be smaller than "minDaysFromToday" (${min}).` })
  }
  return { errors }
}

/** A yearly date's day must exist in its month (29 February is allowed: leap years only). */
export const yearlyDatesExist: ConfigRule<DatePickerConfig> = (config) => {
  const errors: ValidationIssue[] = []
  for (const key of YEARLY_SETTINGS) {
    config[key]?.forEach((item, index) => {
      if (!monthDayExists(item)) {
        errors.push({ path: `${key}[${index}].day`, message: `(${item.day}) is not a day in month ${item.month}.` })
      }
    })
  }
  return { errors }
}

// Warnings are whole sentences in plain words, with no setting names: config mode shows them to the admin
// as they are. Their paths still say where each one is.

/**
 * A fixed bound against a relative one can leave no date to pick today; warn
 * but allow, since the relative bound moves. Depends on today's date.
 */
export const boundsLeavePickableDates: ConfigRule<DatePickerConfig> = (config) => {
  const mixed =
    (config.minDate !== undefined && config.maxDaysFromToday !== undefined) ||
    (config.minDaysFromToday !== undefined && config.maxDate !== undefined)
  if (!mixed) return {}
  const { min, max } = resolveBounds(config)
  if (!min || !max || max >= min) return {}
  const path = config.maxDate === undefined ? 'maxDaysFromToday' : 'maxDate'
  return {
    warnings: [
      {
        path,
        message: `Today the latest date people can pick (${readableDate(max)}) is before the earliest (${readableDate(min)}), so no date can be picked.`,
      },
    ],
  }
}

/**
 * Dates and periods wholly outside the min–max range do nothing; warn but allow.
 * A bound in days from today is worked out from today's date.
 */
export const listedDatesInsideRange: ConfigRule<DatePickerConfig> = (config) => {
  const { min: minDate, max: maxDate } = resolveBounds(config)
  if (!minDate && !maxDate) return {}

  const outside = (first: string, last = first) => (minDate && last < minDate) || (maxDate && first > maxDate)
  const warnings: ValidationIssue[] = []
  const warn = (path: string, what: string, effect: string) =>
    warnings.push({ path, message: `${what} is outside the dates people can pick, so ${effect} has no effect.` })

  if (config.openToDate && outside(config.openToDate)) {
    warn('openToDate', readableDate(config.openToDate), 'opening the calendar there')
  }
  for (const key of ['includeDates', 'excludeDates', 'highlightDates'] as const) {
    config[key]?.forEach((date, index) => {
      if (outside(date)) warn(`${key}[${index}]`, readableDate(date), LISTED_EFFECT[key])
    })
  }
  for (const key of INTERVAL_SETTINGS) {
    config[key]?.forEach(({ start, end }, index) => {
      if (outside(start, end)) {
        warn(`${key}[${index}]`, `${readableDate(start)} to ${readableDate(end)}`, LISTED_EFFECT[key])
      }
    })
  }
  config.holidays?.forEach(({ date, name }, index) => {
    if (outside(date)) warn(`holidays[${index}]`, `${name} (${readableDate(date)})`, 'marking it as a holiday')
  })
  return { warnings }
}

/** Range and popup settings that cannot take effect with the rest of the config; warn but allow. */
export const settingsThatDoNothing: ConfigRule<DatePickerConfig> = (config) => {
  const warnings: ValidationIssue[] = []
  if (!config.selectsRange) {
    for (const key of RANGE_ONLY_SETTINGS) {
      if (config[key] !== undefined && config[key] !== false) {
        warnings.push({
          path: key,
          message: `${PLAIN_NAMES[key]} only works when people pick a range of dates, so it has no effect.`,
        })
      }
    }
  }
  if (config.inline) {
    for (const key of POPUP_ONLY_SETTINGS) {
      if (config[key] !== undefined && config[key] !== false) {
        warnings.push({
          path: key,
          message: `${PLAIN_NAMES[key]} has no effect while the calendar is always shown on the page, because there is no pop-up.`,
        })
      }
    }
  }
  return { warnings }
}

export const DATEPICKER_RULES: ConfigRule<DatePickerConfig>[] = [
  minDateNotAfterMaxDate,
  intervalEndNotBeforeStart,
  relativeBoundsConsistent,
  yearlyDatesExist,
  boundsLeavePickableDates,
  listedDatesInsideRange,
  settingsThatDoNothing,
]
