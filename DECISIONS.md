# DECISIONS.md

Working notes for the take-home. Kept short and honest, per the brief. This is the
document the interview walks from -- sections below match what was asked for.

## Status of this document

The project is at the "initialized scaffold" stage: domain typing/normalization, the
Redux slice + selectors, the WebSocket feed hook, and the sanitized markdown streaming
path are implemented for real (not stubs). The task list/detail UI, IndexedDB
revalidation wiring, pagination UI, and Part 2 (bug hunt) are still open -- tracked in
`.todo/TODO.md`. This file will keep growing as those land; right now it documents the
decisions already baked into the code that exists.

## Key decisions and tradeoffs

**Next.js 16 / React 19, not React 18.** The brief's required stack lists React 18,
but Next.js 16's App Router requires React 19 as a peer dependency -- there's no clean
way to pin React 18 without downgrading Next.js itself, which was the explicit ask for
this scaffold. Flagging the deviation here rather than quietly shipping it.

**RTK Query vs. thunks: went with a thunk (`fetchTasks` in `tasksSlice.ts`).** The data
needs (paginated list fetch, entity-adapter storage, WebSocket-driven mutations,
IndexedDB-first hydration) don't map cleanly onto RTK Query's cache-and-refetch model --
most of the "freshness" logic here is driven by WebSocket events and a manual
cache-then-revalidate flow, not by RTK Query's tag invalidation. A thunk + entity
adapter gives direct control over that without fighting the cache layer. Would
reconsider if the read side grows more REST endpoints with natural cache-invalidation
relationships (e.g. mutating assignment via a real POST that should invalidate the list).

**`createEntityAdapter` for storage.** Tasks are naturally keyed by `id`, and both the
initial list load and every WebSocket event (`task.updated`, `task.assigned`,
`annotation.created`) are single/multi-entity upserts. The adapter gives normalized
`{ids, entities}` storage and O(1) upserts for free, which is exactly this shape.

**Typing the messy data: discriminated union + explicit Raw vs. normalized types**
(`src/types/task.ts`). `RawTask` models exactly what the server can send (messy,
loosely typed: `type`/`status` as bare `string`, `updatedAt` as `string | number`,
`annotationCount` as `string | number`, nullable `assignee`). `Task` is the
discriminated union (`ImageTask | AudioTask | TextTask | UnknownTask`) the rest of the
app is allowed to touch. No `any` anywhere in this path -- the messy fields are typed
as the honest union of what they can be, and `normalize.ts` is the single place that
narrows them.

**Normalization approach** (`src/lib/normalize.ts`): never throw, never silently drop
a record. Every `RawTask` produces exactly one `Task`. Specific decisions, each
documented inline in the file too:
- Unrecognized `type` (e.g. `"video"`) becomes `{ type: "unknown", rawType }` -- kept
  in the list/filterable, not discarded, with the original string preserved for
  debugging/display.
- Status casing/spelling variants (`InProgress`, `QA`, `BLOCKED`, ...) are mapped
  case-insensitively onto a fixed `TaskStatus` enum; anything unrecognized maps to
  `"unknown"` rather than guessing.
- `updatedAt`: epoch-ms numbers pass through; ISO strings are parsed via `Date.parse`.
  Unparsable values fall back to `0`, not `Date.now()` -- a bad timestamp should look
  obviously wrong (very old) rather than deceptively fresh, since this field drives the
  "sort by updated" view.
- `annotationCount` string/number is coerced via `Number(...)`; `NaN` falls back to `0`.
- `assignee: null` is treated as valid data (unassigned), not an error.
- Every coercion/fallback sets `hasDataIssues: true` on the resulting task so the UI can
  surface "this record had messy data" instead of the problem being invisible.

**Real-time merge strategy** (`src/features/tasks/tasksSlice.ts`,
`useTaskFeed.ts`): the WebSocket hook only parses/validates the event shape and
dispatches it; all merge logic lives in the slice reducer (`applyFeedEvent`), so it's
unit-testable without a live socket. For events referencing a task id not currently
loaded (the mock server intentionally does this -- see its `task.updated` events for
`t120..t136`), we do **not** fabricate a full `Task` from a partial event payload
(that would mean guessing `title`, `type`, etc.). Instead the id is recorded in
`unknownEventTaskIds` so the UI can surface "N updates for tasks not currently shown"
and/or fetch that task on demand. Reconnection uses exponential backoff (500ms up to a
10s cap) on `onclose`.

## Streamed markdown: rendering safely

The AI summary endpoint streams untrusted markdown that deliberately includes raw HTML
and a script payload (`<img onerror=...>`, `<script>alert(...)</script>`). Rendering
path (`src/components/TaskSummary/TaskSummary.tsx`):

1. `useStreamedSummary` opens a native `EventSource` against `/api/tasks/:id/summary`
   and accumulates chunks into a plain string as they arrive -- no HTML parsing happens
   at this stage, it's just text concatenation.
2. That accumulated string is passed to `react-markdown`, which parses markdown into a
   syntax tree and renders it as **real React elements** -- it never calls
   `dangerouslySetInnerHTML`. This alone blocks a large class of injection, since the
   browser never parses the output as live HTML from a string.
3. `rehype-raw` converts embedded raw HTML text (the `<img>`/`<script>` chunks) into
   actual HAST nodes so they're inspectable, instead of leaving them inert.
4. `rehype-sanitize`, using `hast-util-sanitize`'s `defaultSchema`, walks that tree and
   drops any tag/attribute not on its allowlist. `<script>` isn't an allowed tag at all
   and is removed outright; `onerror`/`onclick`/etc. aren't allowed attributes on any
   tag (including `<img>`) and are stripped even where the tag itself is kept.

Sanitization happens once, in this one component, on the fully-accumulated markdown
string at render time -- not per-chunk, since a chunk boundary can split markdown/HTML
mid-token and sanitizing partial fragments would be unreliable.

**Mid-stream task switch:** `useStreamedSummary` keys its `EventSource` lifecycle off
`taskId` via `useEffect`'s cleanup -- switching `taskId` closes the previous
`EventSource` before opening a new one, and an `activeTaskIdRef` guard drops any
in-flight callback from a stream that's since been superseded, so a slow old stream can
never append text onto the newly-selected task.

**Stream errors:** `onerror` sets `status: "error"` with a message and closes the
source; the component renders that inline rather than hiding the failure.

## IndexedDB caching

Planned approach (wiring into the UI is still open, see `.todo/TODO.md`):
`src/lib/indexeddb.ts` wraps `localforage` to cache the normalized `Task[]` (not the
raw payload) plus a `cachedAt` timestamp. On load, the cached list should be dispatched
via `hydrateFromCache` immediately (tagged `source: "cache"` in slice meta) so the UI
paints something before the network responds, then the real fetch's `source: "network"`
result replaces it. Writes are fire-and-forget (`void store.setItem(...).catch(...)`)
so a large cache write never blocks the render path. Staleness is tracked via the
slice's `source` field so the UI can show "showing cached data" until it flips to
`"network"`.

## What's handled vs. deliberately not (yet)

Handled: unknown `type`, inconsistent `status` casing/spelling, mixed
epoch-ms/ISO timestamps, string/number `annotationCount`, null `assignee`, WebSocket
events for not-yet-loaded tasks, mid-stream task switching, and script/event-handler
injection in the streamed summary.

Not yet handled (tracked in `.todo/TODO.md`): the actual list/detail UI (sort, type +
status filters, pagination controls), wiring the IndexedDB cache into app startup,
optimistic "assign to me", virtualization, `redux-persist`, and the Part 2 bug fixes in
`buggy/TaskTicker.tsx`.

## What I'd do differently / do next

Wire the cache-then-revalidate flow into `page.tsx` on mount, build the actual list
and detail panel against the selectors that already exist, fix and document the
`TaskTicker` bugs, and add a couple of integration-style tests for `useTaskFeed`
(reconnect behavior, unknown-task-id handling) once the socket hook has a UI consumer
to test through.

## AI use

Used an AI assistant (via Claude Code / Cowork) to scaffold the project structure,
write the normalization/typing/slice/selector/hook code from the spec in
`docs/problem-statement.md`, and to fix ESLint's `react-hooks` errors in
`useStreamedSummary.ts`/`providers.tsx` (the newer `react-hooks/set-state-in-effect`
and `react-hooks/refs` rules). Verified by: running `npx tsc --noEmit`, `npm run lint`,
`npm test` (15 tests across the normalizer, one selector, and one RTL component
interaction), and `npx next build` -- all clean before treating this as done.
