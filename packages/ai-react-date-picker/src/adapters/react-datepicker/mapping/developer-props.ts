import type { DatePickerProps } from 'react-datepicker'
import { PROP_INVENTORY, isDeveloperProp, type DeveloperPropName, type PropReview } from './datepicker-props'

// Developer props: react-datepicker props the host app passes in
// code through `datePickerProps`. They never overlap the props the config sets,
// so the config always wins; the one exception is `filterDate`, where both
// rules apply.

/** The prop's type in whichever react-datepicker variant (single, range, multiple) declares it. */
type LibraryPropType<Prop extends PropertyKey> = DatePickerProps extends infer Variant
  ? Variant extends unknown
    ? Prop extends keyof Variant
      ? Variant[Prop]
      : never
    : never
  : never

/**
 * react-datepicker props passed in code: event callbacks, form and aria
 * attributes, class names, custom rendering and `filterDate`. Props the config
 * controls, props reserved for future settings, and the value props our
 * component owns are not accepted.
 */
export type DeveloperDatePickerProps = { [Prop in DeveloperPropName]?: LibraryPropType<Prop> }

const INVENTORY: Partial<Record<string, PropReview>> = PROP_INVENTORY

export type BlockedProp = { name: string; why: string }

export type SplitDeveloperProps = {
  /** The props that may reach react-datepicker. */
  accepted: DeveloperDatePickerProps
  /** Props passed anyway (from plain JavaScript, or with a cast), with the reason each is dropped. */
  blocked: BlockedProp[]
}

/** Keeps the props a developer may pass and lists the rest with the reason they are dropped. */
export function splitDeveloperProps(props: object | undefined): SplitDeveloperProps {
  const accepted: Record<string, unknown> = {}
  const blocked: BlockedProp[] = []
  for (const [name, value] of Object.entries(props ?? {})) {
    const review = Object.hasOwn(INVENTORY, name) ? INVENTORY[name] : undefined
    if (review && isDeveloperProp(review)) accepted[name] = value
    else blocked.push({ name, why: whyBlocked(review) })
  }
  return { accepted: accepted as DeveloperDatePickerProps, blocked }
}

function whyBlocked(review: PropReview | undefined): string {
  switch (review?.decision) {
    case undefined:
      return 'it is not a react-datepicker prop'
    case 'exposed':
      return `the config controls it (setting ${review.settings.map((setting) => `"${setting}"`).join(', ')})`
    case 'candidate':
      return `it is reserved for a future setting (${review.note})`
    case 'host':
    case 'never':
      return review.reason
  }
}

type DateFilter = (date: Date) => boolean

/** Both filters must allow a date; either may be missing. */
export function combineFilterDate(
  configFilter: DateFilter | undefined,
  developerFilter: DateFilter | undefined,
): DateFilter | undefined {
  if (!configFilter) return developerFilter
  if (!developerFilter) return configFilter
  return (date) => configFilter(date) && developerFilter(date)
}
