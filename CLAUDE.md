# Rules for every session

Guidance for coding agents (and people) working in this repository. Read this file, `CONTRIBUTING.md` and `docs/design.md` before starting work.

## The project in one paragraph

A chat agent changes the configuration of an existing UI component (react-datepicker first). The AI only produces a settings object; it never writes component code. The settings are validated against a JSON Schema before they are applied. The component's own options are the boundary: if the library cannot do it, the answer is "not supported".

## Hard rules

1. **The config schema is the source of truth.** Every setting the AI may change is in the schema, with a plain-English description. Nothing outside the schema is applied.
2. **Git: one issue, one branch, one pull request** (details in `CONTRIBUTING.md`).
   - Every piece of work has a GitHub issue (a story, a bug or a decision). Ask the person you're working for before creating one.
   - Keep issues few: an issue only for work that's next (ideas go in the roadmap in `docs/design.md`). Fold small related work into an open story, and unrelated small work into the standing Housekeeping story. Group the related bugs from one session into one issue.
   - Work on a branch named after its issue, `<issue>-<short-name>` (for example `9-config-mode`), cut from `main`. Never commit to `main` directly.
   - Make small, clear commits. You may tidy unpushed commits on your own branch, and only those. Never rewrite pushed commits on a shared branch, and never force-push one.
   - Push, open a pull request, comment on GitHub or delete a branch only when the person you're working for asks.
   - The pull request follows `.github/pull_request_template.md` and ends with `Closes #<issue>`. It is squash-merged, so its title and Why become the commit on `main`.
3. **Every issue explains why.** In a year, the issue is where someone looks to learn why the work was done.
   - A story has **Why**, **What**, **Acceptance criteria** and **Out of scope**.
   - A decision has **Context**, **Question** and **Options**, and closes with a comment that records the answer and why.
   - Use the issue forms in `.github/ISSUE_TEMPLATE/`, or the same headings with `gh issue create`. Put what a later reader needs in the issue, not only in notes kept elsewhere.
4. **Comments say why on their own.** Don't cite issue numbers or outside documents in code comments; state the reason in a sentence.
5. **No secrets in the repo.** API keys go in environment variables or user secrets; `.env` files are git-ignored.
6. **Third-party code:** record anything copied or adapted in `THIRD_PARTY_NOTICES.md` with its licence.
7. **Decisions:** most choices are everyday ones and need no record beyond the code or a line in the commit message. A choice inside a story's scope goes in the story issue or its commit. Open a decision issue only for the maintainer's call: real options that block or shape later work.

## Stack

- React + TypeScript (Vite), `strict: true`
- react-datepicker (exact version pinned), date-fns
- Server handler: ASP.NET Core (.NET 10) calling any `IChatClient` (Microsoft.Extensions.AI) the customer registers, so the customer chooses the model and holds the API key
- LLM: tool calling, with the config schema as the tool's input schema
- Dates: ISO strings `YYYY-MM-DD` in every config and message; never JS `Date` objects in stored JSON

## Structure

- Each library lives in its own adapter: a config schema plus a mapper from config to the library's props. The engine (chat, validation, preview, versions) stays library-neutral.
- Components have two modes: `render` (no AI) and `config` (adds our chat). The chat talks to the server only through the JSON chat contract in `docs/design.md`.
- Each project has its own `README.md` (what it is, how it connects) and, where it has rules of its own, a `CLAUDE.md`: `packages/ai-react-date-picker/`, `apps/demo/` and `server/`. Put a rule that applies to one project in that project's `CLAUDE.md`, not here.

## Conventions

- Tests live in each workspace's `tests/` folder, mirroring `src/`; `npm test` and `dotnet test` (from `server/`) pass before a pull request.
- Write TypeScript tests with the `frontend-test-writing` skill (`.claude/skills/frontend-test-writing/SKILL.md`): accessible queries, `user-event`, the helpers in `tests/test-utils.ts`; `npm run lint` checks test files.
