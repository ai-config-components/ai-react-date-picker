import { createConfigValidator } from '../../../engine/validation/create-config-validator'
import type { DatePickerConfig } from './datepicker-config'
import { DATEPICKER_RULES } from './datepicker-rules'
import { DATEPICKER_SCHEMA } from './datepicker-schema'

/**
 * Checks any value (for example a config loaded from a database) against the
 * react-datepicker config schema and the adapter's rules. All or nothing:
 * either `{ valid: true, config, warnings }` or `{ valid: false, errors }`,
 * with every problem in plain English.
 */
export const validateDatePickerConfig = createConfigValidator<DatePickerConfig>(DATEPICKER_SCHEMA, DATEPICKER_RULES)
