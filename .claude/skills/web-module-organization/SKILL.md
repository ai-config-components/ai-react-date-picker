---
name: web-module-organization
description: "Use when creating or reorganizing frontend modules of ai-date-picker (packages/ai-react-date-picker/ and apps/demo/): where engine code, library adapters (config schema, mapper, preview), the chat contract types, shared helpers and demo-only code live, and what may import what."
---

# Web module organization

Adapted from the ai-component-platform skill `client-resource-organization`.

## Where things live

The repository root is an npm workspace, which keeps the package and the demo apart so the demo never ships in the package.

```
packages/ai-react-date-picker/src/   the npm package
  index.ts                    the public exports; everything else is internal
  engine/                     library-neutral: chat, validation, preview shell, versions
  engine/chat/                components/, hooks/, services/ (the chat client), utils/
  engine/chat-contract/       request/response types of the chat contract in docs/design.md
  adapters/<library>/         one folder per UI library (react-datepicker first); the adapter
                                object (<library>-adapter.ts) at its root, then:
    components/                 the public component, the picker input, preview, config mode
    hooks/                      hooks the components use
    config/                     config type, schema, default config, rules, validator, locales
    mapping/                    config -> library props, values, developer props, prop inventory
    styles/                     CSS not tied to one component (e.g. the picker theme)
  shared/                     genuinely shared helpers (e.g. ISO date helpers)

apps/demo/src/                the demo app (never published); one folder per kind of file
  App.tsx, main.tsx           the app shell and Vite entry
  pages/                      one file per view, with its own CSS: config mode, JSON workbench
  components/                 pieces the pages share: JSON editor, settings reference (CSS beside each)
  utils/                      small helpers, e.g. reading stored JSON from local storage
  constants/                  fixed demo data: picker id, storage keys, booked dates
  styles/                     global and app-shell CSS only
```

- Folders are by feature first (`engine/chat`, `adapters/<library>`, the demo app). Inside a feature with more than a handful of files, and in the demo, put each file in the folder for its kind (components, hooks, services, utils, constants, config, mapping, styles), even when that folder holds one file: the folder says what the file is for. A small feature (`engine/validation`, `engine/versions`) stays flat.
- A component's own CSS sits next to it. `styles/` holds only CSS that is not tied to one component.
- Hooks live in the feature that uses them, not in one shared `src/hooks/`, so engine code never sits beside adapter code.

- `engine/` never imports from `adapters/` or from a UI library. Adapters may import from `engine/` and `shared/`.
- The package never imports from `apps/`.
- The demo imports the public API as `ai-react-date-picker`. It may reach package internals only through `@package-src/...`, and only for demo tools. Code that only the demo uses belongs in the demo, not the package.
- Adding to `index.ts` changes the public API: agree it with the maintainer first.
- The chat contract types mirror `docs/design.md`; change the doc and the types together.
- Adapter code stays in its adapter folder; grouping does not mean merging components into one file.
- Shared helpers go in `shared/`, not under an arbitrary adapter. No circular imports.

## File granularity

- Start each folder with few files. Split only when size or distinct responsibilities justify it.
- Tests live in `tests/`, mirroring `src/`: `src/adapters/react-datepicker/mapping/map-config.ts` is tested by `tests/adapters/react-datepicker/mapping/map-config.test.ts`. Fixtures and test setup go there too.

## Reorganizing

1. List the current folders, exports and importers; agree the moves with the user first.
2. Move code and update every import together. No compatibility re-exports unless asked.
3. Keep exported names and config/contract shapes unchanged.
4. Search for stale paths; run the type-check, `npm test` and `git diff --check`.
