# Rules for the demo app

What the demo is and how it connects: `README.md` in this folder. The root `CLAUDE.md` still applies.

- **Demo only, never published.** Code that only the demo needs stays here, not in the package.
- **Use the package as a customer would**, through `ai-react-date-picker`. Reach internals through `@package-src/...` only for workbench tools, never for something a customer would also need: that belongs in the package's public API.
- **The aliases live in two files.** `vite.config.ts` and `tsconfig.app.json` map the same paths; change both together.
- **One folder per kind of file** (`pages/`, `components/`, `utils/`, `constants/`, `styles/`), even for one file. That way each file's purpose is clear from where it sits.

## Commands (from the repository root)

- `npm test -w apps/demo` and `npm run typecheck -w apps/demo`
- The public site: `npm run build:site`, then `npm run preview:site -w apps/demo`. Its chat is scripted; change `src/constants/scripted-examples.ts` when the chat contract or the schema changes.
- To see a change: the `web` launch configuration (port 5173). Config mode also needs `sample-host` (port 5180) with an API key; the JSON workbench doesn't.

## Skills

`web-module-organization`, `new-component-creation`, `frontend-test-writing`.
