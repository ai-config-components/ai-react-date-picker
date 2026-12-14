import { de, enGB, enUS, es, fr, nl } from 'date-fns/locale'
import { registerLocale } from 'react-datepicker'
import type { Locale } from './datepicker-config'

const DATE_FNS_LOCALES = { 'en-GB': enGB, 'en-US': enUS, de, fr, es, nl } satisfies Record<Locale, unknown>

let registered = false

/** Registers every schema locale with react-datepicker once. */
export function registerDatePickerLocales(): void {
  if (registered) return
  for (const [name, locale] of Object.entries(DATE_FNS_LOCALES)) {
    registerLocale(name, locale)
  }
  registered = true
}
