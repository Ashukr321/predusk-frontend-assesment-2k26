"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import { useStreamedSummary } from "@/features/summary/useStreamedSummary";

/**
 * Renders the streamed AI summary as markdown, safely.
 *
 * Sanitization pipeline (all untrusted content passes through every step below
 * before anything reaches the DOM -- see DECISIONS.md for the full explanation):
 *
 *   remarkGfm    -- parses markdown (tables, strikethrough, etc.) into an MDAST.
 *   rehypeRaw    -- converts embedded raw HTML strings (e.g. the mock server's
 *                   `<img onerror=...>` / `<script>` payload) into actual HAST
 *                   nodes instead of leaving them as inert text, so the next step
 *                   can inspect and strip them.
 *   rehypeSanitize (defaultSchema) -- walks the HAST tree and removes any tag or
 *                   attribute not on its allowlist. `<script>` is not an allowed
 *                   tag at all and is dropped entirely; `onerror`/`onclick`/etc.
 *                   are not allowed attributes on any tag and are stripped even
 *                   from otherwise-allowed elements like `<img>`.
 *
 * Critically, react-markdown renders the sanitized tree as real React elements --
 * it never uses `dangerouslySetInnerHTML`. So even in the hypothetical case where
 * something slipped past the sanitizer, the browser would still never parse it as
 * live HTML/JS the way `innerHTML` would.
 */
export function TaskSummary({ taskId }: { taskId: string | null }) {
  const { text, status, error } = useStreamedSummary(taskId);

  if (!taskId) {
    return <p className="text-sm text-neutral-400">Select a task to load its summary.</p>;
  }

  return (
    <div className="space-y-2">
      {status === "streaming" && (
        <p className="text-xs text-neutral-400">Streaming summary…</p>
      )}
      {status === "error" && (
        <p className="text-xs text-red-600">{error ?? "Failed to load summary."}</p>
      )}
      <div className="prose prose-sm max-w-none">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeRaw, [rehypeSanitize, defaultSchema]]}
        >
          {text}
        </ReactMarkdown>
      </div>
    </div>
  );
}
