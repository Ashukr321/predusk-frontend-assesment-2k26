import type { RawTasksResponse, RawTask } from "@/types/task";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:4000/ws";

export interface FetchTasksParams {
  page?: number;
  pageSize?: number;
}

export async function fetchTasksPage(
  params: FetchTasksParams = {},
): Promise<RawTasksResponse> {
  const { page = 1, pageSize = 20 } = params;
  const url = new URL(`${API_BASE}/api/tasks`);
  url.searchParams.set("page", String(page));
  url.searchParams.set("pageSize", String(pageSize));

  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`Failed to fetch tasks (page ${page}): ${res.status}`);
  }
  return res.json() as Promise<RawTasksResponse>;
}

export async function fetchTaskById(id: string): Promise<RawTask> {
  const res = await fetch(`${API_BASE}/api/tasks/${id}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch task ${id}: ${res.status}`);
  }
  return res.json() as Promise<RawTask>;
}
