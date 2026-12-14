import { useState } from 'react'
import type { ComponentAdapter } from '@package-src/engine/component-adapter'
import { JsonConfigEditor } from '../components/json-config-editor'
import { parseConfig } from '@package-src/engine/parse-config'
import { SettingsReference } from '../components/settings-reference'
import { describeIssue } from '@package-src/engine/validation/validation-types'
import './workbench-page.css'

type WorkbenchPageProps<TConfig> = {
  adapter: ComponentAdapter<TConfig>
}

type EditorState<TConfig> = {
  text: string
  /** The last config that passed validation; this is what the preview shows. */
  appliedConfig: TConfig
  errors: string[]
  warnings: string[]
}

/**
 * Raw JSON editor beside a live preview, for any adapter. Text is parsed,
 * then validated against the adapter's schema and rules; only a fully valid
 * config reaches the preview.
 */
export function WorkbenchPage<TConfig>({ adapter }: WorkbenchPageProps<TConfig>) {
  const [state, setState] = useState<EditorState<TConfig>>(() => ({
    text: JSON.stringify(adapter.defaultConfig, null, 2),
    appliedConfig: adapter.defaultConfig,
    errors: [],
    warnings: [],
  }))
  const { Preview } = adapter

  const handleTextChange = (text: string) => {
    const parsed = parseConfig(text)
    if (!parsed.ok) {
      setState((previous) => ({ ...previous, text, errors: [parsed.error], warnings: [] }))
      return
    }

    const result = adapter.validate(parsed.config)
    if (!result.valid) {
      setState((previous) => ({ ...previous, text, errors: result.errors.map(describeIssue), warnings: [] }))
      return
    }

    setState({ text, appliedConfig: result.config, errors: [], warnings: result.warnings.map((warning) => warning.message) })
  }

  return (
    <div className="workbench-page">
      <section className="workbench-page__editor demo-card" aria-label="Config editor">
        <JsonConfigEditor
          text={state.text}
          onTextChange={handleTextChange}
          errors={state.errors}
          warnings={state.warnings}
        />
        <SettingsReference schema={adapter.schema} />
      </section>
      <section className="workbench-page__preview demo-card" aria-label="Preview">
        <h2>Preview</h2>
        <Preview config={state.appliedConfig} />
      </section>
    </div>
  )
}
