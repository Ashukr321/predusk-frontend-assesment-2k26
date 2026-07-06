import {
  createAsyncThunk,
  createEntityAdapter,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import type { Task, TaskFeedEvent } from "@/types/task";
import { fetchTasksPage } from "@/lib/api";
import { normalizeStatusFromEvent, normalizeTasksResponse } from "@/lib/normalize";

const tasksAdapter = createEntityAdapter<Task>();

export interface TasksMeta {
  page: number;
  pageSize: number;
  total: number;
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  /** ids referenced by a realtime event before we'd ever loaded them (see README/DECISIONS). */
  unknownEventTaskIds: string[];
  source: "none" | "cache" | "network";
}

const initialMeta: TasksMeta = {
  page: 1,
  pageSize: 20,
  total: 0,
  status: "idle",
  error: null,
  unknownEventTaskIds: [],
  source: "none",
};

export const fetchTasks = createAsyncThunk(
  "tasks/fetchTasks",
  async (params: { page?: number; pageSize?: number } = {}) => {
    const raw = await fetchTasksPage(params);
    return normalizeTasksResponse(raw);
  },
);

const tasksSlice = createSlice({
  name: "tasks",
  initialState: tasksAdapter.getInitialState(initialMeta),
  reducers: {
    /** Hydrate from IndexedDB cache on startup, before the network request resolves. */
    hydrateFromCache(state, action: PayloadAction<Task[]>) {
      tasksAdapter.setAll(state, action.payload);
      state.source = "cache";
    },
    /** Applied by useTaskFeed for every WebSocket message. */
    applyFeedEvent(state, action: PayloadAction<TaskFeedEvent>) {
      const event = action.payload;

      switch (event.kind) {
        case "task.updated": {
          const existing = state.entities[event.payload.id];
          if (!existing) {
            // Event references a task we haven't loaded (e.g. not on the current page).
            // Decision: don't fabricate a full Task from a partial event payload --
            // record the id so the UI can show "N updates for tasks not shown" and/or
            // trigger an on-demand fetch, instead of silently dropping the event.
            if (!state.unknownEventTaskIds.includes(event.payload.id)) {
              state.unknownEventTaskIds.push(event.payload.id);
            }
            return;
          }
          tasksAdapter.updateOne(state, {
            id: event.payload.id,
            changes: {
              status: normalizeStatusFromEvent(event.payload.status),
              updatedAt: event.payload.updatedAt,
            },
          });
          return;
        }
        case "task.assigned": {
          const existing = state.entities[event.payload.id];
          if (!existing) {
            if (!state.unknownEventTaskIds.includes(event.payload.id)) {
              state.unknownEventTaskIds.push(event.payload.id);
            }
            return;
          }
          tasksAdapter.updateOne(state, {
            id: event.payload.id,
            changes: { assignee: event.payload.assignee },
          });
          return;
        }
        case "annotation.created": {
          const existing = state.entities[event.payload.taskId];
          if (!existing) {
            if (!state.unknownEventTaskIds.includes(event.payload.taskId)) {
              state.unknownEventTaskIds.push(event.payload.taskId);
            }
            return;
          }
          tasksAdapter.updateOne(state, {
            id: event.payload.taskId,
            changes: { annotationCount: existing.annotationCount + 1 },
          });
          return;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.source = "network";
        state.page = action.payload.page;
        state.pageSize = action.payload.pageSize;
        state.total = action.payload.total;
        tasksAdapter.setAll(state, action.payload.items);
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message ?? "Failed to load tasks";
      });
  },
});

export const { hydrateFromCache, applyFeedEvent } = tasksSlice.actions;
export const tasksReducer = tasksSlice.reducer;
export const tasksSelectors = tasksAdapter.getSelectors<{ tasks: ReturnType<typeof tasksSlice.reducer> }>(
  (state) => state.tasks,
);
