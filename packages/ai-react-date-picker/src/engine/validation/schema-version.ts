import type { Schema } from '@cfworker/json-schema'
import type { ValidationIssue } from './validation-types'

// A config records the version of the settings it was written for in its
// top-level "version", so a newer package can tell old settings apart. The schema declares the current version as
// `properties.version.enum`, with that one value (`enum` rather than `const`,
// because the server's validator does not check `const`). Our code sets it on
// Keep; the AI never sees it. A config without it is version 1.

/** The config key that holds the version. */
export const VERSION_KEY = 'version'

/** The version a schema declares (the one value of `properties.version.enum`), or undefined when it declares none. */
export function schemaVersion(schema: Schema): number | undefined {
  const properties = schema.properties as Record<string, Schema | undefined> | undefined
  const values: unknown = properties?.[VERSION_KEY]?.enum
  if (!Array.isArray(values) || values.length !== 1) return undefined
  const [version] = values as unknown[]
  return typeof version === 'number' && Number.isInteger(version) ? version : undefined
}

/**
 * The issue to report when a config was written for a newer version than this
 * package reads. Such a config is reported on "version" alone: its other
 * settings may mean something this package does not know.
 */
export function newerVersionIssue(value: unknown, currentVersion: number): ValidationIssue | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined
  const version = (value as Record<string, unknown>)[VERSION_KEY]
  if (typeof version !== 'number' || !Number.isInteger(version) || version <= currentVersion) return undefined
  return {
    path: VERSION_KEY,
    message: `is ${version}: these settings were saved by a newer version of the package, which reads up to version ${currentVersion}. Update the package to use them.`,
  }
}

/** The config with `version` set, as the first key so it is easy to spot in stored JSON. */
export function withVersion<TConfig>(config: TConfig, version: number): TConfig {
  const { [VERSION_KEY]: _ignored, ...settings } = config as Record<string, unknown>
  return { [VERSION_KEY]: version, ...settings } as TConfig
}

/** The config without `version`, to compare the settings of two valid configs. */
export function withoutVersion(config: unknown): unknown {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) return config
  const { [VERSION_KEY]: _ignored, ...settings } = config as Record<string, unknown>
  return settings
}
