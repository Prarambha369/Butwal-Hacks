"use client";

import { useEffect, useRef } from "react";
import type { TaskItem } from "@/components/tasks/task-card";

interface UseTaskSubscriptionOptions {
  workspaceId: string;
  setTasks: React.Dispatch<React.SetStateAction<TaskItem[]>>;
}

const POLL_MS = 30_000;

/**
 * Keeps the task list fresh by polling GET /api/tasks (which checks workspace
 * access) while the tab is visible.
 *
 * A task changed by this client in the last 2 seconds keeps its local version
 * so a poll cannot undo an optimistic update.
 *
 * Usage in KanbanBoard:
 *   useTaskSubscription({ workspaceId, setTasks });
 */
export function useTaskSubscription({ workspaceId, setTasks }: UseTaskSubscriptionOptions) {
  const pendingRef = useRef<Set<string>>(new Set());
  const timeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;

    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        // shortcut: first 200 tasks only; page through if a board outgrows it.
        const res = await fetch(`/api/tasks?workspace_id=${encodeURIComponent(workspaceId)}&limit=200`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const { tasks } = (await res.json()) as { tasks: TaskItem[] };
        if (cancelled) return;
        setTasks((prev) => {
          const local = new Map(prev.filter((t) => pendingRef.current.has(t.id)).map((t) => [t.id, t]));
          const next = tasks
            // A pending task missing locally was just deleted here.
            .filter((t) => !pendingRef.current.has(t.id) || local.has(t.id))
            .map((t) => local.get(t.id) ?? t);
          const known = new Set(next.map((t) => t.id));
          return [...next, ...[...local.values()].filter((t) => !known.has(t.id))];
        });
      } catch {
        // Keep the current tasks; the next tick retries.
      }
    };
    const timer = setInterval(poll, POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
      // Cleanup pending timeouts
      for (const timeout of timeoutsRef.current.values()) {
        clearTimeout(timeout);
      }
      timeoutsRef.current.clear();
      pendingRef.current.clear();
    };
  }, [workspaceId, setTasks]);

  /**
   * Mark a task as "pending" so real-time updates for it are skipped.
   * The task is automatically removed from the pending set after 2 seconds.
   * Call this BEFORE the optimistic update (e.g., in onDragEnd).
   */
  function markPending(taskId: string) {
    pendingRef.current.add(taskId);

    // Clear any existing timeout for this task
    const existing = timeoutsRef.current.get(taskId);
    if (existing) clearTimeout(existing);

    // Auto-clear after 2 seconds
    const timeout = setTimeout(() => {
      pendingRef.current.delete(taskId);
      timeoutsRef.current.delete(taskId);
    }, 2000);

    timeoutsRef.current.set(taskId, timeout);
  }

  /**
   * Check if a task is currently in the pending set.
   */
  function isPending(taskId: string): boolean {
    return pendingRef.current.has(taskId);
  }

  return { markPending, isPending };
}
