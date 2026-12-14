import type { ConfigValidator } from '../validation/create-config-validator'
import { withoutVersion } from '../validation/schema-version'
import { describeIssue } from '../validation/validation-types'

/**
 * One kept config, as the customer stores it (the package keeps no storage). Plain JSON: `savedAt`
 * is an ISO 8601 UTC string such as "2026-12-11T14:03:00.000Z", never a Date.
 */
export type ConfigVersion<TConfig> = {
  savedAt: string
  summary: string
  config: TConfig
}

/** A version as config mode lists it. */
export type ListedVersion<TConfig> = {
  savedAt: string
  summary: string
  /** Null when the stored config is invalid; such a version cannot be restored. */
  config: TConfig | null
  /** Why the config is invalid, in plain English. Empty when it is valid. */
  problems: string[]
}

export type ReadVersionsResult<TConfig> = {
  /** Newest first. */
  versions: ListedVersion<TConfig>[]
  /** True when the input was given but is not an array; it is then ignored. */
  notAList: boolean
}

/** Summary of the version recorded on the first Keep, holding the config the admin started from. */
export const STARTING_SUMMARY = 'Starting settings'

/**
 * Reads the customer's stored versions, which come from storage and are
 * therefore `unknown`. Entries without a string `savedAt` and `summary` are
 * skipped; an entry with an invalid config is listed but cannot be restored.
 */
export function readVersions<TConfig>(raw: unknown, validate: ConfigValidator<TConfig>): ReadVersionsResult<TConfig> {
  if (raw === undefined || raw === null) return { versions: [], notAList: false }
  if (!Array.isArray(raw)) return { versions: [], notAList: true }

  const versions: ListedVersion<TConfig>[] = []
  for (const entry of raw as unknown[]) {
    if (typeof entry !== 'object' || entry === null) continue
    const { savedAt, summary, config } = entry as Record<string, unknown>
    if (typeof savedAt !== 'string' || typeof summary !== 'string') continue

    const validation = validate(config)
    versions.push(
      validation.valid
        ? { savedAt, summary, config: validation.config, problems: [] }
        : { savedAt, summary, config: null, problems: validation.errors.map(describeIssue) },
    )
  }
  return { versions: newestFirst(versions), notAList: false }
}

/** Sorts by `savedAt`, newest first; unreadable times go last. Ties keep their order. */
export function newestFirst<T extends { savedAt: string }>(versions: T[]): T[] {
  const time = (savedAt: string) => {
    const ms = Date.parse(savedAt)
    return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms
  }
  return [...versions].sort((a, b) => time(b.savedAt) - time(a.savedAt))
}

/** The version Undo goes back to: the newest one whose config differs from the kept config. */
export function findUndoTarget<TConfig>(
  versions: ListedVersion<TConfig>[],
  keptConfig: TConfig,
): ListedVersion<TConfig> | undefined {
  return versions.find((version) => version.config !== null && !sameConfig(version.config, keptConfig))
}

/**
 * True when two valid configs hold the same settings, whatever the order of
 * their keys (databases may reorder them). `version` is ignored: a config saved
 * before it was stamped and the same config with `version: 1` are equal.
 */
export function sameConfig(a: unknown, b: unknown): boolean {
  return stableJson(withoutVersion(a)) === stableJson(withoutVersion(b))
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => {
    if (typeof inner !== 'object' || inner === null || Array.isArray(inner)) return inner
    const record = inner as Record<string, unknown>
    return Object.fromEntries(Object.keys(record).sort().map((key) => [key, record[key]]))
  })
}

/**
 * "11 Dec 2026, 14:03:27" in the admin's locale and time zone; the raw text when it is not a readable time.
 * Seconds are shown so that versions kept within the same minute read differently.
 */
export function formatSavedAt(savedAt: string): string {
  const ms = Date.parse(savedAt)
  if (Number.isNaN(ms)) return savedAt
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(ms)
}
