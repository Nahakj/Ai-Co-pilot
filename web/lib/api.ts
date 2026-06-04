"use client";

import { supabase } from "./supabaseClient";
import { filenameForBlob } from "./recorder";
import type { ExtractedTask, List, ListCatalogEntry, Task } from "./types";

// ---------------------------------------------------------------------------
// Voice → text → structured tasks (calls the shared Edge Functions)
// ---------------------------------------------------------------------------

export async function transcribeAudio(blob: Blob): Promise<string> {
  const form = new FormData();
  form.append("file", blob, filenameForBlob(blob));

  const { data, error } = await supabase.functions.invoke<{ transcript: string }>(
    "transcribe",
    { body: form },
  );
  if (error) throw new Error(`Transcription failed: ${error.message}`);
  if (!data?.transcript) throw new Error("Transcription returned no text.");
  return data.transcript;
}

export async function extractTasks(
  transcript: string,
  catalog: ListCatalogEntry[],
): Promise<ExtractedTask[]> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase.functions.invoke<{ tasks: ExtractedTask[] }>(
    "extract-tasks",
    { body: { transcript, catalog, today } },
  );
  if (error) throw new Error(`Task extraction failed: ${error.message}`);
  return data?.tasks ?? [];
}

// ---------------------------------------------------------------------------
// Lists / catalog / saving (client-side, RLS-protected)
// ---------------------------------------------------------------------------

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export async function fetchCatalog(): Promise<ListCatalogEntry[]> {
  const userId = await currentUserId();
  if (!userId) return [];

  const { data: lists, error } = await supabase
    .from("lists")
    .select("*")
    .order("position", { ascending: true });
  if (error || !lists) return [];

  const tops = (lists as List[]).filter((l) => l.parent_id === null);
  return tops.map((top) => ({
    name: top.name,
    subsections: (lists as List[])
      .filter((l) => l.parent_id === top.id)
      .map((s) => s.name),
  }));
}

export async function saveTasks(extracted: ExtractedTask[]): Promise<void> {
  const userId = await currentUserId();
  if (!userId) throw new Error("Not signed in.");

  const { data: lists } = await supabase.from("lists").select("*");
  const all = (lists ?? []) as List[];

  // top-level name -> id, and "<parentName>›<subName>" -> id for subsections.
  const topByName = new Map<string, List>();
  for (const l of all) if (l.parent_id === null) topByName.set(l.name, l);
  const subKey = (parentName: string, subName: string) => `${parentName}›${subName}`;
  const subByKey = new Map<string, List>();
  for (const l of all) {
    if (l.parent_id) {
      const parent = all.find((p) => p.id === l.parent_id);
      if (parent) subByKey.set(subKey(parent.name, l.name), l);
    }
  }

  const rows = extracted.map((t) => {
    let listId: string | null = null;
    if (t.subsection) {
      listId = subByKey.get(subKey(t.list, t.subsection))?.id ?? null;
    }
    if (!listId) listId = topByName.get(t.list)?.id ?? null;
    return {
      user_id: userId,
      list_id: listId,
      title: t.title,
      due_date: t.due_date,
      priority: t.priority,
    };
  });

  const { error } = await supabase.from("tasks").insert(rows);
  if (error) throw new Error(`Could not save tasks: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Reads used by the lists screen
// ---------------------------------------------------------------------------

export async function fetchLists(): Promise<List[]> {
  const { data } = await supabase
    .from("lists")
    .select("*")
    .order("position", { ascending: true });
  return (data ?? []) as List[];
}

export async function fetchTasks(): Promise<Task[]> {
  const { data } = await supabase
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false });
  return (data ?? []) as Task[];
}

export async function toggleTaskComplete(
  taskId: string,
  completed: boolean,
): Promise<void> {
  const { error } = await supabase
    .from("tasks")
    .update({ completed })
    .eq("id", taskId);
  if (error) throw new Error(error.message);
}
