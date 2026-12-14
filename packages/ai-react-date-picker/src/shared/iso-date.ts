import { format, parse } from 'date-fns'

const ISO_FORMAT = 'yyyy-MM-dd'

/** YYYY-MM-DD to a Date at local midnight. Call only on validated dates. */
export function isoToDate(value: string): Date {
  return parse(value, ISO_FORMAT, new Date(0))
}

/** A Date to YYYY-MM-DD in local time. */
export function dateToIso(date: Date): string {
  return format(date, ISO_FORMAT)
}

const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/** True for a real calendar date written as YYYY-MM-DD (so not "2027-02-30"). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_PATTERN.test(value)) return false
  const date = isoToDate(value)
  return !Number.isNaN(date.getTime()) && dateToIso(date) === value
}
