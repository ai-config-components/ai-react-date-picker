import type { Schema } from '@cfworker/json-schema'
import schemaJson from '../../../../../../schemas/react-datepicker.config.schema.json'

/** The react-datepicker config schema, shared with the server handler. */
export const DATEPICKER_SCHEMA = schemaJson as Schema

/** The settings version this package writes and reads, the single value of the schema's `version` enum. Saved configs record it so a newer package can recognise older settings. */
export const DATEPICKER_CONFIG_VERSION = schemaJson.properties.version.enum[0]
