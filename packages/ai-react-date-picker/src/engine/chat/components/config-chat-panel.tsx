import { ChatRequestForm } from './chat-request-form'
import { ChatTranscript } from './chat-transcript'
import type { ChatEntry } from '../hooks/use-config-chat'
import './config-chat-panel.css'

type ConfigChatPanelProps = {
  entries: ChatEntry[]
  busy: boolean
  /** Keep is waiting for the save; every control waits. */
  saving?: boolean
  hasPreview: boolean
  onSend: (request: string) => void
  onCancel: () => void
  onKeep: () => void
  onDiscard: () => void
  /** Example requests offered under the request box. */
  suggestions?: readonly string[]
}

/** Config mode's chat: the transcript, Keep / Discard for a previewed change, and the request box. */
export function ConfigChatPanel({
  entries,
  busy,
  saving = false,
  hasPreview,
  onSend,
  onCancel,
  onKeep,
  onDiscard,
  suggestions,
}: ConfigChatPanelProps) {
  return (
    <section className="ardp-chat" aria-label="Change this picker">
      <ChatTranscript entries={entries} busy={busy} />
      {hasPreview && (
        <div className="ardp-chat__preview-bar">
          <span>Previewing a change that is not saved.</span>
          <button type="button" onClick={onKeep} disabled={busy || saving}>
            {saving ? 'Saving…' : 'Keep'}
          </button>
          <button type="button" onClick={onDiscard} disabled={busy || saving}>
            Discard
          </button>
        </div>
      )}
      <ChatRequestForm busy={busy} locked={saving} onSend={onSend} onCancel={onCancel} suggestions={suggestions} />
    </section>
  )
}
