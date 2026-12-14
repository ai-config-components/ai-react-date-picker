import type { OutputUnit, Schema } from '@cfworker/json-schema'
import type { ValidationIssue } from './validation-types'

// Keywords that only say "something inside did not match"; the inner error
// carries the useful detail, so these are skipped.
const WRAPPER_KEYWORDS = new Set([
  'properties',
  'items',
  'prefixItems',
  'false',
  'allOf',
  'anyOf',
  'oneOf',
  '$ref',
])

const UNKNOWN_PROPERTY = /^Property "(.+)" does not match additional properties schema\.$/

/**
 * Turns @cfworker/json-schema output into one plain-English issue per path,
 * using the schema itself (limits, enums, examples) to word the message.
 */
export function formatErrors(errors: OutputUnit[], schema: Schema): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const seenPaths = new Set<string>()

  const add = (path: string, message: string) => {
    if (seenPaths.has(path)) return
    seenPaths.add(path)
    issues.push({ path, message })
  }

  for (const error of errors) {
    if (error.keyword === 'additionalProperties') {
      const name = UNKNOWN_PROPERTY.exec(error.error)?.[1]
      if (name !== undefined) {
        add(joinPath(toPath(error.instanceLocation), name), 'is not a supported setting.')
      }
      continue
    }
    if (WRAPPER_KEYWORDS.has(error.keyword)) continue

    const subschema = resolvePointer(schema, parentPointer(error.keywordLocation))
    add(toPath(error.instanceLocation), describeKeyword(error, subschema))
  }

  return issues
}

/**
 * A schema may word its own message per keyword with `"x-messages": { "maxItems": "..." }`, when the
 * generated one would not say what the limit is for (for example "must leave at least one weekday pickable").
 */
function customMessage(s: Schema, keyword: string): string | undefined {
  const messages = (s as Record<string, unknown>)['x-messages']
  if (typeof messages !== 'object' || messages === null) return undefined
  const message = (messages as Record<string, unknown>)[keyword]
  return typeof message === 'string' ? message : undefined
}

function describeKeyword(error: OutputUnit, subschema: Schema | undefined): string {
  const s = subschema ?? {}
  const custom = customMessage(s, error.keyword)
  if (custom !== undefined) return custom
  switch (error.keyword) {
    case 'type':
      return `must be ${describeType(s)}.`
    case 'minimum':
    case 'maximum':
      return `must be ${describeType(s)}.`
    case 'format':
      return s.format === 'date'
        ? 'must be a real date written as YYYY-MM-DD.'
        : `must be in ${String(s.format)} format.`
    case 'enum':
      return `must be one of: ${(s.enum ?? []).map(String).join(', ')}.`
    case 'const':
      return `must be ${JSON.stringify(s.const)}.`
    case 'pattern':
      return Array.isArray(s.examples) && s.examples.length > 0
        ? `must look like ${String(s.examples[0])}.`
        : 'does not have the expected format.'
    case 'maxLength':
      return `must be at most ${s.maxLength} characters long.`
    case 'minLength':
      return s.minLength === 1 ? 'must not be empty.' : `must be at least ${s.minLength} characters long.`
    case 'maxItems':
      return `must list at most ${s.maxItems} items.`
    case 'minItems':
      return `must list at least ${s.minItems} items.`
    case 'uniqueItems':
      return 'must not list the same value twice.'
    case 'required':
      return error.error.replace(/^Instance does not have required property/, 'is missing the required setting')
    default:
      return error.error
  }
}

function describeType(s: Schema): string {
  const range = (unit: string) => {
    if (s.minimum !== undefined && s.maximum !== undefined) return `${unit} from ${s.minimum} to ${s.maximum}`
    if (s.minimum !== undefined) return `${unit} of at least ${s.minimum}`
    if (s.maximum !== undefined) return `${unit} of at most ${s.maximum}`
    return unit
  }
  switch (s.type) {
    case 'integer':
      return range('a whole number')
    case 'number':
      return range('a number')
    case 'boolean':
      return 'true or false'
    case 'string':
      return s.format === 'date' ? 'a date written as YYYY-MM-DD' : 'text'
    case 'array':
      return 'a list'
    case 'object':
      return 'an object'
    default:
      return `of type ${JSON.stringify(s.type)}`
  }
}

/** "#/theme/accentColor" -> "theme.accentColor"; "#/excludeDates/1" -> "excludeDates[1]". */
function toPath(instanceLocation: string): string {
  return decodePointer(instanceLocation).reduce(joinPath, '')
}

function joinPath(path: string, segment: string): string {
  if (/^\d+$/.test(segment)) return `${path}[${segment}]`
  return path ? `${path}.${segment}` : segment
}

function parentPointer(pointer: string): string {
  return pointer.slice(0, pointer.lastIndexOf('/'))
}

function decodePointer(pointer: string): string[] {
  return pointer
    .replace(/^#/, '')
    .split('/')
    .filter((segment) => segment !== '')
    .map((segment) => decodeURIComponent(segment).replace(/~1/g, '/').replace(/~0/g, '~'))
}

function resolvePointer(schema: Schema, pointer: string): Schema | undefined {
  let current: unknown = schema
  for (const segment of decodePointer(pointer)) {
    if (typeof current !== 'object' || current === null) return undefined
    current = (current as Record<string, unknown>)[segment]
  }
  return typeof current === 'object' && current !== null ? (current as Schema) : undefined
}
