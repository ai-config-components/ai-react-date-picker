import type { ReactNode } from 'react'
import { ConfigChatPanel } from '../../../engine/chat/components/config-chat-panel'
import type { ConfigChatHeaders } from '../../../engine/chat/services/config-chat-client'
import { useConfigChat } from '../../../engine/chat/hooks/use-config-chat'
import type { ConfigVersion } from '../../../engine/versions/config-version'
import { VersionHistoryPanel } from '../../../engine/versions/version-history-panel'
import type { DatePickerConfig } from '../config/datepicker-config'
import { DATEPICKER_CONFIG_VERSION } from '../config/datepicker-schema'
import { validateDatePickerConfig } from '../config/validate-datepicker-config'
import './config-mode-chat.css'

export type ConfigModeChatProps = {
  /** The validated saved config (or the fallback when the saved one is invalid). */
  savedConfig: DatePickerConfig
  /** The stored versions, as loaded from storage; validated by the chat hook. */
  versions?: unknown
  endpoint: string
  onSave: (config: DatePickerConfig, newVersions: ConfigVersion<DatePickerConfig>[]) => void | Promise<void>
  headers?: ConfigChatHeaders
  timeoutMs?: number
  /** Example requests offered under the request box. */
  suggestions?: readonly string[]
  /** Draws the picker with the config to show: the preview, or the kept config. */
  renderPicker: (config: DatePickerConfig) => ReactNode
}

/** Config mode: the picker, previewing any unkept change, above our chat and the version history. */
export function ConfigModeChat({
  savedConfig,
  versions,
  endpoint,
  onSave,
  headers,
  timeoutMs,
  suggestions,
  renderPicker,
}: ConfigModeChatProps) {
  const chat = useConfigChat({
    componentType: 'datepicker',
    endpoint,
    savedConfig,
    validate: validateDatePickerConfig,
    onSave,
    versions,
    configVersion: DATEPICKER_CONFIG_VERSION,
    headers,
    timeoutMs,
  })

  return (
    <div className="ardp-config-mode">
      <div
        className={
          chat.hasPreview ? 'ardp-config-mode__picker ardp-config-mode__picker--preview' : 'ardp-config-mode__picker'
        }
      >
        {renderPicker(chat.shownConfig)}
      </div>
      <ConfigChatPanel
        entries={chat.entries}
        busy={chat.busy}
        saving={chat.saving}
        hasPreview={chat.hasPreview}
        onSend={chat.send}
        onCancel={chat.cancel}
        onKeep={chat.keep}
        onDiscard={chat.discard}
        suggestions={suggestions}
      />
      <VersionHistoryPanel
        versions={chat.versions}
        keptConfig={chat.keptConfig}
        canUndo={chat.undoTarget !== undefined}
        busy={chat.busy || chat.saving}
        onUndo={chat.undo}
        onRestore={chat.restore}
      />
    </div>
  )
}
