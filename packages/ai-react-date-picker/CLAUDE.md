# Rules for the npm package

What the package is and how customers use it: `README.md` in this folder. The root `CLAUDE.md` still applies.

- **`src/index.ts` is the public API.** Everything else in `src/` is internal. Adding, removing or renaming an export changes what customers get: agree it with the maintainer first (in the issue).
- **The engine never imports a UI library or an adapter.** Each UI library lives in its own folder under `src/adapters/`. The package never imports from `apps/`. The detail is in the `web-module-organization` skill.
- **The settings live in `schemas/`, not here.** The adapter imports the schema file; never copy it. A change to it also changes the server (see `schemas/README.md`).
- **The README is the package's public page.** When the props or behaviour change, update `README.md` in the same change.
- **Licence files ship in this folder.** `prepack` copies the root `LICENSE` here (git-ignored; never edit the copy). Anything bundled or copied into `lib/` (such as react-datepicker's CSS) gets its licence in `THIRD_PARTY_NOTICES.md` here.

## Commands (from the repository root)

- `npm test -w packages/ai-react-date-picker` and `npm run typecheck -w packages/ai-react-date-picker`
- `npm run build:lib` builds `lib/`. When exports, `package.json` or styles change, also run `npm pack -w packages/ai-react-date-picker --dry-run` and check the file list, and `npm run check:package` (CI runs it too).

## Skills

`web-module-organization` (where files go), `new-component-creation`, `frontend-test-writing`, `services-business-logic` (mapper, validator rules, keep and discard).
