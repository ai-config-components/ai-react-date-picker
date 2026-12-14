import type { Schema } from '@cfworker/json-schema'
import type { ComponentType } from 'react'
import type { ConfigValidator } from './validation/create-config-validator'

export type ComponentPreviewProps<TConfig> = {
  /** A config that has passed `validate`. */
  config: TConfig
}

/**
 * Everything the engine needs from one UI library. The engine works only
 * through this type and never imports the library itself.
 */
export type ComponentAdapter<TConfig> = {
  /** Value of `componentType` in the chat contract, e.g. "datepicker". */
  componentType: string
  /** The config schema: every setting the AI may change, with descriptions. */
  schema: Schema
  /** Schema check plus the adapter's extra rules. */
  validate: ConfigValidator<TConfig>
  defaultConfig: TConfig
  Preview: ComponentType<ComponentPreviewProps<TConfig>>
}
