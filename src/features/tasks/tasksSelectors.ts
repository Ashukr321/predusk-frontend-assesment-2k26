import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "@/lib/store";
import { tasksSelectors as adapterSelectors } from "./tasksSlice";
import type { Task, TaskStatus, TaskType } from "@/types/task";

export const selectAllTasks = adapterSelectors.selectAll;
export const selectTaskById = adapterSelectors.selectById;

export const selectTasksMeta = (state: RootState) => ({
  page: state.tasks.page,
  pageSize: state.tasks.pageSize,
  total: state.tasks.total,
  status: state.tasks.status,
  error: state.tasks.error,
  source: state.tasks.source,
  unknownEventTaskIds: state.tasks.unknownEventTaskIds,
});

export interface TaskFilters {
  type: TaskType | "all";
  status: TaskStatus | "all";
  search: string;
  sortBy: "updatedAt" | "title";
  sortDir: "asc" | "desc";
}

export const defaultTaskFilters: TaskFilters = {
  type: "all",
  status: "all",
  search: "",
  sortBy: "updatedAt",
  sortDir: "desc",
};

/**
 * Derived, filtered + sorted view of the task list. UI components should read this
 * (or a selector like it) rather than `selectAllTasks` directly, so filter/sort logic
 * lives in one memoized place instead of being re-implemented per component.
 */
export const makeSelectVisibleTasks = () =>
  createSelector(
    [selectAllTasks, (_state: RootState, filters: TaskFilters) => filters],
    (tasks: Task[], filters: TaskFilters): Task[] => {
      const search = filters.search.trim().toLowerCase();

      const filtered = tasks.filter((task) => {
        if (filters.type !== "all" && task.type !== filters.type) return false;
        if (filters.status !== "all" && task.status !== filters.status) return false;
        if (search && !task.title.toLowerCase().includes(search)) return false;
        return true;
      });

      const dir = filters.sortDir === "asc" ? 1 : -1;
      return [...filtered].sort((a, b) => {
        if (filters.sortBy === "title") {
          return a.title.localeCompare(b.title) * dir;
        }
        return (a.updatedAt - b.updatedAt) * dir;
      });
    },
  );
