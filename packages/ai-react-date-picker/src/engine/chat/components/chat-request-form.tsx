import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { MAX_REQUEST_LENGTH } from '../../chat-contract/chat-contract'

type ChatRequestFormProps = {
  busy: boolean
  /** Send and the suggestions wait, for example while Keep saves. The box can still be edited. */
  locked?: boolean
  onSend: (request: string) => void
  onCancel: () => void
  /** Example requests shown under the box. Clicking one puts it in the box to send or edit. */
  suggestions?: readonly string[]
}

/**
 * The request box: up to MAX_REQUEST_LENGTH characters, Enter sends, Shift+Enter adds a line.
 * Longer text is not cut (a pasted request would lose its end unnoticed): the counter says how much
 * to remove, and Send waits until it fits.
 */
export function ChatRequestForm({ busy, locked = false, onSend, onCancel, suggestions = [] }: ChatRequestFormProps) {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const inputId = useId()
  const counterId = useId()
  const suggestionsId = useId()
  const overBy = text.length - MAX_REQUEST_LENGTH
  const canSend = !busy && !locked && text.trim().length > 0 && overBy <= 0

  const submit = () => {
    if (!canSend) return
    onSend(text)
    setText('')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  const pickSuggestion = (suggestion: string) => {
    setText(suggestion)
    inputRef.current?.focus()
  }

  return (
    <form className="ardp-chat__form" onSubmit={handleSubmit} noValidate>
      <label htmlFor={inputId}>Ask for a change</label>
      <textarea
        id={inputId}
        ref={inputRef}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        rows={2}
        aria-describedby={counterId}
        aria-invalid={overBy > 0 || undefined}
      />
      <div className="ardp-chat__form-row">
        {overBy > 0 ? (
          <span id={counterId} className="ardp-chat__counter ardp-chat__counter--over" role="status">
            Too long by {overBy} {overBy === 1 ? 'character' : 'characters'}. Shorten it to {MAX_REQUEST_LENGTH} to send.
          </span>
        ) : (
          <span id={counterId} className="ardp-chat__counter">
            {text.length} / {MAX_REQUEST_LENGTH}
          </span>
        )}
        {busy ? (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <button type="submit" disabled={!canSend}>
            Send
          </button>
        )}
      </div>
      {suggestions.length > 0 && (
        <div className="ardp-chat__suggestions">
          <span id={suggestionsId}>Try:</span>
          <ul aria-labelledby={suggestionsId}>
            {suggestions.map((suggestion) => (
              <li key={suggestion}>
                <button type="button" onClick={() => pickSuggestion(suggestion)} disabled={busy || locked}>
                  {suggestion}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  )
}
