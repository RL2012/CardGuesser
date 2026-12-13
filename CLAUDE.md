# CLAUDE.md — CardGuesser

Terse agent brief. Full detail (architecture, card data sync, test suite, each game mode) lives in `README.md` → "Development" and "Architecture & Implementation Reference (detailed)".

## Deployment: push to main = production deploy

Every push to `main` deploys GitHub Pages (`.github/workflows/deploy.yml`, Node 24: `npm ci`, lint, test, build → `https://rl2012.github.io/CardGuesser/`). A failing lint or test blocks the deploy. After every commit, push to `main`; never commit without pushing.

Before committing, all must pass: `npm run build`, `npm run lint` (husky pre-commit runs it too), `npm test`, `npm ci` (lock file CI-compatible).

## Commands

```bash
npm run dev          # Vite (5173) + WebSocket relay (9001)
npm run dev:relay    # relay only
npm run build        # tsc -b && vite build
npm run lint         # ESLint (lint:fix to auto-fix)
npm test             # node --test tests/**/*.test.ts
npm run format       # Prettier (format:check to verify)
npm run fetch-cards  # fallback: regenerate public/cards.txt from YGOProDeck alone
```

- `npm test` has no framework: Node 24 strips types, so a file under test must import with explicit `.ts` extensions or have no imports.

## Stack and layout

- React 19 + TS + Vite, Redux Toolkit, Fuse.js, PeerJS. TS ES2022 with `verbatimModuleSyntax` + `erasableSyntaxOnly`.
- Game modes live under `src/components/<mode>/` and load via `React.lazy` in `App.tsx`. Never import a mode statically from the shell (`tests/lazyGameModes.test.ts`).
- Multiplayer (Card Categories, Codenames, Chameleon, Charades) shares `src/multiplayer/`, star topology: host is authority and relays `ToClientMsg`; clients send `ToHostMsg` to host only.
- Get peers from `createPeer()` in `src/multiplayer/shared.ts` (relay on localhost, PeerJS + metered.ca TURN elsewhere). Don't build a `Peer` in a component.
- Each lobby's mount-only effect calls `shutDownLobby` (`src/multiplayer/lobbyShutdown.ts`). Any delayed host step (`setTimeout`) must check `inGameRef` first (`isSoloRef` in Card Categories solo).
- Charades: the host sends the card only to the describer's connection (`your-card`/`next-card`), never broadcast. Keep it private.

## Invariants

- `public/cards.txt`: 16 pipe-delimited columns `id|name|frameType|type|attribute|atk|def|level|race|archetype|sets(JSON)|banTcg|views|viewsWeek|tcgDate|tcgplayerPrice`. Writers strip `|` and newlines and collapse whitespace (one stray pipe silently shifts every later column). Price Check reads per-printing `setPrice` (0 = left out); column 15 is unused.
- YgoDomainBuilder's manual "Update All Card Info" sync writes `cards.txt` and pushes `main`. Pull before pushing. A format change touches three places: `YgoDomainBuilder/Helpers/CardGuesserExport.cs`, `scripts/fetch-cards.mjs`, and `parseLine` in `src/utils/cardsParse.ts` (`tests/cardsParse.test.ts`). Never use YGOProDeck's `tcgplayer_data` (400s since 2026-09-03).
- Card data: `GET /cards.txt` with live ygoprodeck fallback, both through `playableCards` (`src/utils/cardIds.ts`, drops pre-release ids 100,000,000 to 199,999,999 and repeats). Modes gate on `status === 'succeeded'`.
- Images: `images.ygoprodeck.com/images/cards/{id}.jpg` (`cards_cropped/` for artwork). The bare `/{id}.jpg` path 404s.
- Use `useAppDispatch`/`useAppSelector` from `src/hooks/hooks.ts`, never raw react-redux hooks.
- Theme: `data-theme` on `<html>`, persisted to `localStorage`, CSS vars in `App.css`.
- PWA (`vite-plugin-pwa`): precaches shell, all mode chunks and `cards.txt` (12 MiB limit); card images and multiplayer stay online-only.

## Looking at the running app

Exception to workspace rule 3: there is no service on this box, so `npm run dev` (or `preview_start` with a launch.json name) is how you see it. Stop it after. Never start a sibling repo's server.

## Committing

Only commit when asked. Stage all modified/new files, subject ≤ 70 chars, then push. Trailer:

```
Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

## Docs sync (mandatory, same change)

A change to architecture, modes, commands, card format or conventions updates the trimmed rule here, the full detail in README's reference section, and the README Features/Game Modes list. After big changes, check the CardGuesser line under `## Projects` in the workspace-root `CLAUDE.md`.
