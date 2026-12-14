// Helpers shared by the TypeScript tests. Test code only: never imported from src/ or the package entry.
// The demo's tests import it too (apps/demo/tests).
import { render, screen, type RenderOptions } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { format } from 'date-fns'
import type { ReactElement } from 'react'
import { vi } from 'vitest'
import { isoToDate } from '../src/shared/iso-date'

/** Renders the UI and returns a user-event `user` with the render result, as Testing Library recommends. */
export function renderWithUser(ui: ReactElement, options?: RenderOptions) {
  return { user: userEvent.setup(), ...render(ui, options) }
}

/** A fetch Response with a JSON body, as the server handler sends. */
export function jsonResponse(status: number, json: unknown): Response {
  return new Response(JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } })
}

/** A typed fetch mock, stubbed as the global fetch. unstubGlobals puts the real one back after the test. */
export function mockFetch() {
  const fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

export type FetchMock = ReturnType<typeof mockFetch>

/** The JSON body of the last request the fetch mock received. */
export function lastRequestBody<Body = Record<string, unknown>>(fetchMock: FetchMock): Body {
  return JSON.parse(fetchMock.mock.calls.at(-1)?.[1]?.body as string) as Body
}

/**
 * Types a request into the chat's "Ask for a change" box and presses Send, as a user would.
 * user-event reads `{` and `[` as key names; write them as `{{` and `[[` in `text`.
 */
export async function askChat(user: UserEvent, text: string) {
  const box = screen.getByLabelText('Ask for a change')
  await user.clear(box)
  await user.type(box, text)
  await user.click(screen.getByRole('button', { name: 'Send' }))
}

/** react-datepicker's day label in its default (en-US) locale, as in "Wednesday, January 13th, 2027". */
export const US_DAY_LABEL = 'EEEE, MMMM do, yyyy'

/**
 * A day of the shown calendar, found by its accessible name ("Choose …" or "Not available …"),
 * not by react-datepicker's CSS classes. `isoDate` is YYYY-MM-DD; pass `dayLabel` (a date-fns
 * format) when the picker has a locale other than en-US.
 */
export function calendarDay(isoDate: string, dayLabel = US_DAY_LABEL): HTMLElement {
  const date = isoToDate(isoDate)
  if (Number.isNaN(date.getTime())) throw new Error(`Not an ISO date: ${isoDate}`)
  const label = format(date, dayLabel)
  return screen.getByRole('gridcell', { name: (name) => name.endsWith(` ${label}`) })
}
