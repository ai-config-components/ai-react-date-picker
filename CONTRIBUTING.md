# Contributing

Thank you for helping. This page explains how work is planned, done and merged here.

## What the project is

A chat agent changes the settings of an existing UI component (react-datepicker first). The AI only produces a settings object, which is checked against a JSON Schema before it is applied; it never writes component code. If the library cannot do something, the answer is "not supported". `README.md` shows how to run it, and `docs/design.md` has the design.

## Filing an issue

Every piece of work starts as an issue. Pick a template when you open one:

- **Bug report:** what happened, what you expected, which package, and the versions.
- **Feature request:** what you want, and why.
- **Story** (a planned piece of work): **Why**, **What**, **Acceptance criteria** and **Out of scope**.
- **Decision** (an open question for the maintainer): **Context**, **Question** and **Options**. It closes with a comment that records the answer and why.

**Keep issues few.** Every change belongs to an issue, so issues must stay meaningful:

- Open an issue only for work that's next. Ideas and "someday" items go in the roadmap in `docs/design.md`.
- A story is one reviewable unit of value, roughly a day to a few days of work. Fold small related work into an open story, and unrelated small work (typos, small doc fixes) into the standing **Housekeeping** story.
- Group the related bugs found in one session into one issue with a checklist. A bug gets its own issue only if it's serious or needs its own design.
- Keep about 10 issues open at most. Use a milestone to group a larger goal.

**Not every choice is a decision.** Everyday choices (naming, layout, helpers, tests) need no record beyond the code or a line in the commit message. A choice inside a story's scope goes in the story or its commit. Open a decision issue only when the maintainer must choose between real options and later work depends on the answer.

**Every issue explains why.** In a year, the issue is where someone will look to learn why a piece of work was done. Write it so that a person who missed the conversation can understand it. Put what matters in the issue, not only in notes kept elsewhere.

Blank issues are turned off, so every issue goes through one of these templates. A story or decision needs the maintainer's agreement before work starts.

## Working on a change

1. **One issue, one branch, one pull request.** Fork the repository (or, for maintainers, branch in it) and name the branch after the issue: `<issue>-<short-name>`, for example `9-config-mode`.
2. **Small, clear commits.** Tidy your own branch as you like before review. Never rewrite `main` and never force-push a branch someone else works on.
3. **Run the checks** (see below) before you open the pull request.
4. **Open a pull request** that fills in the template (Why, What, Checked locally) and ends with `Closes #<issue>`.
5. **CI** (`.github/workflows/ci.yml`) runs the web checks on Node 24, `dotnet test` on .NET 10 and a container build on every pull request and every push to `main`. It must pass.
6. **The maintainer reviews and squash-merges**, so `main` reads as one commit per issue, and each commit says why as well as what.

## Dependency updates

Every dependency is pinned to an exact version, so a build is reproducible and nothing changes until an upgrade is reviewed. Two kinds stay ranges, so customers are not forced onto our exact versions:

- **Peer dependencies** (React).
- **Runtime dependencies of the published npm package** (`date-fns`, `@cfworker/json-schema`) use `^`, so a customer already on a newer minor version does not bundle a second copy. `package-lock.json` still fixes the version we build and test with, and Renovate updates the lock file within the range. `react-datepicker` is the exception and stays exact, because the mapper is checked against the version we reviewed (see below).

NuGet versions are minimums by nature; see the NuGet rule in `.github/renovate.json`.

- **Renovate** (`.github/renovate.json`) opens a pull request for each update to npm, NuGet, the .NET SDK, GitHub Actions and the container's base images. CI checks it before it is merged.
- **Security:** GitHub's Dependabot alerts and security updates are on.

### Upgrading react-datepicker

We depend on the published react-datepicker, pinned exactly, and never fork it. The prop inventory in `packages/ai-react-date-picker/src/adapters/react-datepicker/mapping/datepicker-props.ts` lists every prop its types declare, each marked `exposed` (set by our mapper), `host` (comes from the host app), `never` (code rather than data, with a reason) or `candidate` (could become a setting later). Customers store our settings, not library props, so a renamed prop changes only the mapper and saved configs keep working.

For each upgrade:

1. Read the release notes from the pinned version to the new one, especially for `exposed` props: the type check can't see a prop that keeps its name but behaves differently.
2. Install the new version with an exact pin: `npm install react-datepicker@<version> -w packages/ai-react-date-picker`.
3. `npm run typecheck` names every added and removed prop. Classify each new one and remove each removed one. Discuss a new `candidate` in an issue before exposing it.
4. Update the schema, config type and mapper for any change to an `exposed` prop, keeping existing settings working.
5. Set `REVIEWED_VERSION`, update `THIRD_PARTY_NOTICES.md`, run `npm test`, and check the preview in the browser.
6. One commit for the upgrade, saying what changed and what was decided.

## Changing the settings

The schema in `schemas/` is the source of truth, and both the browser and the server read it. `schemas/README.md` explains how to add or change a setting, and how a rule that JSON Schema can't express is written once for each side with a shared test case.

## Running the checks

Web (Node.js 24 or later), at the repository root, which is an npm workspace holding the package and the demo:

```bash
npm install
npm test
npm run typecheck
npm run lint
npm run build
npm run build:site
npm run check:package   # the packed npm package: package.json fields, exports, and types under each module resolution
```

Server (.NET 10 SDK), from `server/` (its `global.json` picks the test runner):

```bash
cd server
dotnet test
```

The tests need no API key: the server tests use a fake chat client.

## Releasing

The npm package `ai-react-date-picker` and the NuGet package `AiReactDatePicker.Server` share one version, because both follow the same chat contract and customers should be able to tell which versions go together. While the version is `0.x`, a minor version may break things; say so in the release notes.

1. In a pull request (on its own issue, or the issue whose work is being released), set the new version in `packages/ai-react-date-picker/package.json` and `server/src/AiReactDatePicker.Server/AiReactDatePicker.Server.csproj` (`<Version>`), and run `npm install` so `package-lock.json` follows. Merge it.
2. Tag the merge commit on `main` and push the tag: `git tag v0.2.0` and `git push origin v0.2.0`. A version with a suffix, such as `v0.2.0-beta.1`, is a prerelease and goes to npm's `next` tag.
3. The release workflow (`.github/workflows/release.yml`) runs the CI checks, checks that the tag matches both versions, and packs both packages. The maintainer approves the `release` environment, and the workflow publishes to npm and nuget.org and creates the GitHub Release with generated notes. Edit the notes to name breaking changes.

No registry key is stored: npm and nuget.org trust the workflow through trusted publishing, which the top of `release.yml` explains how to set up. The very first npm version is published by hand, because npm can only trust a workflow for a package that exists. The storage package and the container image are not released yet.

## Other rules

- **The config schema is the source of truth.** Every setting the AI may change is in `schemas/`, with a plain-English description. Nothing outside the schema is applied.
- **No secrets in the repository.** API keys go in environment variables or user secrets; `.env` files are git-ignored.
- **Third-party code:** record anything copied or adapted in `THIRD_PARTY_NOTICES.md`, with its licence.
- **Security issues:** don't open a public issue; see `SECURITY.md`.
- **Licence:** contributions are accepted under the project's MIT licence (`LICENSE`).
