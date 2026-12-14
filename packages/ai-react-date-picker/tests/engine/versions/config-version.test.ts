import { createConfigValidator } from '../../../src/engine/validation/create-config-validator'
import { findUndoTarget, formatSavedAt, readVersions, sameConfig, type ListedVersion } from '../../../src/engine/versions/config-version'

type TestConfig = { size?: number; colors?: { a?: string; b?: string } }

const validate = createConfigValidator<TestConfig>({
  type: 'object',
  additionalProperties: false,
  properties: {
    size: { type: 'integer', minimum: 1, maximum: 4 },
    colors: { type: 'object', properties: { a: { type: 'string' }, b: { type: 'string' } } },
  },
})

const listed = (savedAt: string, config: TestConfig | null): ListedVersion<TestConfig> => ({
  savedAt,
  summary: savedAt,
  config,
  problems: [],
})

describe('readVersions', () => {
  it('treats a missing list as no versions', () => {
    expect(readVersions(undefined, validate)).toEqual({ versions: [], notAList: false })
    expect(readVersions(null, validate)).toEqual({ versions: [], notAList: false })
  })

  it('ignores anything that is not a list, and says so', () => {
    expect(readVersions({ savedAt: 'x' }, validate)).toEqual({ versions: [], notAList: true })
  })

  it('lists versions newest first and skips entries without a savedAt and summary', () => {
    const { versions } = readVersions(
      [
        { savedAt: '2026-12-10T09:00:00.000Z', summary: 'Older.', config: { size: 1 } },
        'not an entry',
        { summary: 'No time.', config: { size: 2 } },
        { savedAt: '2026-12-11T09:00:00.000Z', summary: 'Newer.', config: { size: 3 } },
        { savedAt: 'whenever', summary: 'Unreadable time.', config: { size: 4 } },
      ],
      validate,
    )
    expect(versions.map((version) => version.summary)).toEqual(['Newer.', 'Older.', 'Unreadable time.'])
    expect(versions[0]).toEqual({
      savedAt: '2026-12-11T09:00:00.000Z',
      summary: 'Newer.',
      config: { size: 3 },
      problems: [],
    })
  })

  it('lists a version with an invalid config without its config, and says why', () => {
    const { versions } = readVersions([{ savedAt: '2026-12-10T09:00:00.000Z', summary: 'Bad.', config: { size: 9 } }], validate)
    expect(versions[0].config).toBeNull()
    expect(versions[0].problems).toHaveLength(1)
    expect(versions[0].problems[0]).toMatch(/^"size" /)
  })
})

describe('findUndoTarget', () => {
  it('picks the newest version that differs from the kept config', () => {
    const versions = [listed('3', { size: 3 }), listed('2', null), listed('1', { size: 1 })]
    expect(findUndoTarget(versions, { size: 3 })?.savedAt).toBe('1')
    expect(findUndoTarget(versions, { size: 2 })?.savedAt).toBe('3')
  })

  it('finds nothing when every restorable version matches the kept config', () => {
    expect(findUndoTarget([listed('1', { size: 1 })], { size: 1 })).toBeUndefined()
    expect(findUndoTarget([], { size: 1 })).toBeUndefined()
  })
})

describe('sameConfig', () => {
  it('ignores the order of keys, also in nested objects', () => {
    expect(sameConfig({ size: 1, colors: { a: 'x', b: 'y' } }, { colors: { b: 'y', a: 'x' }, size: 1 })).toBe(true)
    expect(sameConfig({ size: 1 }, { size: 2 })).toBe(false)
  })

  it('ignores the settings version, so an unstamped config equals its stamped copy', () => {
    expect(sameConfig({ size: 1 }, { version: 1, size: 1 })).toBe(true)
    expect(findUndoTarget([listed('1', { version: 1, size: 1 } as TestConfig)], { size: 1 })).toBeUndefined()
  })

  it('keeps the order of list items', () => {
    expect(sameConfig({ list: [1, 2] }, { list: [2, 1] })).toBe(false)
  })
})

describe('formatSavedAt', () => {
  it('formats a readable time and returns anything else as it is', () => {
    expect(formatSavedAt('2026-12-11T09:00:00.000Z')).toContain('2026')
    expect(formatSavedAt('whenever')).toBe('whenever')
  })
})
