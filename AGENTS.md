<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Engineering Guardrails (`pp-baseball`)

- **Unidirectional Layering**: Strictly preserve `src/config/*`, `src/types/*`, `src/data/*` -> `src/lib/*` -> `src/components/*` -> `src/app/*`. Never import `@/components/*` or access browser DOM globals at module scope from `data`, `lib`, `types`, or `config`.
- **Three.js GPU Lifecycle**: Initialize WebGL via `createSafeWebGLRenderer` (with `try/catch` and `webglcontextlost`/`webglcontextrestored` handling), dispose scenes/groups recursively with `disposeObject3D` and `disposeRenderer` on unmount or rebuild, and guard HMR `useEffect` hooks with `lastHmrRef` to prevent initial-mount double-builds.
- **React 19 & Next.js 16 Rules**: Never call `setState` synchronously inside `useEffect`/`useLayoutEffect` or inside 60fps `requestAnimationFrame` loops (use refs/direct DOM updates for frame-driven UI). Do not use deprecated `forwardRef` (accept `ref` as a standard prop). Under `cacheComponents: true` / `partialPrefetching: true`, wrap dynamic `params` and `searchParams` reads in `<Suspense>`.
- **Route & Dev Debugger Gating**: Keep internal/unreleased routes (`/characters`, `/render-quiz-cover`, and `/pitches` while `status === "coming_soon"`) gated with `notFound()` in production. Gate `?dev=1`/`?debug=1` debuggers behind `process.env.NODE_ENV !== "production"` and `dynamic(..., { ssr: false })` so production client bundles exclude them.
- **Design Tokens & SVG Accessibility**: Keep `--font-sans` mapped to `var(--font-geist-sans)` and `--brand-*` registered in `@theme inline` (`src/app/globals.css`). Use React `useId()` for SVG `<defs>` / `<clipPath>` / `<mask>` IDs, and avoid nested interactive elements (`<button>` inside `<button>` or `role="button"`).
- **Canonical Verification Commands**: Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` before completing changes.

