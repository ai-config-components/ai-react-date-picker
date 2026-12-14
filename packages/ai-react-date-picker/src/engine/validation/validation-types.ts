/**
 * One problem with a config, in plain English. `path` is like "theme.accentColor" or "excludeDates[2]"; "" means the whole config.
 * An error's `message` follows the path (see `describeIssue`). A warning's `message` is a whole sentence with no
 * setting names, because config mode shows it to the admin as it is.
 */
export type ValidationIssue = {
  path: string
  message: string
}

/** A rule the JSON Schema cannot express, run only on configs that already match the schema. Warnings: see `ValidationIssue`. */
export type ConfigRule<TConfig> = (config: TConfig) => {
  errors?: ValidationIssue[]
  warnings?: ValidationIssue[]
}

export type ConfigValidationResult<TConfig> =
  | { valid: true; config: TConfig; warnings: ValidationIssue[] }
  | { valid: false; errors: ValidationIssue[] }

/** Formats an issue as one sentence for display, e.g. `"monthsShown" must be ...`. */
export function describeIssue(issue: ValidationIssue): string {
  return issue.path ? `"${issue.path}" ${issue.message}` : issue.message
}
