import { dateToIso } from '@package-src/shared/iso-date'

const WEDNESDAY = 3

// Weeks after the first booked Wednesday: two close together, then spread out, as real bookings fall.
const WEEK_OFFSETS = [0, 1, 3, 5]

/**
 * Stands in for the customer's own booking data: days that are fully booked, as YYYY-MM-DD.
 * They are Wednesdays from a week after `today`, so they never fall on the admin's blocked weekends
 * and all sit inside the starting config's 90-day window, whatever day the demo is opened.
 */
export function bookedDates(today: Date): string[] {
  const daysToWednesday = (WEDNESDAY - today.getDay() + 7) % 7
  const first = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7 + daysToWednesday)
  return WEEK_OFFSETS.map((weeks) =>
    dateToIso(new Date(first.getFullYear(), first.getMonth(), first.getDate() + weeks * 7)),
  )
}
