// @vitest-environment happy-dom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useState } from "react";
import { useTaskSubscription } from "../use-task-subscription";
import type { TaskItem } from "@/components/tasks/task-card";

const task = (id: string, title = id) => ({ id, title }) as unknown as TaskItem;
const fetchMock = vi.fn();
const serve = (tasks: TaskItem[]) =>
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ tasks }) });

function setup(workspaceId: string, initial: TaskItem[]) {
  return renderHook(() => {
    const [tasks, setTasks] = useState(initial);
    return { tasks, setTasks, ...useTaskSubscription({ workspaceId, setTasks }) };
  });
}
const tick = () => act(() => vi.advanceTimersByTimeAsync(30_000));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useTaskSubscription", () => {
  it("replaces the list with what the access-checked route returns", async () => {
    serve([task("a", "renamed"), task("c")]);
    const { result } = setup("ws-1", [task("a"), task("b")]);
    await tick();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/tasks?workspace_id=ws-1&limit=200");
    expect(result.current.tasks.map((t) => t.title)).toEqual(["renamed", "c"]);
  });

  it("keeps the local version of a task this client just changed", async () => {
    serve([task("a", "stale"), task("gone")]);
    const { result } = setup("ws-1", [task("a", "local")]);
    await act(() => vi.advanceTimersByTimeAsync(29_000));
    act(() => {
      result.current.markPending("a");
      result.current.markPending("gone"); // deleted locally
    });
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(result.current.tasks.map((t) => t.title)).toEqual(["local"]);
  });

  it("keeps the current tasks when the request is refused", async () => {
    fetchMock.mockResolvedValue({ ok: false });
    const { result } = setup("ws-1", [task("a")]);
    await tick();
    expect(result.current.tasks).toHaveLength(1);
  });

  it("does not poll without a workspace, or after unmount", async () => {
    serve([]);
    setup("", []);
    setup("ws-1", []).unmount();
    await tick();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
