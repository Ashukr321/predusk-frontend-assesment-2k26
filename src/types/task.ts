/**
 * Domain model for the Annotation Activity Console.
 *
 * The mock server (`mock-server/server.js`) returns deliberately messy payloads:
 *  - `type` is a free-form string and can be a value we don't recognize (e.g. "video").
 *  - `status` arrives with inconsistent casing/spelling ("InProgress", "QA", "todo", ...).
 *  - `updatedAt` is sometimes an epoch-ms number, sometimes an ISO string.
 *  - `annotationCount` is sometimes a string, sometimes a number.
 *  - `assignee` is sometimes null.
 *
 * Everything in this file describes the CLEAN, normalized shape the rest of the app
 * is allowed to depend on. Raw/untrusted shapes live in `RawTask` below and are only
 * ever touched inside `lib/normalize.ts`.
 */

// ---- Raw (untrusted) shape, as returned by GET /api/tasks -----------------

export interface RawAssignee {
  id: string;
  name: string;
}

export interface RawTask {
  id: string;
  title: string;
  type: string; // free-form, not guaranteed to be one of our known types
  status: string; // inconsistent casing/spelling
  assignee: RawAssignee | null;
  annotationCount: string | number;
  updatedAt: string | number; // ISO string or epoch-ms number
  meta?: Record<string, unknown>;
}

export interface RawTasksResponse {
  page: number;
  pageSize: number;
  total: number;
  items: RawTask[];
}

// ---- Normalized domain model ------------------------------------------------

/** Known task content types. Anything else collapses into "unknown" (see normalize.ts). */
export type TaskType = "image" | "audio" | "text" | "unknown";

/**
 * Canonical status enum. The mock server sends casing/spelling variants of these
 * (e.g. "InProgress", "QA", "BLOCKED") -- normalize.ts maps every variant we've seen
 * onto one of these values, and falls back to "unknown" for anything else so bad
 * data never crashes the UI.
 */
export type TaskStatus =
  | "todo"
  | "in_progress"
  | "qa"
  | "blocked"
  | "done"
  | "unknown";

export interface Assignee {
  id: string;
  name: string;
}

/** Discriminated union on `type` so components can narrow with a switch/if on `task.type`. */
export type Task = ImageTask | AudioTask | TextTask | UnknownTask;

interface BaseTask {
  id: string;
  title: string;
  status: TaskStatus;
  assignee: Assignee | null;
  annotationCount: number;
  updatedAt: number; // always normalized to epoch-ms
  meta: Record<string, unknown>;
  /** true if any field on this task had to be coerced/defaulted from garbage input. */
  hasDataIssues: boolean;
}

export interface ImageTask extends BaseTask {
  type: "image";
}

export interface AudioTask extends BaseTask {
  type: "audio";
}

export interface TextTask extends BaseTask {
  type: "text";
}

/** A task whose `type` didn't match any known TaskType. We keep the original string. */
export interface UnknownTask extends BaseTask {
  type: "unknown";
  rawType: string;
}

export interface NormalizedTasksPage {
  page: number;
  pageSize: number;
  total: number;
  items: Task[];
}

// ---- Realtime event shapes (WebSocket, see appendix) -----------------------

export interface TaskUpdatedEvent {
  kind: "task.updated";
  payload: {
    id: string;
    status: string; // same messy casing as REST
    updatedAt: number;
  };
}

export interface TaskAssignedEvent {
  kind: "task.assigned";
  payload: {
    id: string;
    assignee: RawAssignee | null;
  };
}

export interface AnnotationCreatedEvent {
  kind: "annotation.created";
  payload: {
    taskId: string;
    by: string;
    at: number;
  };
}

export type TaskFeedEvent =
  | TaskUpdatedEvent
  | TaskAssignedEvent
  | AnnotationCreatedEvent;
