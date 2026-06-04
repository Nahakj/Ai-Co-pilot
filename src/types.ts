// Shared types across the app and the Edge Functions.

export type Priority = "low" | "medium" | "high";

/** A list (folder) or a subsection of one. Subsections have a parent_id. */
export interface List {
  id: string;
  user_id: string;
  name: string;
  parent_id: string | null;
  color: string;
  position: number;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  list_id: string | null;
  title: string;
  notes: string | null;
  due_date: string | null; // ISO date (YYYY-MM-DD) or null
  priority: Priority;
  completed: boolean;
  calendar_event_id: string | null;
  created_at: string;
}

/**
 * What Claude returns for each extracted task. It routes by NAME (list +
 * optional subsection) because it doesn't know our UUIDs — the client/edge
 * maps names back to list_id.
 */
export interface ExtractedTask {
  title: string;
  list: string; // e.g. "Work", "Family", "Personal"
  subsection: string | null; // e.g. "Deliverables", or null
  due_date: string | null; // ISO date resolved relative to "today", or null
  priority: Priority;
}

/** The list catalog we hand Claude so it knows where tasks can go. */
export interface ListCatalogEntry {
  name: string;
  subsections: string[];
}
