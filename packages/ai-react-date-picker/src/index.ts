// Public entry of the npm package (render mode and config mode). Everything a
// customer may import is listed here; the rest of src/ is internal.
// Styles: import '<package>/style.css' once in the app.

export {
  AiReactDatePicker,
  type AiReactDatePickerConfigProps,
  type AiReactDatePickerProps,
  type AiReactDatePickerRenderProps,
} from './adapters/react-datepicker/components/ai-react-date-picker'
export type {
  DateFormat,
  DatePickerConfig,
  DatePickerTheme,
  Locale,
  Weekday,
} from './adapters/react-datepicker/config/datepicker-config'
export type { DeveloperDatePickerProps } from './adapters/react-datepicker/mapping/developer-props'
export { DATEPICKER_SCHEMA as datePickerConfigSchema } from './adapters/react-datepicker/config/datepicker-schema'
export type { DatePickerValue, DateRangeValue } from './adapters/react-datepicker/mapping/datepicker-value'
export { validateDatePickerConfig } from './adapters/react-datepicker/config/validate-datepicker-config'
export type {
  ConfigChatNotSupported,
  ConfigChatProblem,
  ConfigChatProblemIssue,
  ConfigChatRequest,
  ConfigChatResponse,
  ConfigChatSuccess,
} from './engine/chat-contract/chat-contract'
export type { ConfigChatHeaders } from './engine/chat/services/config-chat-client'
export type { ConfigValidationResult, ValidationIssue } from './engine/validation/validation-types'
export type { ConfigVersion } from './engine/versions/config-version'
