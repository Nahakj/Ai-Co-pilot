// Data access for the lists & tasks browsing screen.
// Inline Supabase usage; RLS scopes everything to the signed-in user, but we
// still filter by user_id explicitly for clarity and to satisfy the indexes.

import { supabase } from "@/lib/supabase";
import type { List, Task } from "@/types";

/** A subsection (child list) plus the tasks filed directly under it. */
export interface SubsectionGroup {
  list: List;
  tasks: Task[];
}

/** A top-level list with its own tasks and any subsections beneath it. */
export interface ListGroup {
  list: List;
  tasks: Task[]; // tasks filed directly on the top-level list
  subsections: SubsectionGroup[];
}

/**
 * Fetch the current user's lists and tasks, grouped for rendering:
 * top-level lists (ordered by position), each carrying the tasks filed
 * directly on it plus its subsections (each with their own tasks).
 *
 * Tasks whose list_id is null (or points at a list we can't see) are not
 * surfaced here — the screen only renders tasks that live under a list.
 */
export async function fetchListsAndTasks(): Promise<ListGroup[]> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error("Not signed in.");

  const [listsRes, tasksRes] = await Promise.all([
    supabase
      .from("lists")
      .select("*")
      .eq("user_id", user.id)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", user.id)
      .order("completed", { ascending: true })
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
  ]);

  if (listsRes.error) throw listsRes.error;
  if (tasksRes.error) throw tasksRes.error;

  const lists = (listsRes.data ?? []) as List[];
  const tasks = (tasksRes.data ?? []) as Task[];

  // Bucket tasks by their list_id for O(1) lookup while grouping.
  const tasksByList = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.list_id) continue;
    const bucket = tasksByList.get(task.list_id);
    if (bucket) bucket.push(task);
    else tasksByList.set(task.list_id, [task]);
  }

  const topLevel = lists.filter((l) => l.parent_id === null);
  const subsByParent = new Map<string, List[]>();
  for (const l of lists) {
    if (l.parent_id === null) continue;
    const bucket = subsByParent.get(l.parent_id);
    if (bucket) bucket.push(l);
    else subsByParent.set(l.parent_id, [l]);
  }

  return topLevel.map((list) => ({
    list,
    tasks: tasksByList.get(list.id) ?? [],
    subsections: (subsByParent.get(list.id) ?? []).map((sub) => ({
      list: sub,
      tasks: tasksByList.get(sub.id) ?? [],
    })),
  }));
}

/** Flip a task's completed flag. */
export async function toggleTaskComplete(
  taskId: string,
  completed: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ completed })
    .eq("id", taskId);
  if (error) throw error;
}
