import { isIsoDate, isoToDate } from '../../../shared/iso-date'

/** A picked range as ISO `YYYY-MM-DD` strings; `null` for an end (or start) not picked yet. */
export type DateRangeValue = [start: string | null, end: string | null]

/** The picker's value: one ISO date (or `null`) for a single-date picker, a pair for a range picker. */
export type DatePickerValue = string | null | DateRangeValue

/** A single-date value from any value: a range keeps its start; anything not a real ISO date becomes `null`. */
export function toSingleValue(value: DatePickerValue | undefined): string | null {
  const candidate = Array.isArray(value) ? value[0] : value
  return isIsoDate(candidate) ? candidate : null
}

/** A range value from any value: a single date becomes the start; anything not a real ISO date becomes `null`. */
export function toRangeValue(value: DatePickerValue | undefined): DateRangeValue {
  const [start, end] = Array.isArray(value) ? value : [value, null]
  return [isIsoDate(start) ? start : null, isIsoDate(end) ? end : null]
}

export function isoToDateOrNull(value: string | null): Date | null {
  return value === null ? null : isoToDate(value)
}
