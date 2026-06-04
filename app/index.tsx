import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Recorder } from "@/lib/recorder";
import { transcribeAudio } from "@/api/transcribe";
import { extractTasks } from "@/api/extractTasks";
import type { ExtractedTask, ListCatalogEntry } from "@/types";
import { priorityColor, theme } from "@/theme";

// Until auth + the lists table are wired up, route against the default
// catalog (mirrors the seed in 0001_init.sql). Swap this for a Supabase
// query of the user's lists once auth lands.
const DEFAULT_CATALOG: ListCatalogEntry[] = [
  { name: "Family", subsections: [] },
  { name: "Personal", subsections: [] },
  { name: "Work", subsections: ["Deliverables", "Meetings", "Admin"] },
];

type Status = "idle" | "recording" | "processing";

export default function Home() {
  const recorder = useRef(new Recorder()).current;
  const [status, setStatus] = useState<Status>("idle");
  const [tasks, setTasks] = useState<ExtractedTask[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function onMicPress() {
    setError(null);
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
        const extracted = await extractTasks(transcript, DEFAULT_CATALOG);

        setTasks(extracted);
        setStatus("idle");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("idle");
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

      <ScrollView style={styles.results} contentContainerStyle={styles.resultsContent}>
        {tasks.length === 0 && status === "idle" && !error && (
          <Text style={styles.empty}>
            Your captured tasks will show up here.
          </Text>
        )}
        {tasks.map((t, i) => (
          <View key={i} style={styles.card}>
            <View
              style={[styles.pill, { backgroundColor: priorityColor[t.priority] }]}
            />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{t.title}</Text>
              <Text style={styles.cardMeta}>
                {t.list}
                {t.subsection ? ` › ${t.subsection}` : ""}
                {t.due_date ? `  ·  due ${t.due_date}` : ""}
              </Text>
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bg },
  header: {
    alignItems: "center",
    paddingTop: theme.space.xl,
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
  results: { flex: 1 },
  resultsContent: { padding: theme.space.lg, gap: theme.space.sm },
  empty: {
    color: theme.colors.textMuted,
    textAlign: "center",
    marginTop: theme.space.xl,
  },
  card: {
    flexDirection: "row",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: "hidden",
  },
  pill: { width: 6 },
  cardBody: { flex: 1, padding: theme.space.md },
  cardTitle: { color: theme.colors.text, fontSize: 17, fontWeight: "600" },
  cardMeta: {
    color: theme.colors.textMuted,
    fontSize: 14,
    marginTop: theme.space.xs,
  },
});
