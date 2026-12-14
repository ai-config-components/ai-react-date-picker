import type { DatePickerProps } from 'react-datepicker'
import type { DatePickerConfig } from '../config/datepicker-config'

// Inventory of every prop react-datepicker declares, with our decision for
// each. `satisfies Record<LibraryProp, PropReview>` makes `npm run typecheck`
// fail when an upgrade adds, removes or renames a prop, so every library
// change is reviewed before it ships. The upgrade steps are in CONTRIBUTING.md
// ("Upgrading react-datepicker").

/** The react-datepicker version this inventory was reviewed against. */
export const REVIEWED_VERSION = '9.1.0'

type KeysOfUnion<T> = T extends T ? keyof T : never

/** Every prop name across react-datepicker's prop variants (single, range, multiple). */
export type LibraryProp = KeysOfUnion<DatePickerProps>

// What each decision means for developers, who pass react-datepicker props in
// code through `datePickerProps`:
// - `exposed`: the config sets it, so developers cannot: the config wins.
//   A `combined` prop is the exception: the developer's value and the
//   config's both apply (for `filterDate`, a date must pass both).
// - `host`: developers may pass it, unless our component owns it
//   (`ownedByComponent`: the ISO value props and the input id).
// - `never`: never from the AI, but developers may pass it (class names,
//   render functions, refs), unless it is `blockedForDevelopers` (internal
//   calendar props, and props that work only with a candidate setting).
// - `candidate`: reserved for a future setting, so developers cannot pass it.
//   Exposing it later then breaks no developer's code.
export type PropReview =
  /** Set by our mapper from these config settings. */
  | { decision: 'exposed'; settings: (keyof DatePickerConfig)[]; combined?: true }
  /** Comes from the host app or our component's own props, never from config. */
  | { decision: 'host'; reason: string; ownedByComponent?: true }
  /** Cannot be plain data, or would be unsafe or harmful as config. */
  | { decision: 'never'; reason: string; blockedForDevelopers?: true }
  /** Could become a setting later; not reviewed in detail yet. */
  | { decision: 'candidate'; note: string }

// Each helper returns its own literal type, so that DeveloperPropName (below)
// can be derived from the inventory at compile time.
const exposed = (...settings: (keyof DatePickerConfig)[]) => ({ decision: 'exposed' as const, settings })
const combined = (...settings: (keyof DatePickerConfig)[]) => ({
  decision: 'exposed' as const,
  settings,
  combined: true as const,
})
const host = (reason: string) => ({ decision: 'host' as const, reason })
const owned = (reason: string) => ({ decision: 'host' as const, reason, ownedByComponent: true as const })
const never = (reason: string) => ({ decision: 'never' as const, reason })
const neverForDevelopers = (reason: string) => ({
  decision: 'never' as const,
  reason,
  blockedForDevelopers: true as const,
})
const candidate = (note: string) => ({ decision: 'candidate' as const, note })

const VALUE = 'The picked value: our component converts it to and from ISO strings through `value` and `onChange`.'
const CALLBACK = 'Event callback: host app code, not data.'
const FORM = 'Form field attribute set by the host app.'
const ARIA = 'Accessibility attribute set by the host app.'
const CLASS_NAME = 'Styling is done only through "theme"; class names could break the layout.'
const RENDER = 'Function or React element: code, not data.'
const INTERNAL = 'Internal calendar prop, not meant for users of the component.'
const TIME = 'Time picking. Changes the value from a date to a date and time; needs its own design.'
const RANGE_PART = 'Links two pickers into one range; our component picks a range through the "selectsRange" setting.'
const PICKER_MODE = 'Picks months, quarters, years or weeks instead of days; changes what the value means.'

export const PROP_INVENTORY = {
  // Exposed through the config schema.
  selectsRange: exposed('selectsRange'),
  minDate: exposed('minDate', 'minDaysFromToday'),
  maxDate: exposed('maxDate', 'maxDaysFromToday'),
  excludeDates: exposed('excludeDates', 'yearlyExcludedDates'),
  highlightDates: exposed('highlightDates', 'highlightWeekdays'),
  filterDate: combined('blockedWeekdays'),
  monthsShown: exposed('monthsShown'),
  calendarStartDay: exposed('calendarStartDay'),
  locale: exposed('locale'),
  inline: exposed('inline'),
  dateFormat: exposed('dateFormat'),
  showMonthDropdown: exposed('showMonthDropdown'),
  showYearDropdown: exposed('showYearDropdown'),
  dropdownMode: exposed(
    'showMonthDropdown',
    'showYearDropdown',
    'showMonthYearDropdown',
    'scrollableYearDropdown',
    'scrollableMonthYearDropdown',
  ),
  isClearable: exposed('isClearable'),
  placeholderText: exposed('placeholderText'),
  allowSameDay: exposed('allowSameDay'),
  swapRange: exposed('swapRange'),
  selectsDisabledDaysInRange: exposed('selectsDisabledDaysInRange'),
  openToDate: exposed('openToDate'),
  includeDates: exposed('includeDates'),
  excludeDateIntervals: exposed('excludeDateIntervals'),
  includeDateIntervals: exposed('includeDateIntervals'),
  holidays: exposed('holidays', 'yearlyHolidays'),
  showPreviousMonths: exposed('showPreviousMonths'),
  monthHeaderPosition: exposed('monthHeaderPosition'),
  fixedHeight: exposed('fixedHeight'),
  peekNextMonth: exposed('peekNextMonth'),
  showWeekNumbers: exposed('showWeekNumbers'),
  weekLabel: exposed('weekLabel'),
  useWeekdaysShort: exposed('useWeekdaysShort'),
  dateFormatCalendar: exposed('dateFormatCalendar'),
  showMonthYearDropdown: exposed('showMonthYearDropdown'),
  useShortMonthInDropdown: exposed('useShortMonthInDropdown'),
  yearDropdownItemNumber: exposed('yearDropdownItemNumber'),
  scrollableYearDropdown: exposed('scrollableYearDropdown'),
  scrollableMonthYearDropdown: exposed('scrollableMonthYearDropdown'),
  forceShowMonthNavigation: exposed('forceShowMonthNavigation'),
  showDisabledMonthNavigation: exposed('showDisabledMonthNavigation'),
  todayButton: exposed('todayButton'),
  showIcon: exposed('showIcon'),
  toggleCalendarOnIconClick: exposed('toggleCalendarOnIconClick'),
  showPopperArrow: exposed('showPopperArrow'),
  popperPlacement: exposed('popperPlacement'),
  withPortal: exposed('withPortal'),
  rangeSeparator: exposed('rangeSeparator'),
  shouldCloseOnSelect: exposed('shouldCloseOnSelect'),
  closeOnScroll: exposed('closeOnScroll'),
  startOpen: exposed('startOpen'),
  preventOpenOnFocus: exposed('preventOpenOnFocus'),
  strictParsing: exposed('strictParsing'),
  enableTabLoop: exposed('enableTabLoop'),
  clearButtonTitle: exposed('clearButtonTitle'),
  previousMonthButtonLabel: exposed('previousMonthButtonLabel'),
  nextMonthButtonLabel: exposed('nextMonthButtonLabel'),
  previousYearButtonLabel: exposed('previousYearButtonLabel'),
  nextYearButtonLabel: exposed('nextYearButtonLabel'),
  previousMonthAriaLabel: exposed('previousMonthAriaLabel'),
  nextMonthAriaLabel: exposed('nextMonthAriaLabel'),
  previousYearAriaLabel: exposed('previousYearAriaLabel'),
  nextYearAriaLabel: exposed('nextYearAriaLabel'),
  ariaLabelClose: exposed('ariaLabelClose'),
  chooseDayAriaLabelPrefix: exposed('chooseDayAriaLabelPrefix'),
  disabledDayAriaLabelPrefix: exposed('disabledDayAriaLabelPrefix'),
  weekAriaLabelPrefix: exposed('weekAriaLabelPrefix'),
  monthAriaLabelPrefix: exposed('monthAriaLabelPrefix'),

  // Host app: value, form, accessibility and events.
  selected: owned(VALUE),
  onChange: owned(VALUE),
  startDate: owned(VALUE),
  endDate: owned(VALUE),
  selectedDates: owned(VALUE),
  value: owned(VALUE),
  open: host('Controlled open state belongs to the host app.'),
  name: host(FORM),
  id: owned("Set from our component's own `id` prop."),
  form: host(FORM),
  required: host(FORM),
  disabled: host(FORM),
  readOnly: host(FORM),
  autoComplete: host(FORM),
  autoFocus: host(FORM),
  tabIndex: host(FORM),
  title: host(FORM),
  portalId: host('DOM element id in the host page.'),
  'aria-describedby': host(ARIA),
  'aria-invalid': host(ARIA),
  'aria-label': host(ARIA),
  'aria-labelledby': host(ARIA),
  'aria-required': host(ARIA),
  ariaDescribedBy: host(ARIA),
  ariaInvalid: host(ARIA),
  ariaLabel: host(ARIA),
  ariaLabelledBy: host(ARIA),
  ariaRequired: host(ARIA),
  selectsStart: owned(RANGE_PART),
  selectsEnd: owned(RANGE_PART),
  onBlur: host(CALLBACK),
  onFocus: host(CALLBACK),
  onKeyDown: host(CALLBACK),
  onSelect: host(CALLBACK),
  onChangeRaw: host(CALLBACK),
  onInputClick: host(CALLBACK),
  onInputError: host(CALLBACK),
  onCalendarOpen: host(CALLBACK),
  onCalendarClose: host(CALLBACK),
  onClickOutside: host(CALLBACK),
  onMonthChange: host(CALLBACK),
  onYearChange: host(CALLBACK),
  onWeekSelect: host(CALLBACK),
  onDayMouseEnter: host(CALLBACK),
  onMonthMouseLeave: host(CALLBACK),
  onYearMouseEnter: host(CALLBACK),
  onYearMouseLeave: host(CALLBACK),

  // Never configurable.
  className: never(CLASS_NAME),
  calendarClassName: never(CLASS_NAME),
  calendarIconClassName: never(CLASS_NAME),
  calendarIconClassname: never(CLASS_NAME),
  clearButtonClassName: never(CLASS_NAME),
  dayClassName: never(CLASS_NAME),
  monthClassName: never(CLASS_NAME),
  popperClassName: never(CLASS_NAME),
  timeClassName: never(CLASS_NAME),
  weekClassName: never(CLASS_NAME),
  weekDayClassName: never(CLASS_NAME),
  wrapperClassName: never(CLASS_NAME),
  yearClassName: never(CLASS_NAME),
  outsideClickIgnoreClass: never(CLASS_NAME),
  children: never(RENDER),
  icon: never(RENDER),
  customInput: never(RENDER),
  customTimeInput: never(RENDER),
  calendarContainer: never(RENDER),
  popperContainer: never(RENDER),
  renderCustomHeader: never(RENDER),
  renderCustomDayName: never(RENDER),
  renderDayContents: never(RENDER),
  renderMonthContent: never(RENDER),
  renderQuarterContent: never(RENDER),
  renderYearContent: never(RENDER),
  monthHeader: never(RENDER),
  monthFooter: never(RENDER),
  dayNamesHeader: never(RENDER),
  formatWeekDay: never(RENDER),
  formatWeekNumber: never(RENDER),
  formatMultipleDates: neverForDevelopers(
    'Formats several picked dates; works only with "selectsMultiple", a candidate setting.',
  ),
  filterTime: never(RENDER),
  isWeekDisabled: never(RENDER),
  containerRef: never('React ref: code, not data.'),
  customInputRef: never('React ref: code, not data.'),
  popperTargetRef: never('React ref: code, not data.'),
  portalHost: never('DOM node: code, not data.'),
  popperModifiers: never('Positioning library internals.'),
  popperProps: never('Positioning library internals.'),
  disabledKeyboardNavigation: never('Turning off keyboard navigation harms accessibility.'),
  date: neverForDevelopers(INTERNAL),
  selectingDate: neverForDevelopers(INTERNAL),
  onMonthSelectedInChange: neverForDevelopers(INTERNAL),

  // Candidates for later settings.
  selectsMultiple: candidate('Pick several separate dates; changes the value to a list.'),
  yearItemNumber: candidate('Number of years shown in the year picker.'),
  focusSelectedMonth: candidate('With several months, focus the month of the picked date.'),
  usePointerEvent: candidate('Use pointer events instead of mouse events.'),
  adjustDateOnChange: candidate('Move the picked date when navigating months.'),
  showDateSelect: candidate('Show the date grid together with a time or month picker.'),
  showMonthYearPicker: candidate(PICKER_MODE),
  showFullMonthYearPicker: candidate(PICKER_MODE),
  showTwoColumnMonthYearPicker: candidate(PICKER_MODE),
  showFourColumnMonthYearPicker: candidate(PICKER_MODE),
  showQuarterYearPicker: candidate(PICKER_MODE),
  showYearPicker: candidate(PICKER_MODE),
  showWeekPicker: candidate(PICKER_MODE),
  showTimeSelect: candidate(TIME),
  showTimeSelectOnly: candidate(TIME),
  showTimeInput: candidate(TIME),
  showTimeCaption: candidate(TIME),
  timeFormat: candidate(TIME),
  timeIntervals: candidate(TIME),
  timeCaption: candidate(TIME),
  timeInputLabel: candidate(TIME),
  minTime: candidate(TIME),
  maxTime: candidate(TIME),
  includeTimes: candidate(TIME),
  excludeTimes: candidate(TIME),
  injectTimes: candidate(TIME),
  timeZone: candidate(TIME),
} satisfies Record<LibraryProp, PropReview>

type Inventory = typeof PROP_INVENTORY

type IsDeveloperProp<Review> = Review extends { combined: true }
  ? true
  : Review extends { ownedByComponent: true } | { blockedForDevelopers: true }
    ? false
    : Review extends { decision: 'host' | 'never' }
      ? true
      : false

/** The react-datepicker props a developer may pass through `datePickerProps` (see the decisions above). */
export type DeveloperPropName = {
  [Prop in keyof Inventory]: IsDeveloperProp<Inventory[Prop]> extends true ? Prop : never
}[keyof Inventory]

/** The runtime twin of DeveloperPropName: whether a developer may pass a prop with this review. */
export function isDeveloperProp(review: PropReview): boolean {
  switch (review.decision) {
    case 'exposed':
      return review.combined === true
    case 'host':
      return review.ownedByComponent !== true
    case 'never':
      return review.blockedForDevelopers !== true
    case 'candidate':
      return false
  }
}
