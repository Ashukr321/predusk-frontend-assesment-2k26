"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/lib/hooks";
import {
  defaultTaskFilters,
  makeSelectVisibleTasks,
  type TaskFilters,
} from "@/features/tasks/tasksSelectors";

// NOTE: this wires up the real data path (store -> memoized selector -> component)
// end to end with search filtering, which is what src/tests/TaskList.test.tsx
// exercises. Sort/type/status filter controls, the table layout, and pagination
// are still TODO -- see .todo/TODO.md ("Part 1.4 - UI").
export function TaskList() {
  const [filters, setFilters] = useState<TaskFilters>(defaultTaskFilters);
  const selectVisibleTasks = useMemo(() => makeSelectVisibleTasks(), []);
  const tasks = useAppSelector((state) => selectVisibleTasks(state, filters));

  return (
    <div>
      <input
        type="text"
        aria-label="Search tasks"
        placeholder="Search tasks…"
        value={filters.search}
        onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
      />
      <ul>
        {tasks.map((task) => (
          <li key={task.id}>{task.title}</li>
        ))}
      </ul>
      {tasks.length === 0 && <p>No tasks match your filters.</p>}
    </div>
  );
}
