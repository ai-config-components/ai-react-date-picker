import sharedCases from '../../../../../../schemas/react-datepicker.config.cases.json'
import { isoToDate } from '../../../../src/shared/iso-date'
import { datePickerAdapter } from '../../../../src/adapters/react-datepicker/datepicker-adapter'

// The same file is loaded by the .NET tests (server/tests), so the browser and
// the server handler agree on what a valid config is, where it is wrong, and
// which allowed settings have no effect (warnings). A case with "today" is
// checked on that date, because its warnings depend on it.

type SharedCase = {
  name: string
  today?: string
  config: unknown
  valid: boolean
  errorPaths?: string[]
  warningPaths?: string[]
}

const cases = (sharedCases as { cases: SharedCase[] }).cases.map((c) => [c.name, c] as const)

describe('shared validation cases (schemas/react-datepicker.config.cases.json)', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each(cases)('%s', (_name, { today, config, valid, errorPaths = [], warningPaths = [] }) => {
    if (today) {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(isoToDate(today).setHours(12))
    }
    const result = datePickerAdapter.validate(config)
    expect(result.valid).toBe(valid)
    expect(result.valid ? [] : result.errors.map((issue) => issue.path)).toEqual(errorPaths)
    expect(result.valid ? result.warnings.map((issue) => issue.path) : []).toEqual(warningPaths)
  })
})
