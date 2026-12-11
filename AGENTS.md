# AGENTS.md

AI Manager is a desktop app (Electron, React, TypeScript) for browsing and managing the local data of
Claude Code and Codex. Reply to the user in Vietnamese.

## Commands

- `pnpm dev`: run the app. Restart it after changing code in `src/main`.
- `pnpm test`, `pnpm typecheck`, `pnpm eslint`, `pnpm format`
- `pnpm dist`: build the `.dmg` into `release/`.

## Structure

- `src/main/`: main process, the only place that reads and writes files. `adapters/` has one folder
  per tool.
- `src/preload/`: bridge between the main process and the UI.
- `src/renderer/`: React UI.
- `src/shared/`: shared types.
- `docs/PLAN.md`: plan and deferred work.

Every text the user sees goes through `t('Vietnamese', 'English')` from `src/shared/i18n.ts`.

## Code comments

- Write all comments in the codebase in English.

## Security rules

- Only read folders the user has explicitly chosen (plus single files linked from them that the user
  confirmed). Every path must go through `resolveAllowed` in
  `src/main/security/paths.ts`.
- Never read login files (`.credentials.json`, `auth.json`, `*.key`). Mask secrets before sending data
  to the UI.
- The UI only sends ids, never paths.
- Delete only with `shell.trashItem()`.
- The app makes no network requests.
- Tests use fake data, never the user's real data.
- `references/` is third-party code kept for reference: read it, never run it.
- `claude-test/` may contain login credentials: never commit it.

## Commits

- Write commit messages and branch names in English.
- When asked to commit with no further instructions, stage all changes (`git add -A`) and put them in
  **a single commit**.
- If the user says otherwise (only some files, several commits, …), follow that instead.
