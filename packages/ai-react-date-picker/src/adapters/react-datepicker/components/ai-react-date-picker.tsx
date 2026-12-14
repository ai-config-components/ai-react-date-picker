import { useState } from 'react'
import type { ConfigChatHeaders } from '../../../engine/chat/services/config-chat-client'
import type { ConfigVersion } from '../../../engine/versions/config-version'
import type { ValidationIssue } from '../../../engine/validation/validation-types'
import { ConfigModeChat } from './config-mode-chat'
import type { DatePickerConfig } from '../config/datepicker-config'
import { DatePickerInput } from './datepicker-input'
import type { DatePickerValue } from '../mapping/datepicker-value'
import type { DeveloperDatePickerProps } from '../mapping/developer-props'
import { useDeveloperProps } from '../hooks/use-developer-props'
import { useSavedConfig } from '../hooks/use-saved-config'

type CommonProps = {
  /** Which picker this is, e.g. "booking-date". Also set as the text input's `id`. */
  id: string
  /**
   * The saved config, as loaded from your storage. It is validated against the
   * schema; if it is invalid the picker uses default settings and reports why.
   */
  config: unknown
  /**
   * ISO `YYYY-MM-DD` value, or a `[start, end]` pair for a range config.
   * Leave out to let the picker keep its own value.
   */
  value?: DatePickerValue
  /** Called with ISO strings, never Date objects: a string or `null`, or `[start, end]` for a range. */
  onChange?: (value: DatePickerValue) => void
  /**
   * Called when `config` is invalid, with every problem in plain English.
   * A `console.warn` is written either way.
   */
  onConfigError?: (errors: ValidationIssue[]) => void
  /**
   * Your own react-datepicker props, for what cannot be a setting: event
   * callbacks (`onCalendarOpen`), form and aria attributes (`name`,
   * `required`), class names, custom rendering, and `filterDate` for rules
   * from your own data. Props the config controls are not accepted: the config
   * wins. `filterDate` is combined with the config's blocked weekdays, so a
   * date can be picked only if both allow it.
   */
  datePickerProps?: DeveloperDatePickerProps
}

/** "render": the picker with its saved config, for end users. No chat and no AI call. */
export type AiReactDatePickerRenderProps = CommonProps & {
  mode: 'render'
}

/** "config": the picker plus our chat, for an admin page behind your login. */
export type AiReactDatePickerConfigProps = CommonProps & {
  mode: 'config'
  /** Your server route that implements the chat contract, e.g. "/api/ai-config". */
  endpoint: string
  /**
   * Called when the admin clicks Keep, with the new config and the versions to
   * add to your history, oldest first: usually one, two on the first Keep (the
   * starting settings, then the new ones). Store both, and pass them back in
   * as `config` and `versions`. Return a promise to make Keep wait for your
   * save: if it rejects, nothing is kept, the change stays a preview, and the
   * error's message is shown to the admin.
   */
  onSave: (config: DatePickerConfig, newVersions: ConfigVersion<DatePickerConfig>[]) => void | Promise<void>
  /**
   * The stored versions of this picker, as loaded from your storage, in any
   * order. Each is validated; one with invalid settings is listed but cannot be
   * restored. Leave out to list only the versions kept on this page.
   */
  versions?: unknown
  /**
   * Extra request headers, for example `{ Authorization: 'Bearer …' }`, or a
   * function that returns them (it may be async) before every request.
   * Same-origin cookies are always sent.
   */
  headers?: ConfigChatHeaders
  /** How long to wait for an answer before showing "too slow". Default 60000 (60 seconds). */
  timeoutMs?: number
  /**
   * Example requests shown under the chat's request box, such as
   * `['block weekends', 'show two months']`, so admins see what they can ask.
   * Clicking one puts it in the box; the admin can edit it before sending.
   */
  suggestions?: readonly string[]
}

export type AiReactDatePickerProps = AiReactDatePickerRenderProps | AiReactDatePickerConfigProps

/** A react-datepicker driven by a saved, schema-validated JSON config; in config mode, changed by chat. */
export function AiReactDatePicker(props: AiReactDatePickerProps) {
  const { id, config, value, onChange, onConfigError, datePickerProps } = props
  const [ownValue, setOwnValue] = useState<DatePickerValue>(null)
  const savedConfig = useSavedConfig(id, config, onConfigError)
  const developerProps = useDeveloperProps(id, datePickerProps)

  const handleChange = (newValue: DatePickerValue) => {
    if (value === undefined) setOwnValue(newValue)
    onChange?.(newValue)
  }

  const renderPicker = (shownConfig: DatePickerConfig) => (
    <DatePickerInput
      config={shownConfig}
      value={value === undefined ? ownValue : value}
      onChange={handleChange}
      inputId={id}
      developerProps={developerProps}
    />
  )

  return (
    <div className="ardp-ai-react-date-picker" data-picker-id={id}>
      {props.mode === 'config' ? (
        <ConfigModeChat
          savedConfig={savedConfig}
          versions={props.versions}
          endpoint={props.endpoint}
          onSave={props.onSave}
          headers={props.headers}
          timeoutMs={props.timeoutMs}
          suggestions={props.suggestions}
          renderPicker={renderPicker}
        />
      ) : (
        renderPicker(savedConfig)
      )}
    </div>
  )
}
