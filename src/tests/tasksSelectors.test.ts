import { tasksReducer, hydrateFromCache } from "@/features/tasks/tasksSlice";
import { makeSelectVisibleTasks, defaultTaskFilters } from "@/features/tasks/tasksSelectors";
import type { Task } from "@/types/task";
import type { RootState } from "@/lib/store";

function task(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: overrides.id,
    type: "image",
    status: "todo",
    assignee: null,
    annotationCount: 0,
    updatedAt: 0,
    meta: {},
    hasDataIssues: false,
    ...overrides,
  } as Task;
}

function buildState(tasks: Task[]): RootState {
  const tasksState = tasksReducer(undefined, hydrateFromCache(tasks));
  return { tasks: tasksState } as RootState;
}

describe("makeSelectVisibleTasks", () => {
  it("filters by type and status, and sorts by updatedAt desc by default", () => {
    const state = buildState([
      task({ id: "a", type: "image", status: "todo", updatedAt: 1 }),
      task({ id: "b", type: "audio", status: "done", updatedAt: 3 }),
      task({ id: "c", type: "image", status: "done", updatedAt: 2 }),
    ]);

    const selectVisibleTasks = makeSelectVisibleTasks();
    const result = selectVisibleTasks(state, {
      ...defaultTaskFilters,
      type: "image",
    });

    expect(result.map((t) => t.id)).toEqual(["c", "a"]);
  });

  it("filters by search text against the title (case-insensitive)", () => {
    const state = buildState([
      task({ id: "a", title: "Review audio clip" }),
      task({ id: "b", title: "Tag street sign" }),
    ]);

    const selectVisibleTasks = makeSelectVisibleTasks();
    const result = selectVisibleTasks(state, {
      ...defaultTaskFilters,
      search: "AUDIO",
    });

    expect(result.map((t) => t.id)).toEqual(["a"]);
  });

  it("is memoized: returns the same reference when inputs are unchanged", () => {
    const state = buildState([task({ id: "a" })]);
    const selectVisibleTasks = makeSelectVisibleTasks();
    const first = selectVisibleTasks(state, defaultTaskFilters);
    const second = selectVisibleTasks(state, defaultTaskFilters);
    expect(first).toBe(second);
  });
});
