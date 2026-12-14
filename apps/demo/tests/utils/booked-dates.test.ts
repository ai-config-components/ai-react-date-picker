import { DEFAULT_CONFIG } from '@package-src/adapters/react-datepicker/config/default-config'
import { isoToDate } from '@package-src/shared/iso-date'
import { bookedDates } from '../../src/utils/booked-dates'

const DAY_MS = 24 * 60 * 60 * 1000
const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY_MS)

describe('bookedDates', () => {
  it('starts from the Wednesday a week or more after today', () => {
    expect(bookedDates(new Date(2026, 11, 14))).toEqual(['2026-12-23', '2026-12-30', '2027-01-13', '2027-01-27'])
  })

  it('counts a Wednesday today as a week away', () => {
    expect(bookedDates(new Date(2026, 11, 16))[0]).toBe('2026-12-23')
  })

  it.each(Array.from({ length: 7 }, (_, offset) => new Date(2027, 1, 22 + offset)))(
    'gives weekdays inside the starting config window from %s',
    (today) => {
      for (const iso of bookedDates(today)) {
        const date = isoToDate(iso)
        expect(date.getDay()).toBe(3)
        expect(daysBetween(today, date)).toBeGreaterThanOrEqual(DEFAULT_CONFIG.minDaysFromToday ?? 0)
        expect(daysBetween(today, date)).toBeLessThanOrEqual(DEFAULT_CONFIG.maxDaysFromToday ?? Infinity)
      }
    },
  )
})
