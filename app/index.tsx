import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link } from "expo-router";
import { Recorder } from "@/lib/recorder";
import { transcribeAudio } from "@/api/transcribe";
import { extractTasks } from "@/api/extractTasks";
import { fetchCatalog, saveTasks } from "@/lib/capture";
import type { ExtractedTask, ListCatalogEntry } from "@/types";
import { priorityColor, theme } from "@/theme";

// Fallback catalog (mirrors the seed in 0001_init.sql) used when the user
// isn't signed in or has no lists yet.
const DEFAULT_CATALOG: ListCatalogEntry[] = [
  { name: "Family", subsections: [] },
  { name: "Personal", subsections: [] },
  { name: "Work", subsections: ["Deliverables", "Meetings", "Admin"] },
];

type Status = "idle" | "recording" | "processing";

export default function Home() {
  const recorder = useRef(new Recorder()).current;
  const [status, setStatus] = useState<Status>("idle");
  const [catalog, setCatalog] = useState<ListCatalogEntry[]>(DEFAULT_CATALOG);
  const [tasks, setTasks] = useState<ExtractedTask[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const real = await fetchCatalog();
        if (active && real.length > 0) {
          setCatalog(real);
        }
      } catch {
        // Keep the default catalog on any failure.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function onMicPress() {
    setError(null);
    setSavedCount(null);
    try {
      if (status === "idle") {
        await recorder.start();
        setStatus("recording");
        return;
      }

      if (status === "recording") {
        const uri = await recorder.stop();
        setStatus("processing");

        const transcript = await transcribeAudio(uri);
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
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Link href="/lists" asChild>
          <Pressable style={styles.navBtn}>
            <Text style={styles.navBtnText}>Lists</Text>
          </Pressable>
        </Link>
        <Link href="/settings" asChild>
          <Pressable style={styles.navBtn}>
            <Text style={styles.navBtnText}>Settings</Text>
          </Pressable>
        </Link>
      </View>

      <View style={styles.header}>
        <Text style={styles.title}>Co-pilot</Text>
        <Text style={styles.subtitle}>{hint}</Text>
      </View>

      <View style={styles.micWrap}>
        <Pressable
          onPress={onMicPress}
          disabled={status === "processing"}
          style={[
            styles.mic,
            status === "recording" && styles.micRecording,
            status === "processing" && styles.micProcessing,
          ]}
        >
          {status === "processing" ? (
            <ActivityIndicator color={theme.colors.text} size="large" />
          ) : (
            <Text style={styles.micIcon}>
              {status === "recording" ? "⏹" : "🎙️"}
            </Text>
          )}
        </Pressable>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      {savedCount !== null && (
        <Text style={styles.success}>
          Saved {savedCount} {savedCount === 1 ? "task" : "tasks"}.
        </Text>
      )}

      <ScrollView
        style={styles.results}
        contentContainerStyle={styles.resultsContent}
      >
        {tasks.length === 0 &&
          status === "idle" &&
          !error &&
          savedCount === null && (
            <Text style={styles.empty}>
              Your captured tasks will show up here.
            </Text>
          )}
        {tasks.map((t, i) => (
          <View key={i} style={styles.card}>
            <View
              style={[
                styles.pill,
                { backgroundColor: priorityColor[t.priority] },
              ]}
            />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{t.title}</Text>
              <Text style={styles.cardMeta}>
                {t.list}
                {t.subsection ? ` › ${t.subsection}` : ""}
                {t.due_date ? `  ·  due ${t.due_date}` : ""}
                {`  ·  ${t.priority}`}
              </Text>
            </View>
            <Pressable
              onPress={() => removeTask(i)}
              disabled={saving}
              hitSlop={8}
              style={styles.remove}
              accessibilityLabel={`Remove ${t.title}`}
            >
              <Text style={styles.removeIcon}>✕</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>

      {tasks.length > 0 && (
        <View style={styles.saveBar}>
          <Pressable
            onPress={onSave}
            disabled={saving}
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          >
            {saving ? (
              <ActivityIndicator color={theme.colors.text} />
            ) : (
              <Text style={styles.saveBtnText}>
                Save {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
              </Text>
            )}
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bg },
  topBar: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: theme.space.sm,
    paddingHorizontal: theme.space.lg,
    paddingTop: theme.space.sm,
  },
  navBtn: {
    paddingVertical: theme.space.xs,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  navBtnText: { color: theme.colors.text, fontSize: 14, fontWeight: "600" },
  header: {
    alignItems: "center",
    paddingTop: theme.space.lg,
    paddingHorizontal: theme.space.lg,
  },
  title: { color: theme.colors.text, fontSize: 34, fontWeight: "800" },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 16,
    marginTop: theme.space.xs,
  },
  micWrap: { alignItems: "center", paddingVertical: theme.space.xl },
  mic: {
    width: 160,
    height: 160,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  micRecording: { backgroundColor: theme.colors.accentHot },
  micProcessing: { backgroundColor: theme.colors.surfaceAlt },
  micIcon: { fontSize: 64 },
  error: {
    color: theme.colors.accentHot,
    textAlign: "center",
    paddingHorizontal: theme.space.lg,
    marginBottom: theme.space.sm,
  },
  success: {
    color: theme.colors.success,
    textAlign: "center",
    paddingHorizontal: theme.space.lg,
    marginBottom: theme.space.sm,
  },
  results: { flex: 1 },
  resultsContent: { padding: theme.space.lg, gap: theme.space.sm },
  empty: {
    color: theme.colors.textMuted,
    textAlign: "center",
    marginTop: theme.space.xl,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: "hidden",
  },
  pill: { width: 6, alignSelf: "stretch" },
  cardBody: { flex: 1, padding: theme.space.md },
  cardTitle: { color: theme.colors.text, fontSize: 17, fontWeight: "600" },
  cardMeta: {
    color: theme.colors.textMuted,
    fontSize: 14,
    marginTop: theme.space.xs,
  },
  remove: {
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.md,
    alignItems: "center",
    justifyContent: "center",
  },
  removeIcon: { color: theme.colors.textMuted, fontSize: 18, fontWeight: "700" },
  saveBar: {
    padding: theme.space.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  saveBtn: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    paddingVertical: theme.space.md,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: theme.colors.text, fontSize: 17, fontWeight: "700" },
});
