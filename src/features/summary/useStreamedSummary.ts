"use client";

import { useEffect, useRef, useState } from "react";
import { API_BASE } from "@/lib/api";

export type SummaryStatus = "idle" | "streaming" | "done" | "error";

export interface StreamedSummaryState {
  text: string;
  status: SummaryStatus;
  error: string | null;
}

const IDLE_STATE: StreamedSummaryState = { text: "", status: "idle", error: null };

/**
 * Streams the markdown summary for a task from GET /api/tasks/:id/summary (SSE).
 *
 * The endpoint is plain Server-Sent Events (unnamed `data:` frames for each chunk,
 * a final `event: done` frame), so the native `EventSource` API handles it directly --
 * no manual fetch + ReadableStream parsing needed.
 *
 * - Switching `taskId` mid-stream closes the previous EventSource before opening a
 *   new one, so a stale stream can never append text onto the wrong task.
 * - Text arrives untrusted and is rendered as markdown with sanitization at the
 *   render layer (see components/TaskSummary) -- this hook only accumulates raw text.
 * - Resetting `state` when `taskId` changes is done during render ("adjusting state
 *   when a prop changes", per React docs), not via a synchronous setState call at the
 *   top of the effect -- the effect body is reserved for the actual subscription
 *   (opening/closing the EventSource), which is what it's meant to synchronize.
 */
export function useStreamedSummary(taskId: string | null): StreamedSummaryState {
  const [state, setState] = useState<StreamedSummaryState>(IDLE_STATE);
  const [renderedTaskId, setRenderedTaskId] = useState(taskId);

  if (taskId !== renderedTaskId) {
    setRenderedTaskId(taskId);
    setState(taskId ? { text: "", status: "streaming", error: null } : IDLE_STATE);
  }

  // Guards against a just-closed stream's async callbacks touching state after
  // the effect has moved on to a different taskId.
  const activeTaskIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!taskId) return;
    activeTaskIdRef.current = taskId;

    const source = new EventSource(`${API_BASE}/api/tasks/${taskId}/summary`);

    source.onmessage = (event: MessageEvent<string>) => {
      if (activeTaskIdRef.current !== taskId) return;
      let chunk = "";
      try {
        chunk = JSON.parse(event.data) as string;
      } catch {
        chunk = event.data;
      }
      setState((prev) => ({ ...prev, text: prev.text + chunk }));
    };

    source.addEventListener("done", () => {
      if (activeTaskIdRef.current !== taskId) return;
      setState((prev) => ({ ...prev, status: "done" }));
      source.close();
    });

    source.onerror = () => {
      if (activeTaskIdRef.current !== taskId) return;
      setState((prev) => ({
        ...prev,
        status: "error",
        error: "Summary stream disconnected.",
      }));
      source.close();
    };

    return () => {
      source.close();
    };
  }, [taskId]);

  return taskId ? state : IDLE_STATE;
}
