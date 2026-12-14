import type { DatePickerConfig } from 'ai-react-date-picker'

/**
 * One answer of the public site's scripted chat, which has no server or model: GitHub Pages serves only static files, and an API key must never reach the browser.
 * A change is applied to the config the chat sends, as the model would change it:
 * `set` replaces settings (and merges into `theme`), `remove` takes settings out.
 */
export type ScriptedExample =
  | {
      request: string
      summary: string
      set?: Partial<DatePickerConfig>
      remove?: (keyof DatePickerConfig)[]
    }
  | { request: string; notSupported: string }

/**
 * The requests the site answers, offered as suggestions under the request box.
 * tests/utils/scripted-chat.test.ts checks that every one, alone or after another,
 * gives a config that passes the schema and rules.
 */
export const SCRIPTED_EXAMPLES: readonly ScriptedExample[] = [
  { request: 'show two months', summary: 'Two months are shown side by side.', set: { monthsShown: 2 } },
  {
    request: 'only the next 30 days',
    summary: 'Only today and the next 30 days can be picked. The window moves with today.',
    set: { minDaysFromToday: 0, maxDaysFromToday: 30 },
    remove: ['minDate', 'maxDate'],
  },
  { request: 'allow weekends', summary: 'Saturdays and Sundays can be picked again.', remove: ['blockedWeekdays'] },
  { request: 'highlight every Friday', summary: 'Every Friday is highlighted.', set: { highlightWeekdays: ['friday'] } },
  { request: 'start the week on Sunday', summary: 'Weeks now start on Sunday.', set: { calendarStartDay: 'sunday' } },
  { request: 'show week numbers', summary: 'Week numbers are shown.', set: { showWeekNumbers: true } },
  {
    request: 'let people pick a date range',
    summary: 'People now pick a start date and an end date.',
    set: { selectsRange: true },
  },
  { request: 'make it green', summary: 'The accent colour is now green.', set: { theme: { accentColor: '#1a7f37' } } },
  { request: 'show a scrolling wheel', notSupported: 'This date picker cannot show a scrolling wheel.' },
]
