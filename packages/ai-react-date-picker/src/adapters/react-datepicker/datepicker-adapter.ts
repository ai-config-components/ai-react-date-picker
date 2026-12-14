import type { ComponentAdapter } from '../../engine/component-adapter'
import type { DatePickerConfig } from './config/datepicker-config'
import { DatePickerPreview } from './components/datepicker-preview'
import { DATEPICKER_SCHEMA } from './config/datepicker-schema'
import { DEFAULT_CONFIG } from './config/default-config'
import { validateDatePickerConfig } from './config/validate-datepicker-config'

/** The react-datepicker adapter, as the engine sees it. */
export const datePickerAdapter: ComponentAdapter<DatePickerConfig> = {
  componentType: 'datepicker',
  schema: DATEPICKER_SCHEMA,
  validate: validateDatePickerConfig,
  defaultConfig: DEFAULT_CONFIG,
  Preview: DatePickerPreview,
}
