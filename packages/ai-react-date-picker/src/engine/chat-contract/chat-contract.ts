// The JSON chat contract between config mode's chat and the server handler.
// Mirrors docs/design.md "Chat contract"; change both together. Used from
// build step 3 onwards; the browser side is engine/chat/services/config-chat-client.ts.

/** Body the chat component POSTs to the customer's route. */
export type ConfigChatRequest<TConfig = Record<string, unknown>> = {
  /** Which adapter's schema applies, e.g. "datepicker". */
  componentType: string
  /** What the admin typed, e.g. "block weekends". */
  request: string
  /** The config currently shown in the preview. */
  currentConfig: TConfig
}

/** The model produced a config; the browser still validates it before previewing. */
export type ConfigChatSuccess<TConfig = Record<string, unknown>> = {
  config: TConfig
  /** One or two sentences describing the change, e.g. "Weekends are now blocked." */
  summary: string
}

/** The component cannot do what was asked. */
export type ConfigChatNotSupported = {
  notSupported: true
  message: string
}

export type ConfigChatResponse<TConfig = Record<string, unknown>> =
  | ConfigChatSuccess<TConfig>
  | ConfigChatNotSupported

export function isNotSupported<TConfig>(
  response: ConfigChatResponse<TConfig>,
): response is ConfigChatNotSupported {
  return 'notSupported' in response && response.notSupported === true
}

/** Longest `request` the server accepts (the handler's `MaxRequestLength` default). */
export const MAX_REQUEST_LENGTH = 500

/** One problem in a ProblemDetails `errors` list (400 when `currentConfig` is invalid). */
export type ConfigChatProblemIssue = {
  path: string
  message: string
}

/** The error body for every non-200 status (RFC 9457 ProblemDetails). `detail` is plain English and safe to show. */
export type ConfigChatProblem = {
  title?: string
  detail?: string
  status?: number
  errors?: ConfigChatProblemIssue[]
}
