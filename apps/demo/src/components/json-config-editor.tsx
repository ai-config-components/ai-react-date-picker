import { useId } from 'react'
import './json-config-editor.css'

type JsonConfigEditorProps = {
  text: string
  onTextChange: (text: string) => void
  /** Why the text cannot be applied; the preview keeps the last valid config. */
  errors: string[]
  /** Accepted, but worth knowing (e.g. a blocked date outside the range). */
  warnings: string[]
}

export function JsonConfigEditor({ text, onTextChange, errors, warnings }: JsonConfigEditorProps) {
  const editorId = useId()
  const messageId = useId()
  const isInvalid = errors.length > 0
  const hasMessages = isInvalid || warnings.length > 0

  return (
    <div className="json-config-editor">
      <label htmlFor={editorId}>Config (JSON)</label>
      <textarea
        id={editorId}
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        spellCheck={false}
        aria-invalid={isInvalid}
        aria-describedby={hasMessages ? messageId : undefined}
      />
      {hasMessages && (
        <div id={messageId} className="json-config-editor__messages" aria-live="polite">
          {isInvalid ? (
            <div className="json-config-editor__error" role="alert">
              <p>Not applied. The preview shows the last valid config.</p>
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : (
            <ul className="json-config-editor__warnings">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
