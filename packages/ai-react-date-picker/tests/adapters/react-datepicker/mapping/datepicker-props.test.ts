import webPackage from '../../../../package.json'
import { DATEPICKER_SCHEMA } from '../../../../src/adapters/react-datepicker/config/datepicker-schema'
import { PROP_INVENTORY, REVIEWED_VERSION, type LibraryProp, type PropReview } from '../../../../src/adapters/react-datepicker/mapping/datepicker-props'
import { EVERY_SETTING } from '../every-setting.fixture'
import { mapConfig } from '../../../../src/adapters/react-datepicker/mapping/map-config'

// The compile-time half of this check is in datepicker-props.ts: the
// inventory must list exactly the props react-datepicker declares.

/** Config settings that map to CSS (theme) or to nothing (version), not to a react-datepicker prop. */
const SETTINGS_WITHOUT_PROPS = ['theme', 'version']

const entries = Object.entries(PROP_INVENTORY) as [LibraryProp, PropReview][]
const exposedProps = entries.filter(([, review]) => review.decision === 'exposed').map(([prop]) => prop)

describe('react-datepicker prop inventory', () => {
  it('was reviewed for the pinned react-datepicker version', () => {
    // Fails after an upgrade until the inventory and changelog are reviewed.
    expect(webPackage.dependencies['react-datepicker']).toBe(REVIEWED_VERSION)
  })

  it('lets the mapper set only exposed props, and every exposed prop', () => {
    expect(Object.keys(mapConfig(EVERY_SETTING).props).sort()).toEqual([...exposedProps].sort())
  })

  it('accounts for every schema setting', () => {
    const settingsUsed = new Set(
      entries.flatMap(([, review]) => (review.decision === 'exposed' ? review.settings : [])),
    )
    const schemaSettings = Object.keys(DATEPICKER_SCHEMA.properties ?? {})
    for (const setting of schemaSettings) {
      expect(settingsUsed.has(setting as never) || SETTINGS_WITHOUT_PROPS.includes(setting), setting).toBe(true)
    }
    for (const setting of settingsUsed) {
      expect(schemaSettings, `exposed prop names unknown setting "${setting}"`).toContain(setting)
    }
  })

  it('gives a reason for every prop that is not exposed', () => {
    for (const [prop, review] of entries) {
      if (review.decision === 'exposed') continue
      const text = review.decision === 'candidate' ? review.note : review.reason
      expect(text.trim(), prop).not.toBe('')
    }
  })
})
