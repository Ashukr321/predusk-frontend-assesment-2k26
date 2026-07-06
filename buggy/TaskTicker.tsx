// buggy/TaskTicker.tsx
//
// NOTE: This is the ORIGINAL, unmodified file from the take-home appendix (Part 2: Bug hunt).
// Do not fix bugs here yet -- fixes + the accompanying root-cause writeup in DECISIONS.md
// are tracked as a separate task in .todo/TODO.md. Keeping this pristine so the diff for
// Part 2 is easy to review against the original.
import React, { useEffect, useState } from "react";

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // (A) keep a running clock for "x seconds ago"
  useEffect(() => {
    const id = setInterval(() => {
      setTick(tick + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // (B) refetch whenever selection changes
  useEffect(() => {
    fetch(`${apiBase}/api/tasks/${selectedId}`)
      .then((r) => r.json())
      .then((t) => {
        setTasks((prev) => {
          prev.push(t);          // add the freshly-loaded task
          return prev;
        });
      });
  }, [selectedId]);

  // (C) newest first
  const sorted = tasks.sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <ul>
      {sorted.map((t, i) => (
        <li key={i} onClick={() => setSelectedId(t.id)}>
          {t.title} (updated {Math.floor((Date.now() - t.updatedAt) / 1000)}s ago)
        </li>
      ))}
    </ul>
  );
}
