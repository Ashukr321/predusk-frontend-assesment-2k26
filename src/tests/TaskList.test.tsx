import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { makeStore } from "@/lib/store";
import { hydrateFromCache } from "@/features/tasks/tasksSlice";
import { TaskList } from "@/components/TaskList/TaskList";
import type { Task } from "@/types/task";

function task(overrides: Partial<Task> & { id: string; title: string }): Task {
  return {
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

function renderWithStore(tasks: Task[]) {
  const store = makeStore();
  store.dispatch(hydrateFromCache(tasks));
  return render(
    <Provider store={store}>
      <TaskList />
    </Provider>,
  );
}

describe("TaskList", () => {
  it("shows all loaded tasks by default", () => {
    renderWithStore([
      task({ id: "a", title: "Review audio clip" }),
      task({ id: "b", title: "Tag street sign" }),
    ]);

    expect(screen.getByText("Review audio clip")).toBeInTheDocument();
    expect(screen.getByText("Tag street sign")).toBeInTheDocument();
  });

  it("filtering by search text updates the visible rows", async () => {
    const user = userEvent.setup();
    renderWithStore([
      task({ id: "a", title: "Review audio clip" }),
      task({ id: "b", title: "Tag street sign" }),
    ]);

    await user.type(screen.getByLabelText("Search tasks"), "audio");

    expect(screen.getByText("Review audio clip")).toBeInTheDocument();
    expect(screen.queryByText("Tag street sign")).not.toBeInTheDocument();
  });
});
