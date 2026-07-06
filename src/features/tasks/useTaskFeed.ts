"use client";

import { useEffect, useRef } from "react";
import { useAppDispatch } from "@/lib/hooks";
import { WS_URL } from "@/lib/api";
import { applyFeedEvent } from "./tasksSlice";
import type { TaskFeedEvent } from "@/types/task";

const INITIAL_RECONNECT_DELAY_MS = 500;
const MAX_RECONNECT_DELAY_MS = 10_000;

function isTaskFeedEvent(value: unknown): value is TaskFeedEvent {
  if (typeof value !== "object" || value === null) return false;
  const kind = (value as { kind?: unknown }).kind;
  return (
    kind === "task.updated" ||
    kind === "task.assigned" ||
    kind === "annotation.created"
  );
}

/**
 * Subscribes to the mock server's WebSocket feed and dispatches each event into the
 * tasks slice. Reconnects with exponential backoff (capped) on close/error, and never
 * throws for a task id it hasn't loaded -- `applyFeedEvent` records those separately
 * (see tasksSlice.ts) instead of crashing or silently dropping the event.
 */
export function useTaskFeed(enabled = true) {
  const dispatch = useAppDispatch();
  const reconnectDelayRef = useRef(INITIAL_RECONNECT_DELAY_MS);

  useEffect(() => {
    if (!enabled) return;

    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    function connect() {
      socket = new WebSocket(WS_URL);

      socket.onopen = () => {
        reconnectDelayRef.current = INITIAL_RECONNECT_DELAY_MS;
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          const parsed: unknown = JSON.parse(event.data);
          if (isTaskFeedEvent(parsed)) {
            dispatch(applyFeedEvent(parsed));
          }
        } catch {
          // Malformed frame -- ignore rather than crash the socket handler.
        }
      };

      socket.onclose = () => {
        if (cancelled) return;
        reconnectTimer = setTimeout(() => {
          reconnectDelayRef.current = Math.min(
            reconnectDelayRef.current * 2,
            MAX_RECONNECT_DELAY_MS,
          );
          connect();
        }, reconnectDelayRef.current);
      };

      socket.onerror = () => {
        socket?.close();
      };
    }

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [enabled, dispatch]);
}
