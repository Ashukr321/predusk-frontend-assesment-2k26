# Annotation Activity Console

An internal console for annotators' tasks (image/audio/text): status, assignee, live
updates from a WebSocket feed, and an AI summary streamed and rendered as sanitized
markdown. Built for the Frontend Take-Home (see `docs/problem-statement.md`).

## Tech stack

- Next.js 16 (App Router) + React 19 + TypeScript (strict mode)
- Redux Toolkit (`createEntityAdapter`, thunks, memoized selectors)
- Tailwind CSS
- Jest + React Testing Library
- `localforage` (IndexedDB) for client-side task list caching
- `react-markdown` + `remark-gfm` + `rehype-raw` + `rehype-sanitize` for safe streamed markdown

See `DECISIONS.md` for the reasoning behind these choices, the normalization approach,
the sanitization pipeline, and the real-time merge strategy.

> Note on the required stack: the brief asks for React 18. Next.js 16 requires React 19
> as a peer dependency, so pinning React 18 isn't possible without downgrading Next.js.
> Since Next.js 16 App Router was the explicit ask, this project runs on React 19
> instead -- flagged here and in `DECISIONS.md` rather than silently deviating.

## Running it

You'll need two terminals: one for the mock backend, one for the Next.js app.

**1. Mock server** (REST + WebSocket + SSE streaming, on `http://localhost:4000`):

```bash
cd mock-server
npm install
npm run mock
```

**2. App** (from the repo root, on `http://localhost:3000`):

```bash
npm install
npm run dev
```

T