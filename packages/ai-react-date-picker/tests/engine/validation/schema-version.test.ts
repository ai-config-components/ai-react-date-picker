import type { Schema } from '@cfworker/json-schema'
import { createConfigValidator } from '../../../src/engine/validation/create-config-validator'
import { newerVersionIssue, schemaVersion, withVersion, withoutVersion } from '../../../src/engine/validation/schema-version'
import { describeIssue } from '../../../src/engine/validation/validation-types'

const versioned: Schema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    version: { enum: [2] },
    size: { type: 'integer', minimum: 1, maximum: 4 },
  },
}

describe('schemaVersion', () => {
  it('reads the one value of properties.version.enum', () => {
    expect(schemaVersion(versioned)).toBe(2)
  })

  it('is undefined when the schema declares no whole-number version', () => {
    expect(schemaVersion({ type: 'object', properties: { size: { type: 'integer' } } })).toBeUndefined()
    expect(schemaVersion({ type: 'object', properties: { version: { enum: ['2'] } } })).toBeUndefined()
    expect(schemaVersion({ type: 'object', properties: { version: { enum: [1, 2] } } })).toBeUndefined()
    expect(schemaVersion({ type: 'object' })).toBeUndefined()
  })
})

describe('newerVersionIssue', () => {
  it('reports only a whole number above the current version', () => {
    expect(newerVersionIssue({ version: 3 }, 2)).toEqual({ path: 'version', message: expect.stringContaining('newer version') })
    expect(newerVersionIssue({ version: 2 }, 2)).toBeUndefined()
    expect(newerVersionIssue({ version: 1 }, 2)).toBeUndefined()
    expect(newerVersionIssue({}, 2)).toBeUndefined()
    expect(newerVersionIssue({ version: '3' }, 2)).toBeUndefined()
    expect(newerVersionIssue({ version: 2.5 }, 2)).toBeUndefined()
    expect(newerVersionIssue([3], 2)).toBeUndefined()
    expect(newerVersionIssue(null, 2)).toBeUndefined()
  })
})

describe('createConfigValidator with a versioned schema', () => {
  const validate = createConfigValidator(versioned)

  it('accepts the current version and a config without one', () => {
    expect(validate({ version: 2, size: 1 }).valid).toBe(true)
    expect(validate({ size: 1 }).valid).toBe(true)
  })

  it('reports a newer version alone, without checking the other settings', () => {
    const result = validate({ version: 3, size: 9, renamed: true })
    expect(result.valid).toBe(false)
    expect(!result.valid && result.errors.map(describeIssue)).toEqual([
      '"version" is 3: these settings were saved by a newer version of the package, which reads up to version 2. Update the package to use them.',
    ])
  })

  it('reports an older or malformed version through the schema', () => {
    const result = validate({ version: 1 })
    expect(!result.valid && result.errors.map(describeIssue)).toEqual(['"version" must be one of: 2.'])
  })

  it('does not check versions when the schema declares none', () => {
    const plain = createConfigValidator({ type: 'object', properties: { version: { type: 'integer' } } })
    expect(plain({ version: 99 }).valid).toBe(true)
  })
})

describe('withVersion and withoutVersion', () => {
  it('sets the version as the first key, replacing any other', () => {
    const stamped = withVersion({ size: 1, version: 7 }, 2)
    expect(stamped).toEqual({ version: 2, size: 1 })
    expect(Object.keys(stamped)).toEqual(['version', 'size'])
  })

  it('does not change the config it is given', () => {
    const config = { size: 1 }
    withVersion(config, 2)
    expect(config).toEqual({ size: 1 })
  })

  it('removes only the top-level version', () => {
    expect(withoutVersion({ version: 2, size: 1, nested: { version: 5 } })).toEqual({ size: 1, nested: { version: 5 } })
    expect(withoutVersion('text')).toBe('text')
  })
})
