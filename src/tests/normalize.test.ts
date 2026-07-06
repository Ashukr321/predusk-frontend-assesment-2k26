import { normalizeTask, normalizeTasksResponse } from "@/lib/normalize";
import type { RawTask } from "@/types/task";

function rawTask(overrides: Partial<RawTask> = {}): RawTask {
  return {
    id: "t1",
    title: "Task 1",
    type: "image",
    status: "in_progress",
    assignee: { id: "u1", name: "Asha" },
    annotationCount: 3,
    updatedAt: 1719600000000,
    meta: {},
    ...overrides,
  };
}

describe("normalizeTask", () => {
  it("passes through a well-formed task unchanged (modulo shape)", () => {
    const task = normalizeTask(rawTask());
    expect(task).toMatchObject({
      id: "t1",
      type: "image",
      status: "in_progress",
      assignee: { id: "u1", name: "Asha" },
      annotationCount: 3,
      updatedAt: 1719600000000,
      hasDataIssues: false,
    });
  });

  it("maps inconsistent status casing/spelling onto the canonical enum", () => {
    expect(normalizeTask(rawTask({ status: "InProgress" })).status).toBe("in_progress");
    expect(normalizeTask(rawTask({ status: "QA" })).status).toBe("qa");
    expect(normalizeTask(rawTask({ status: "BLOCKED" })).status).toBe("blocked");
    expect(normalizeTask(rawTask({ status: "todo" })).status).toBe("todo");
    expect(normalizeTask(rawTask({ status: "done" })).status).toBe("done");
  });

  it("falls back to 'unknown' status for unrecognized values and flags the issue", () => {
    const task = normalizeTask(rawTask({ status: "banana" }));
    expect(task.status).toBe("unknown");
    expect(task.hasDataIssues).toBe(true);
  });

  it("collapses an unrecognized type into an UnknownTask, keeping the raw value", () => {
    const task = normalizeTask(rawTask({ type: "video" }));
    expect(task.type).toBe("unknown");
    expect(task.hasDataIssues).toBe(true);
    if (task.type === "unknown") {
      expect(task.rawType).toBe("video");
    }
  });

  it("normalizes epoch-ms and ISO timestamps to the same epoch-ms value", () => {
    const epochMs = 1719600037000;
    const iso = new Date(epochMs).toISOString();
    expect(normalizeTask(rawTask({ updatedAt: epochMs })).updatedAt).toBe(epochMs);
    expect(normalizeTask(rawTask({ updatedAt: iso })).updatedAt).toBe(epochMs);
  });

  it("falls back to 0 and flags the issue for an unparsable timestamp", () => {
    const task = normalizeTask(rawTask({ updatedAt: "not-a-date" }));
    expect(task.updatedAt).toBe(0);
    expect(task.hasDataIssues).toBe(true);
  });

  it("coerces a string annotationCount to a number", () => {
    expect(normalizeTask(rawTask({ annotationCount: "5" })).annotationCount).toBe(5);
    expect(normalizeTask(rawTask({ annotationCount: 5 })).annotationCount).toBe(5);
  });

  it("treats a null assignee as valid (unassigned), not a data issue", () => {
    const task = normalizeTask(rawTask({ assignee: null }));
    expect(task.assignee).toBeNull();
    expect(task.hasDataIssues).toBe(false);
  });

  it("never throws on a fully garbage record and still returns a Task", () => {
    const task = normalizeTask(
      rawTask({
        type: "??",
        status: "???",
        annotationCount: "not-a-number",
        updatedAt: "also-not-a-date",
      }),
    );
    expect(task.hasDataIssues).toBe(true);
    expect(task.annotationCount).toBe(0);
  });
});

describe("normalizeTasksResponse", () => {
  it("normalizes every item and preserves pagination metadata", () => {
    const result = normalizeTasksResponse({
      page: 2,
      pageSize: 20,
      total: 137,
      items: [rawTask({ id: "a" }), rawTask({ id: "b", status: "InProgress" })],
    });

    expect(result.page).toBe(2);
    expect(result.total).toBe(137);
    expect(result.items).toHaveLength(2);
    expect(result.items[1].status).toBe("in_progress");
  });
});
