import { Validator, type Schema } from '@cfworker/json-schema'
import { formatErrors } from './format-errors'
import { newerVersionIssue, schemaVersion } from './schema-version'
import type { ConfigRule, ConfigValidationResult, ValidationIssue } from './validation-types'

export type ConfigValidator<TConfig> = (value: unknown) => ConfigValidationResult<TConfig>

/**
 * Builds a validator from a JSON Schema (draft 2020-12) and extra rules.
 * A config is valid only if it matches the schema and breaks no rule;
 * nothing is partly applied. Rules run only after the schema check passes.
 * When the schema declares a version (`properties.version.const`), a config
 * from a newer version is rejected on "version" alone.
 *
 * Uses @cfworker/json-schema, which interprets the schema without generating
 * code, so it works on pages whose Content Security Policy forbids eval.
 */
export function createConfigValidator<TConfig>(
  schema: Schema,
  rules: ConfigRule<TConfig>[] = [],
): ConfigValidator<TConfig> {
  const validator = new Validator(schema, '2020-12', false)
  const currentVersion = schemaVersion(schema)

  return (value) => {
    // A config from a newer version is not checked further: its settings may mean something else.
    const newer = currentVersion === undefined ? undefined : newerVersionIssue(value, currentVersion)
    if (newer) return { valid: false, errors: [newer] }

    const result = validator.validate(value)
    if (!result.valid) {
      return { valid: false, errors: formatErrors(result.errors, schema) }
    }

    const config = value as TConfig
    const errors: ValidationIssue[] = []
    const warnings: ValidationIssue[] = []
    for (const rule of rules) {
      const outcome = rule(config)
      errors.push(...(outcome.errors ?? []))
      warnings.push(...(outcome.warnings ?? []))
    }

    return errors.length > 0 ? { valid: false, errors } : { valid: true, config, warnings }
  }
}
