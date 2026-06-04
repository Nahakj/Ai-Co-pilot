// Shared types — kept in sync with the native app's src/types.ts and the
// Edge Functions. The backend (Supabase + functions) is identical for both
// frontends.

export type Priority = "low" | "medium" | "high";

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
  due_date: string | null;
  priority: Priority;
  completed: boolean;
  calendar_event_id: string | null;
  created_at: string;
}

/** What Claude returns per extracted task (routes by NAME, not UUID). */
export interface ExtractedTask {
  title: string;
  list: string;
  subsection: string | null;
  due_date: string | null;
  priority: Priority;
}

/** The list catalog handed to Claude so it knows where tasks can go. */
export interface ListCatalogEntry {
  name: string;
  subsections: string[];
}
