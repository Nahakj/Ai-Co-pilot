"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabaseClient";
import { fetchLists, fetchTasks, toggleTaskComplete } from "@/lib/api";
import type { List, Task } from "@/lib/types";

const priorityDot: Record<string, string> = {
  high: "bg-hot",
  medium: "bg-accent",
  low: "bg-muted",
};

export default function ListsPage() {
  const [lists, setLists] = useState<List[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [l, t] = await Promise.all([fetchLists(), fetchTasks()]);
    setLists(l);
    setTasks(t);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function onToggle(task: Task) {
    await toggleTaskComplete(task.id, !task.completed);
    setTasks((prev) =>
      prev.map((x) => (x.id === task.id ? { ...x, completed: !x.completed } : x)),
    );
  }

  async function onDelete(task: Task) {
    await supabase.from("tasks").delete().eq("id", task.id);
    setTasks((prev) => prev.filter((x) => x.id !== task.id));
  }

  const tops = lists.filter((l) => l.parent_id === null);
  const subsOf = (id: string) => lists.filter((l) => l.parent_id === id);
  const tasksIn = (listId: string) => tasks.filter((t) => t.list_id === listId);
  const unfiled = tasks.filter((t) => t.list_id === null);

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 pb-10">
      <header className="flex items-center justify-between py-4">
        <Link href="/" className="text-accent">
          ← Capture
        </Link>
        <h1 className="text-xl font-bold">Lists</h1>
        <button onClick={load} className="text-sm text-muted">
          Refresh
        </button>
      </header>

      {loading ? (
        <p className="mt-10 text-center text-muted">Loading…</p>
      ) : (
        <div className="space-y-6">
          {tops.map((top) => (
            <section key={top.id}>
              <div className="mb-2 flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: top.color }}
                />
                <h2 className="text-lg font-bold">{top.name}</h2>
              </div>
              <TaskList
                tasks={tasksIn(top.id)}
                onToggle={onToggle}
                onDelete={onDelete}
              />
              {subsOf(top.id).map((sub) => (
                <div key={sub.id} className="ml-4 mt-3">
                  <h3 className="mb-1 text-sm font-semibold text-muted">
                    {sub.name}
                  </h3>
                  <TaskList
                    tasks={tasksIn(sub.id)}
                    onToggle={onToggle}
                    onDelete={onDelete}
                  />
                </div>
              ))}
            </section>
          ))}

          {unfiled.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-bold text-muted">Unfiled</h2>
              <TaskList
                tasks={unfiled}
                onToggle={onToggle}
                onDelete={onDelete}
              />
            </section>
          )}

          {tasks.length === 0 && (
            <p className="mt-10 text-center text-muted">
              No tasks yet. Capture some on the home screen.
            </p>
          )}
        </div>
      )}
    </main>
  );
}

function TaskList({
  tasks,
  onToggle,
  onDelete,
}: {
  tasks: Task[];
  onToggle: (t: Task) => void;
  onDelete: (t: Task) => void;
}) {
  if (tasks.length === 0) {
    return <p className="text-sm text-muted/60">—</p>;
  }
  return (
    <div className="space-y-2">
      {tasks.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3"
        >
          <button
            onClick={() => onToggle(t)}
            aria-label={t.completed ? "Mark incomplete" : "Mark complete"}
            className={[
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
              t.completed ? "border-success bg-success text-bg" : "border-muted",
            ].join(" ")}
          >
            {t.completed ? "✓" : ""}
          </button>
          <div className="min-w-0 flex-1">
            <p
              className={[
                "truncate",
                t.completed ? "text-muted line-through" : "",
              ].join(" ")}
            >
              {t.title}
            </p>
            {t.due_date && (
              <p className="text-xs text-muted">due {safeDate(t.due_date)}</p>
            )}
          </div>
          <span className={`h-2.5 w-2.5 rounded-full ${priorityDot[t.priority]}`} />
          <button
            onClick={() => onDelete(t)}
            aria-label="Delete"
            className="px-1 text-muted"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

function safeDate(iso: string): string {
  try {
    return format(parseISO(iso), "EEE, MMM d");
  } catch {
    return iso;
  }
}
