# Memory Rummy

A fast card game of memory, speed and sabotage. Rules: [docs/game-design.md](docs/game-design.md).

## Getting started

Requires Node 22 (see `.nvmrc`) and pnpm (`corepack enable pnpm`).

```bash
pnpm install
pnpm dev        # play in the browser at http://localhost:5173
```

## Commands

| Command          | What it does                                |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Run the web app with live reload            |
| `pnpm test`      | Run all tests (`pnpm test:watch` to watch)  |
| `pnpm check`     | Formatting, lint, type check and tests      |
| `pnpm build`     | Build the web app into `apps/web/dist`      |
| `pnpm format`    | Format all code                             |

## Project layout

```
packages/engine   The rules: pure TypeScript, no UI, fully tested
packages/bots     Computer players, deciding from what they are allowed to see
apps/web          The browser game (React + Vite), built on the engine
docs/             Rules, architecture and playtest notes
```

How the pieces fit together: [docs/architecture.md](docs/architecture.md).
