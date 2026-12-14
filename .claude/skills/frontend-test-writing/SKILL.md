---
name: frontend-test-writing
description: "Use when writing, changing or reviewing TypeScript tests of ai-date-picker (Vitest, Testing Library, user-event) in packages/ai-react-date-picker/tests/ and apps/demo/tests/: where tests go, which queries to use, interactions, faking the network and time, shared helpers and what not to test."
---

# Frontend test writing

Applies to the Vitest tests in `packages/ai-react-date-picker/tests/` and `apps/demo/tests/`. Not to the .NET tests in `server/tests/`, which have their own conventions.

## Where tests go

- Each workspace keeps its tests in `tests/`, mirroring `src/`, so `src/` holds only product code: `src/engine/chat/services/config-chat-client.ts` is tested by `tests/engine/chat/services/config-chat-client.test.ts`. Move or rename the test when its source file moves.
- Names: `<source-file>.test.ts`, or `.test.tsx` when the test renders JSX. Fixtures are `*.fixture.ts`, beside the tests that use them.
- Import the code under test with a relative path (`../../../src/...`). Never import test code from `src/`.
- Shared helpers are in `packages/ai-react-date-picker/tests/test-utils.ts` (the demo imports them from there too). Look there before writing a helper; when two files need the same helper, move it there.

## Finding elements

Choose queries in this order, as a user or a screen reader finds things:

1. `getByRole` with a name: `screen.getByRole('button', { name: 'Keep' })`
2. `getByLabelText`: `screen.getByLabelText('Ask for a change')`
3. `getByText` for text that isn't in a control
4. `getByTestId`: only if nothing above works, and better to give the element a real label instead
5. `container.querySelector`: last resort, with a comment saying why. Today this is for react-datepicker parts that have no role or name (month containers, week numbers, holiday marks, the portal, the Today div) and our own class for the preview.

- Use `screen`, not the queries returned by `render`.
- `getBy…` when the element must be there, `queryBy…` only to check something is absent, `findBy…` for anything that appears after a promise resolves (`expect(await screen.findByText('Size is 2.')).toBeInTheDocument()`).
- Calendar days: `calendarDay('2027-01-13')` finds a day by its accessible name. Check state through ARIA attributes (`aria-disabled`, `aria-selected`), not react-datepicker's CSS classes. Pass a date-fns format for another locale (the demo uses en-GB).

## Interactions

- Use `user-event`, not `fireEvent`: `const { user } = renderWithUser(<Thing />)`, then `await user.click(…)`, `await user.type(…)`, `await user.keyboard('{Enter}')`. Always `await` it.
- No `act()` wrappers: Testing Library and `user-event` already wrap updates in `act`.
- `user.type` reads `{` and `[` as key names. For JSON, use `await user.clear(box); await user.click(box); await user.paste(json)`.
- To ask the chat for a change: `await askChat(user, 'show two months')`.
- `fireEvent` only for an event `user-event` cannot produce, with a comment saying which.

## Faking the network and time

- Never call a real server or model.
- Code that takes a `fetchImpl` (such as `sendConfigChat`): pass a `vi.fn<typeof fetch>()`.
- Components that call `fetch` themselves: `const fetchMock = mockFetch()`, answer with `fetchMock.mockResolvedValueOnce(jsonResponse(200, { … }))`, and read what was sent with `lastRequestBody(fetchMock)`.
- Time: `vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 5) })` or `vi.setSystemTime(…)`. Fake only `Date` when the test also uses `user-event`, so its timers still run. Pin today whenever the calendar opens on the current month.
- Cleanup is automatic, so don't write it: Testing Library unmounts after each test, `restoreMocks` and `unstubGlobals` (in `vite.config.ts`) undo `vi.spyOn` and `vi.stubGlobal`, and `tests/test-setup.ts` turns fake timers off. A test that fails can't leak into the next one.
- Silence an expected warning with `vi.spyOn(console, 'warn').mockImplementation(() => {})` and assert on it.

## Cases and types

- Tables of cases: `it.each([...])('… (%#)', …)`.
- Public types: `// @ts-expect-error <why>` for what must not compile, and `expectTypeOf` for exact types. `npm run typecheck` checks them.
- Validation rules shared with the server: add the case to `schemas/react-datepicker.config.cases.json`. Both the browser (`datepicker-shared-cases.test.ts`) and the .NET tests (`SharedValidationCasesTests`) run every case.

## What not to test

- react-datepicker's own behaviour (keyboard navigation, popper placement). Test that our config reaches it and that our component reacts.
- Snapshots of whole components. Assert the specific thing that matters.
- Implementation details: state, hook internals, private functions. Test what the user sees and what the component calls back with.

## Checks before commit

- `npm test`, `npm run typecheck` and `npm run lint` pass. Lint runs oxlint, with the Vitest and Testing Library rules on for test files only (`.oxlintrc.json`).
- No fewer tests than before, unless a test is deliberately removed and the commit says why.
- `npm run test:coverage` shows untested code (open `coverage/index.html`). It's a guide: there is no minimum to reach.
- `npm run test:ui` (in a workspace folder) opens Vitest UI in a browser for browsing and re-running tests.
