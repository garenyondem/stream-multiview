# Repository Guidance

## Commands

- Use Bun with `bun.lock`; install dependencies with `bun install`.
- Verify in this order: `bun run typecheck && bun run lint`.
- Build with `bun run build`. No test script or test files are configured.
- The sandbox starts the dev server; do not run `bun dev`.

## Structure

- This is one Next.js App Router app: `/` is `src/app/page.tsx`; `/viewer` is `src/app/viewer/page.tsx`.
- `StreamProvider` in `src/app/layout.tsx` keeps state across client navigation, not full reloads. `/viewer?data=...` restores shared streams and layout.
- `src/lib/share-utils.ts` owns YouTube ID extraction and share payloads. It uses pako deflate and URL-safe Base64.

## Project Workflow

- For persistence work, read `.kilocode/recipes/add-database.md`.
- After significant changes, update `.kilocode/rules/memory-bank/context.md`; follow `.kilocode/rules/memory-bank-instructions.md`.
- Do not auto-commit or push. The automatic commit-and-push instruction in `.kilocode/rules/development.md` needs explicit user approval.
