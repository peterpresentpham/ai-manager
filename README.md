# AI Manager

A personal desktop app for browsing and managing the local data of AI tools, built with Electron, React and TypeScript.

- **Claude Code:** view, rename and delete conversations (moved to Trash); view settings, hooks, MCP servers, plugins and permissions.
- **Codex** (desktop app and CLI), read-only: view conversations, settings, MCP servers, plugins and permissions.

The app only reads folders you explicitly choose, and never sends data off your machine. The interface is available in Vietnamese and English.

## Running locally

Requires Node.js 22.15 or later and pnpm. Only tested on macOS so far.

```bash
git clone git@github.com:peterpresentpham/ai-manager.git
cd ai-manager
pnpm install
pnpm dev
```

When the app opens, click **Thêm thư mục** (Add folder), press `Cmd+Shift+G` and enter a path, for example `~/.claude` or `~/.codex`.

## Commands

| Command          | Description                                                                   |
| ---------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`       | Run the app in development mode. Restart it after changing code in `src/main` |
| `pnpm test`      | Run the tests                                                                 |
| `pnpm typecheck` | Type-check the project                                                        |
| `pnpm eslint`    | Lint the project                                                              |
| `pnpm format`    | Format all files with Prettier                                                |
| `pnpm build`     | Build into `out/`                                                             |
