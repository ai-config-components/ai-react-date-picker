---
name: new-component-creation
description: "Use when creating or changing React components of ai-date-picker in packages/ai-react-date-picker/ and apps/demo/ (engine components such as the chat, demo workbench components such as the JSON editor, and adapter preview components). Small focused components, kebab-case files, named Props types, schema-validated input with inline messages, and destructured hooks."
---

# New component creation

Applies to hand-written React components in `packages/ai-react-date-picker/src/` and `apps/demo/src/`. Adapted from the ai-component-platform skill of the same name.

## Size and composition

- Small components with one responsibility; split large ones into reusable parts.
- Composition over inheritance; functional components only.
- Pass data and callbacks through props instead of global state or context, unless several distant components truly share it.
- Engine components (`packages/ai-react-date-picker/src/engine/`) never import a UI library such as react-datepicker; only adapters do (`CLAUDE.md` "Structure").
- Prefer a well-maintained library for common UI patterns over reinventing them, but agree new dependencies first, pin the exact version and record them in `THIRD_PARTY_NOTICES.md`.
- Reuse an existing component before creating a similar one.

## Naming and props types

- Files in kebab-case: `json-config-editor.tsx` for `JsonConfigEditor`, `use-config-draft.ts` for `useConfigDraft`, `map-config.test.ts`. Keep framework-required names (`index.tsx`, `main.tsx`).
- Component and type names in PascalCase; hooks and functions in camelCase.
- Every component with props declares a named `type <ComponentName>Props` in its file (move it only when genuinely shared). No inline object types in the parameter signature.

```tsx
type DatePickerPreviewProps = {
  config: DatePickerConfig;
  onChange: (value: string | null) => void;
};

export function DatePickerPreview({ config, onChange }: DatePickerPreviewProps) {
  // ...
}
```

## Input and validation

- Config validation goes through the adapter's JSON Schema and validator (`CLAUDE.md` hard rule 1); never re-implement those rules in click handlers or components.
- Show a readable message directly under every invalid control or editor. Use `noValidate` on native `<form>` elements so browser popups don't hide inline messages.
- Keep server/chat errors separate from validation errors. Invalid input never triggers a request or changes the applied config; fixing it allows resubmitting without losing valid values.
- Dates stay ISO `YYYY-MM-DD` strings in state and config; convert to `Date` only in the adapter mapper.
- Verify empty and whitespace-only values and boundary values; a type check does not prove messages appear.

## Hook usage

Destructure only what the component uses and alias generic names to domain names:

```tsx
const { config: appliedConfig, error: parseError } = useConfigDraft(text);
```

## Verify

Run the type-check and `npm test` at the repository root, and look at the component in the browser for visual changes.
