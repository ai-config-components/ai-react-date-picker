import type { Schema } from '@cfworker/json-schema'
import './settings-reference.css'

type SettingsReferenceProps = {
  schema: Schema
}

type SettingRow = {
  name: string
  description: string
  example?: unknown
}

/** Lists every setting in a config schema with its description, read from the schema. */
export function SettingsReference({ schema }: SettingsReferenceProps) {
  const rows = collectRows(schema)

  return (
    <details className="settings-reference">
      <summary>Settings reference ({rows.length})</summary>
      <dl>
        {rows.map(({ name, description, example }) => (
          <div key={name} className="settings-reference__row">
            <dt>
              <code>{name}</code>
            </dt>
            <dd>
              {description}
              {example !== undefined && (
                <>
                  {' '}
                  Example: <code>{JSON.stringify(example)}</code>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

/** Top-level keys that are not settings: `version` is filled in by the picker on Keep, never by the AI. */
const NOT_SETTINGS = new Set(['version'])

function collectRows(schema: Schema, prefix = ''): SettingRow[] {
  const properties = (schema.properties ?? {}) as Record<string, Schema>
  const entries = Object.entries(properties).filter(([key]) => prefix || !NOT_SETTINGS.has(key))
  return entries.flatMap(([key, setting]) => {
    const name = prefix ? `${prefix}.${key}` : key
    const row: SettingRow = {
      name,
      description: setting.description ?? '',
      example: setting.type === 'object' ? undefined : setting.examples?.[0],
    }
    return setting.type === 'object' && setting.properties ? [row, ...collectRows(setting, name)] : [row]
  })
}
