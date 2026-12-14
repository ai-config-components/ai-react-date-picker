import { useEffect, useRef } from 'react'
import type { ChatEntry } from '../hooks/use-config-chat'

type ChatTranscriptProps = {
  entries: ChatEntry[]
  busy: boolean
}

/** The admin's requests and the answers, oldest first. New answers are announced to screen readers. */
export function ChatTranscript({ entries, busy }: ChatTranscriptProps) {
  const listRef = useRef<HTMLOListElement>(null)

  // Keep the newest entry in view.
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [entries.length, busy])

  if (entries.length === 0 && !busy) {
    return (
      <p className="ardp-chat__hint">
        Describe a change, for example &ldquo;block weekends&rdquo; or &ldquo;show two months&rdquo;.
      </p>
    )
  }

  return (
    <ol ref={listRef} className="ardp-chat__transcript" aria-live="polite" aria-label="Chat">
      {entries.map(({ id, from, tone, text, details }) => (
        <li key={id} className={`ardp-chat__entry ardp-chat__entry--${from} ardp-chat__entry--${tone}`}>
          <span className="ardp-chat__text">{text}</span>
          {details && details.length > 0 && (
            <ul className="ardp-chat__details">
              {details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
      {busy && (
        <li className="ardp-chat__entry ardp-chat__entry--assistant ardp-chat__entry--busy" role="status">
          Working on it…
        </li>
      )}
    </ol>
  )
}
