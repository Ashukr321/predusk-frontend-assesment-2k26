# TODO

Working checklist for the Annotation Activity Console take-home. Mirrors the sections
in `docs/problem-statement.md`. Updated as work lands; check this before starting a new
session so work doesn't get duplicated or missed.

## Done (this session — project initialization)

- [x] Explained the problem statement (scenario, required stack, grading weights, Part
      1/2/3 breakdown) back to the user before starting.
- [x] Scaffolded Next.js 16.2.10 (App Router, TypeScript strict, Tailwind, ESLint) via
      `create-next-app`.
      - Deviation flagged: Next 16 requires React 19, not the spec's React 18 (see
        README.md / DECISIONS.md).
- [x] Installed Redux Toolkit + react-redux, localforage, react-markdown + remark-gfm +
      rehype-raw + rehype-sanitize + dompurify, Jest + jest-environment-jsdom +
      @testing-library/react + jest-dom + user-event.
- [x] `mock-server/` created with the exact `package.json` + `server.js` from the
      brief's appendix, unmodified.
- [x] `buggy/TaskTicker.tsx` copied verbatim from the appendix (not fixed yet --
      that's Part 2, tracked below).
- [x] Domain typing (`src/types/task.ts`): `RawTask` (messy/untrusted shape) vs. `Task`
      discriminated union (`ImageTask | AudioTask | TextTask | UnknownTask`), canonical
      `TaskStatus` enum, WS event types.
- [x] Real normalizer (`src/lib/normalize.ts`): handles unknown `type`, inconsistent
      status casing/spelling, epoch-ms vs. ISO timestamps, string/number
      `annotationCount`, null `assignee`. Never throws, never drops a record, flags
      `hasDataIssues`. Decisions documented inline + in DECISIONS.md.
- [x] Redux slice (`src/features/tasks/tasksSlice.ts`) with `createEntityAdapter`,
      `fetchTasks` thunk, and `applyFeedEvent` reducer handling all three WS event
      kinds, including the "event references a task not yet loaded" case.
- [x] Selectors (`src/features/tasks/tasksSelectors.ts`): `selectAllTasks`,
      `selectTasksMeta`, memoized `makeSelectVisibleTasks` (type/status/search filter +
      sort).
- [x] `useTaskFeed` hook: WebSocket subscription with exponential-backoff reconnect,
      dispatches validated events into the slice.
- [x] `useStreamedSummary` hook: native `EventSource` against the SSE endpoint,
      accumulates chunks, cancels/replaces cleanly on task switch, surfaces stream
      errors.
- [x] `TaskSummary` component: renders streamed markdown via
      `react-markdown` + `remark-gfm` + `rehype-raw` + `rehype-sanitize`
      (`defaultSchema`) -- no `dangerouslySetInnerHTML` anywhere in the path. Verified
      against the mock server's actual `<img onerror>` / `<script>` payload.
- [x] `lib/indexeddb.ts`: localforage wrapper for caching the normalized task list
      (not yet wired into app startup -- see below).
- [x] Redux `Provider` wired into `app/layout.tsx` via `app/providers.tsx`.
- [x] Jest configured via `next/jest` (`jest.config.ts`, `jest.setup.ts`), `npm test`
      script added.
- [x] Tests: normalizer (9 cases), one selector (`makeSelectVisibleTasks`, including a
      memoization check), one RTL component interaction (`TaskList` search filtering
      updates visible rows). 15 tests, all passing.
- [x] `DECISIONS.md` and `README.md` written (kept up to date as more lands).
- [x] Verified clean: `npx tsc --noEmit`, `npm run lint` (0 errors/warnings),
      `npm test` (15/15 passing), `npx next build` (successful production build).

## Next up — Part 1: Build

- [ ] **UI - task list**: replace the minimal `TaskList` (search-only right now) with
      the full list/table: sort (updated time + one more, e.g. title), type + status
      filter controls, pagination controls wired to `fetchTasks({page, pageSize})`.
- [ ] **UI - detail panel**: build `TaskDetail` for the selected task; must visibly
      reflect live WebSocket updates (status/assignee) without a manual refresh.
- [ ] **Loading/error/empty/partial states**: surface `tasksMeta.status`/`.error`
      deliberately in the list UI (currently only the data layer tracks this).
- [ ] **IndexedDB wiring**: on app mount, hydrate from `readCachedTasks()` via
      `hydrateFromCache` before `fetchTasks` resolves; show a "cached / stale" badge
      driven by `tasksMeta.source` until it flips to `"network"`; call
      `writeCachedTasksAsync` after a successful fetch.
- [ ] **Unknown-event-id follow-up**: decide + implement what happens with
      `unknownEventTaskIds` (e.g. a small "N updates for tasks not shown" affordance,
      optionally fetch-on-demand via `fetchTaskById`).
- [ ] Wire `useTaskFeed()` and `<TaskSummary taskId={selected} />` into the actual page.

## Next up — Part 2: Bug hunt

- [ ] Fix the (at least four) bugs in `buggy/TaskTicker.tsx`:
      - (A) stale-closure `tick` in the clock interval (`setTick(tick + 1)` never sees
        updated `tick`; needs the functional updater form).
      - (B) fetch effect fires with `selectedId === null` on mount (fetches
        `/api/tasks/null`) and unconditionally pushes onto **mutated** `prev` state
        (`prev.push` mutates the array in place instead of returning a new one), plus
        no cleanup/guard against a stale response after rapid selection changes.
      - (C) `tasks.sort(...)` mutates state in place (same array reference back into
        `setTasks`'s closure) instead of sorting a copy, and re-sorts unmemoized on
        every render.
      - `key={i}` (array index) instead of `key={t.id}` -- breaks reconciliation once
        the list is reordered/filtered.
      - Confirm there isn't a 5th once fixes are in (brief says "there are at least
        four... finding more is a good sign").
- [ ] Write the 1-3 sentence root-cause + fix explanation per bug in `DECISIONS.md`.

## Next up — Part 3: DECISIONS.md

- [ ] Keep expanding as UI/IndexedDB/bug-hunt work lands (sections already scaffolded).
- [ ] Fill in the "what I'd do differently" section once more of Part 1 is built.

## Bonus (only after the above is solid)

- [ ] Optimistic "assign to me" with rollback.
- [ ] Virtualization for the task list.
- [ ] `redux-persist` for filter/UI state.
- [ ] Small derived metric (tasks-per-status) as a simple chart.
- [ ] Cache streamed summaries in IndexedDB.

## Submission checklist (final pass, do last)

- [ ] Fresh clone/`npm install` + `npm run dev` works from scratch.
- [ ] `npm test` passes.
- [ ] README covers running the app **and** the mock server.
