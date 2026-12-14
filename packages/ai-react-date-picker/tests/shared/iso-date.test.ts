import { dateToIso, isIsoDate, isoToDate } from '../../src/shared/iso-date'

describe('isoToDate / dateToIso', () => {
  it('round-trips at local midnight', () => {
    const date = isoToDate('2026-03-29')
    expect(date.getFullYear()).toBe(2026)
    expect(date.getMonth()).toBe(2)
    expect(date.getDate()).toBe(29)
    expect(date.getHours()).toBe(0)
    expect(dateToIso(date)).toBe('2026-03-29')
  })
})

describe('isIsoDate', () => {
  it.each(['2027-01-01', '2028-02-29'])('accepts %s', (value) => {
    expect(isIsoDate(value)).toBe(true)
  })

  it.each([['2027-02-30'], ['2027-1-1'], ['01/01/2027'], [''], [' 2027-01-01'], [null], [20270101]])(
    'rejects %s',
    (value) => {
      expect(isIsoDate(value)).toBe(false)
    },
  )
})
