import type { Schema } from '@cfworker/json-schema'
import { createConfigValidator } from '../../../src/engine/validation/create-config-validator'
import { describeIssue } from '../../../src/engine/validation/validation-types'

type TestConfig = { from?: string; to?: string; count?: number }

const schema: Schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  additionalProperties: false,
  properties: {
    from: { type: 'string', format: 'date' },
    to: { type: 'string', format: 'date' },
    count: { type: 'integer', minimum: 1, maximum: 4 },
    tags: { type: 'array', items: { enum: ['a', 'b'] }, uniqueItems: true, maxItems: 2 },
    name: { type: 'string', maxLength: 5 },
    colour: { type: 'string', pattern: '^#[0-9a-f]{6}$', examples: ['#0969da'] },
    flag: { type: 'boolean' },
    nested: {
      type: 'object',
      additionalProperties: false,
      properties: { size: { type: 'integer', minimum: 0, maximum: 24 } },
    },
  },
}

const fromBeforeTo = (config: TestConfig) =>
  config.from && config.to && config.from > config.to
    ? { errors: [{ path: 'to', message: 'must not be before "from".' }] }
    : {}

const warnBigCount = (config: TestConfig) =>
  (config.count ?? 0) > 3 ? { warnings: [{ path: 'count', message: 'is large.' }] } : {}

const validate = createConfigValidator<TestConfig>(schema, [fromBeforeTo, warnBigCount])

const messages = (value: unknown) => {
  const result = validate(value)
  return result.valid ? [] : result.errors.map(describeIssue)
}

describe('createConfigValidator', () => {
  it('accepts a matching config and returns rule warnings', () => {
    expect(validate({ from: '2027-01-01', count: 4 })).toEqual({
      valid: true,
      config: { from: '2027-01-01', count: 4 },
      warnings: [{ path: 'count', message: 'is large.' }],
    })
  })

  it.each([
    [{ surprise: 1 }, '"surprise" is not a supported setting.'],
    [{ nested: { extra: true } }, '"nested.extra" is not a supported setting.'],
    [{ count: 2.5 }, '"count" must be a whole number from 1 to 4.'],
    [{ count: 9 }, '"count" must be a whole number from 1 to 4.'],
    [{ count: '2' }, '"count" must be a whole number from 1 to 4.'],
    [{ from: '2027-02-30' }, '"from" must be a real date written as YYYY-MM-DD.'],
    [{ from: 20270101 }, '"from" must be a date written as YYYY-MM-DD.'],
    [{ tags: ['a', 'z'] }, '"tags[1]" must be one of: a, b.'],
    [{ tags: ['a', 'a'] }, '"tags" must not list the same value twice.'],
    [{ name: 'too long' }, '"name" must be at most 5 characters long.'],
    [{ colour: 'red' }, '"colour" must look like #0969da.'],
    [{ flag: 'yes' }, '"flag" must be true or false.'],
    [{ nested: { size: 99 } }, '"nested.size" must be a whole number from 0 to 24.'],
  ])('rejects %j', (value, message) => {
    expect(messages(value)).toEqual([message])
  })

  it('reports every bad setting, once each', () => {
    expect(messages({ count: 0, colour: 'red', other: true })).toEqual([
      '"count" must be a whole number from 1 to 4.',
      '"colour" must look like #0969da.',
      '"other" is not a supported setting.',
    ])
  })

  it('runs rules only after the schema passes', () => {
    expect(messages({ from: '2027-02-01', to: '2027-01-01' })).toEqual(['"to" must not be before "from".'])
    expect(messages({ from: '2027-02-01', to: '2027-01-01', count: 0 })).toEqual([
      '"count" must be a whole number from 1 to 4.',
    ])
  })
})
