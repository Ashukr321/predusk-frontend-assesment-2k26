import localforage from "localforage";
import type { Task } from "@/types/task";

/**
 * Client-side cache for the most recently loaded task list (IndexedDB via localforage).
 *
 * Approach (see DECISIONS.md for the full writeup):
 *  - We cache the normalized `Task[]` (not the raw payload) plus a `cachedAt` timestamp.
 *  - On app load, the UI reads this cache synchronously-ish (it's async, but fast) to
 *    paint something immediately, tagged as "cached" / stale, then a network fetch
 *    revalidates and replaces it.
 *  - Writes are fire-and-forget from the caller's perspective -- localforage's IndexedDB
 *    driver is already async and off the main render path, so we don't block on it.
 */

const store = localforage.createInstance({
  name: "annotation-console",
  storeName: "tasks_cache",
});

const TASKS_KEY = "tasks:list";

export interface TasksCacheEntry {
  tasks: Task[];
  cachedAt: number;
}

export async function readCachedTasks(): Promise<TasksCacheEntry | null> {
  try {
    return await store.getItem<TasksCacheEntry>(TASKS_KEY);
  } catch {
    // Corrupt cache / IndexedDB unavailable (e.g. private browsing) -- treat as empty.
    return null;
  }
}

export function writeCachedTasksAsync(tasks: Task[]): void {
  const entry: TasksCacheEntry = { tasks, cachedAt: Date.now() };
  // Intentionally not awaited by callers -- see module docstring.
  void store.setItem(TASKS_KEY, entry).catch(() => {
    /* best-effort cache; ignore write failures */
  });
}
