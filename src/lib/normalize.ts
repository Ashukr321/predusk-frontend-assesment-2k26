import type {
  Assignee,
  RawAssignee,
  RawTask,
  RawTasksResponse,
  Task,
  TaskStatus,
  NormalizedTasksPage,
} from "@/types/task";

/**
 * Normalization decisions (documented here, expanded on in DECISIONS.md):
 *
 * 1. Unknown `type` -> we do NOT drop the task. It becomes `{ type: "unknown", rawType }`
 *    so the UI can still list/filter/select it, but call out that we don't understand it.
 *
 * 2. Status casing/spelling -> mapped case-insensitively onto a fixed TaskStatus enum.
 *    Anything we don't recognize maps to "unknown" rather than crashing or guessing.
 *
 * 3. Timestamps -> epoch-ms numbers pass through; ISO strings are parsed with `Date.parse`.
 *    If parsing fails (garbage), we fall back to `0` (Jan 1 1970) and flag `hasDataIssues`
 *    so the UI can show "unknown update time" instead of silently showing "1970".
 *    (Alternative considered: fall back to `Date.now()`. Rejected -- that would make bad
 *    data look freshly updated, which is actively misleading for a "sort by updated" view.)
 *
 * 4. `annotationCount` string|number -> coerced via `Number(...)`. NaN falls back to 0
 *    and flags `hasDataIssues`.
 *
 * 5. `assignee: null` -> stays `null`. This is valid, expected data (unassigned), not garbage.
 *
 * 6. We never throw and never drop a record outright: every RawTask produces exactly one
 *    Task, possibly with `hasDataIssues: true` so problems are visible/debuggable instead
 *    of silently vanishing.
 */

const STATUS_MAP: Record<string, TaskStatus> = {
  todo: "todo",
  in_progress: "in_progress",
  inprogress: "in_progress",
  qa: "qa",
  blocked: "blocked",
  done: "done",
};

export function normalizeStatus(rawStatus: string): { status: TaskStatus; ok: boolean } {
  const key = rawStatus.trim().toLowerCase().replace(/[\s-]+/g, "_");
  const mapped = STATUS_MAP[key];
  return mapped ? { status: mapped, ok: true } : { status: "unknown", ok: false };
}

/** Same status normalization, used for realtime WS events (`task.updated`). */
export function normalizeStatusFromEvent(rawStatus: string): TaskStatus {
  return normalizeStatus(rawStatus).status;
}

function normalizeTimestamp(raw: string | number): { ms: number; ok: boolean } {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return { ms: raw, ok: true };
  }
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return { ms: parsed, ok: true };
  }
  return { ms: 0, ok: false };
}

function normalizeCount(raw: string | number): { count: number; ok: boolean } {
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? { count: n, ok: true } : { count: 0, ok: false };
}

function normalizeAssignee(raw: RawAssignee | null): Assignee | null {
  if (!raw) return null;
  return { id: raw.id, name: raw.name };
}

const KNOWN_TYPES = new Set(["image", "audio", "text"]);

export function normalizeTask(raw: RawTask): Task {
  let hasDataIssues = false;

  const { status, ok: statusOk } = normalizeStatus(raw.status);
  if (!statusOk) hasDataIssues = true;

  const { ms: updatedAt, ok: tsOk } = normalizeTimestamp(raw.updatedAt);
  if (!tsOk) hasDataIssues = true;

  const { count: annotationCount, ok: countOk } = normalizeCount(raw.annotationCount);
  if (!countOk) hasDataIssues = true;

  const base = {
    id: raw.id,
    title: raw.title,
    status,
    assignee: normalizeAssignee(raw.assignee),
    annotationCount,
    updatedAt,
    meta: raw.meta ?? {},
    hasDataIssues,
  };

  if (KNOWN_TYPES.has(raw.type)) {
    return { ...base, type: raw.type as "image" | "audio" | "text" };
  }

  return { ...base, type: "unknown", rawType: raw.type, hasDataIssues: true };
}

export function normalizeTasksResponse(raw: RawTasksResponse): NormalizedTasksPage {
  return {
    page: raw.page,
    pageSize: raw.pageSize,
    total: raw.total,
    items: raw.items.map(normalizeTask),
  };
}
