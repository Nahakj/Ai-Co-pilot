"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Recorder } from "@/lib/recorder";
import {
  extractTasks,
  fetchCatalog,
  saveTasks,
  transcribeAudio,
} from "@/lib/api";
import type { ExtractedTask, ListCatalogEntry } from "@/lib/types";

const DEFAULT_CATALOG: ListCatalogEntry[] = [
  { name: "Family", subsections: [] },
  { name: "Personal", subsections: [] },
  { name: "Work", subsections: ["Deliverables", "Meetings", "Admin"] },
];

const priorityDot: Record<string, string> = {
  high: "bg-hot",
  medium: "bg-accent",
  low: "bg-muted",
};

type Status = "idle" | "recording" | "processing";

export default function CapturePage() {
  const recorderRef = useRef<Recorder | null>(null);
  if (recorderRef.current === null) recorderRef.current = new Recorder();
  const recorder = recorderRef.current;

  const [status, setStatus] = useState<Status>("idle");
  const [catalog, setCatalog] = useState<ListCatalogEntry[]>(DEFAULT_CATALOG);
  const [tasks, setTasks] = useState<ExtractedTask[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchCatalog()
      .then((real) => {
        if (active && real.length > 0) setCatalog(real);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function onMicClick() {
    setError(null);
    setSavedCount(null);
    try {
      if (status === "idle") {
        await recorder.start();
        setStatus("recording");
        return;
      }
      if (status === "recording") {
        const blob = await recorder.stop();
        setStatus("processing");
        const transcript = await transcribeAudio(blob);
        const extracted = await extractTasks(transcript, catalog);
        setTasks(extracted);
        setStatus("idle");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("idle");
    }
  }

  function removeTask(index: number) {
    setTasks((prev) => prev.filter((_, i) => i !== index));
  }

  async function onSave() {
    if (tasks.length === 0 || saving) return;
    setError(null);
    setSaving(true);
    try {
      const count = tasks.length;
      await saveTasks(tasks);
      setTasks([]);
      setSavedCount(count);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const hint =
    status === "recording"
      ? "Listening… tap to finish"
      : status === "processing"
        ? "Sorting it out…"
        : "Tap and tell me what's going on";

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-5">
      <header className="flex items-center justify-end gap-2 pt-4">
        <Link
          href="/lists"
          className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm font-semibold"
        >
          Lists
        </Link>
        <Link
          href="/settings"
          className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm font-semibold"
        >
          Settings
        </Link>
      </header>

      <div className="mt-6 text-center">
        <h1 className="text-4xl font-extrabold">Co-pilot</h1>
        <p className="mt-1 text-muted">{hint}</p>
      </div>

      <div className="flex justify-center py-10">
        <button
          onClick={onMicClick}
          disabled={status === "processing"}
          aria-label={status === "recording" ? "Stop recording" : "Start recording"}
          className={[
            "flex h-40 w-40 items-center justify-center rounded-full text-6xl shadow-2xl transition",
            status === "recording"
              ? "bg-hot"
              : status === "processing"
                ? "bg-surfaceAlt"
                : "bg-accent",
          ].join(" ")}
        >
          {status === "processing" ? (
            <span className="text-2xl">…</span>
          ) : status === "recording" ? (
            "⏹"
          ) : (
            "🎙️"
          )}
        </button>
      </div>

      {error && <p className="text-center text-hot">{error}</p>}
      {savedCount !== null && (
        <p className="text-center text-success">
          Saved {savedCount} {savedCount === 1 ? "task" : "tasks"}.
        </p>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto pb-28">
        {tasks.length === 0 && status === "idle" && !error && savedCount === null && (
          <p className="mt-8 text-center text-muted">
            Your captured tasks will show up here.
          </p>
        )}
        {tasks.map((t, i) => (
          <div
            key={i}
            className="flex items-stretch overflow-hidden rounded-2xl border border-border bg-surface"
          >
            <div className={`w-1.5 ${priorityDot[t.priority]}`} />
            <div className="flex-1 p-4">
              <p className="font-semibold">{t.title}</p>
              <p className="mt-1 text-sm text-muted">
                {t.list}
                {t.subsection ? ` › ${t.subsection}` : ""}
                {t.due_date
                  ? `  ·  due ${safeDate(t.due_date)}`
                  : ""}
                {`  ·  ${t.priority}`}
              </p>
            </div>
            <button
              onClick={() => removeTask(i)}
              disabled={saving}
              aria-label={`Remove ${t.title}`}
              className="px-4 text-muted"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {tasks.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md px-5 pb-6">
          <button
            onClick={onSave}
            disabled={saving}
            className="w-full rounded-2xl bg-accent py-4 text-lg font-semibold text-bg disabled:opacity-50"
          >
            {saving
              ? "Saving…"
              : `Save ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`}
          </button>
        </div>
      )}
    </main>
  );
}

function safeDate(iso: string): string {
  try {
    return format(parseISO(iso), "EEE, MMM d");
  } catch {
    return iso;
  }
}
