export type ParseConfigResult =
  | { ok: true; config: Record<string, unknown> }
  | { ok: false; error: string }

/** Parses editor text into a config object, with a plain-English error otherwise. */
export function parseConfig(text: string): ParseConfigResult {
  if (text.trim() === '') {
    return { ok: false, error: 'The config is empty. Use {} for no settings.' }
  }

  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    const sentence = /[.!?]$/.test(detail) ? detail : `${detail}.`
    return { ok: false, error: `Not valid JSON: ${sentence}` }
  }

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, error: 'The config must be a JSON object, such as { "inline": true }.' }
  }

  return { ok: true, config: value as Record<string, unknown> }
}
