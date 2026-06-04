import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabase";
import type { List, Priority, Task } from "@/types";
import { priorityColor, theme } from "@/theme";

const PRIORITIES: Priority[] = ["low", "medium", "high"];

/** Build a flat list of selectable lists with display labels (Parent › Child). */
function buildListOptions(lists: List[]): { id: string; label: string }[] {
  const byId = new Map(lists.map((l) => [l.id, l]));
  return lists
    .map((l) => {
      const parent = l.parent_id ? byId.get(l.parent_id) : null;
      const label = parent ? `${parent.name} › ${l.name}` : l.name;
      return { id: l.id, label };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Parse a stored ISO date string (YYYY-MM-DD) into a local Date. */
function parseDueDate(value: string | null): Date | null {
  if (!value) return null;
  try {
    const d = parseISO(value);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

export default function TaskDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Editable fields.
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [listId, setListId] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const [lists, setLists] = useState<List[]>([]);
  const [showPicker, setShowPicker] = useState(false);

  const listOptions = useMemo(() => buildListOptions(lists), [lists]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      setNotFound(false);

      if (!id) {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (!user) throw new Error("You must be signed in.");

        const [taskRes, listsRes] = await Promise.all([
          supabase.from("tasks").select("*").eq("id", id).maybeSingle(),
          supabase
            .from("lists")
            .select("*")
            .eq("user_id", user.id)
            .order("position", { ascending: true }),
        ]);

        if (taskRes.error) throw taskRes.error;
        if (listsRes.error) throw listsRes.error;

        if (!active) return;

        const task = taskRes.data as Task | null;
        if (!task) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        setTitle(task.title);
        setNotes(task.notes ?? "");
        setPriority(task.priority);
        setDueDate(parseDueDate(task.due_date));
        setListId(task.list_id);
        setCompleted(task.completed);
        setLists((listsRes.data ?? []) as List[]);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [id]);

  const buildPayload = useCallback(
    () => ({
      title: title.trim(),
      notes: notes.trim() ? notes.trim() : null,
      priority,
      due_date: dueDate ? format(dueDate, "yyyy-MM-dd") : null,
      list_id: listId,
    }),
    [title, notes, priority, dueDate, listId],
  );

  const handleSave = useCallback(async () => {
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      const { error: updateError } = await supabase
        .from("tasks")
        .update(buildPayload())
        .eq("id", id);
      if (updateError) throw updateError;
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [id, buildPayload]);

  const handleDelete = useCallback(async () => {
    if (!id) return;
    setSaving(true);
    setError(null);
    try {
      const { error: deleteError } = await supabase
        .from("tasks")
        .delete()
        .eq("id", id);
      if (deleteError) throw deleteError;
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }, [id]);

  const handleToggleComplete = useCallback(async () => {
    if (!id) return;
    const next = !completed;
    setSaving(true);
    setError(null);
    try {
      const { error: updateError } = await supabase
        .from("tasks")
        .update({ completed: next })
        .eq("id", id);
      if (updateError) throw updateError;
      setCompleted(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }, [id, completed]);

  const onDateChange = useCallback(
    (event: DateTimePickerEvent, selected?: Date) => {
      // On Android the picker is a modal dialog that closes itself.
      if (Platform.OS !== "ios") setShowPicker(false);
      if (event.type === "dismissed") return;
      if (selected) setDueDate(selected);
    },
    [],
  );

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <ActivityIndicator color={theme.colors.accent} size="large" />
      </SafeAreaView>
    );
  }

  if (notFound) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <Text style={styles.title}>Task not found</Text>
        <Text style={styles.muted}>It may have been deleted.</Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.button, styles.secondaryButton]}
        >
          <Text style={styles.buttonText}>Go back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Edit task</Text>

        {error && <Text style={styles.error}>{error}</Text>}

        {/* Title */}
        <Text style={styles.label}>Title</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="What needs doing?"
          placeholderTextColor={theme.colors.textMuted}
        />

        {/* Notes */}
        <Text style={styles.label}>Notes</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Add details…"
          placeholderTextColor={theme.colors.textMuted}
          multiline
          textAlignVertical="top"
        />

        {/* Priority */}
        <Text style={styles.label}>Priority</Text>
        <View style={styles.segment}>
          {PRIORITIES.map((p) => {
            const selected = p === priority;
            return (
              <Pressable
                key={p}
                onPress={() => setPriority(p)}
                style={[
                  styles.segmentItem,
                  selected && {
                    backgroundColor: priorityColor[p],
                    borderColor: priorityColor[p],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    selected && styles.segmentTextSelected,
                  ]}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Due date */}
        <Text style={styles.label}>Due date</Text>
        <View style={styles.dateRow}>
          <Text style={styles.dateValue}>
            {dueDate ? format(dueDate, "EEE, MMM d, yyyy") : "No date set"}
          </Text>
          {dueDate ? (
            <View style={styles.dateActions}>
              <Pressable
                onPress={() => setShowPicker(true)}
                style={[styles.chip, styles.chipAlt]}
              >
                <Text style={styles.chipText}>Change</Text>
              </Pressable>
              <Pressable
                onPress={() => setDueDate(null)}
                style={[styles.chip, styles.chipAlt]}
              >
                <Text style={styles.chipText}>Clear date</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => setShowPicker(true)} style={styles.chip}>
              <Text style={styles.chipText}>Add date</Text>
            </Pressable>
          )}
        </View>
        {showPicker && (
          <DateTimePicker
            value={dueDate ?? new Date()}
            mode="date"
            display={Platform.OS === "ios" ? "inline" : "default"}
            onChange={onDateChange}
            themeVariant="dark"
          />
        )}

        {/* List */}
        <Text style={styles.label}>List</Text>
        <View style={styles.listOptions}>
          <Pressable
            onPress={() => setListId(null)}
            style={[
              styles.listOption,
              listId === null && styles.listOptionSelected,
            ]}
          >
            <Text
              style={[
                styles.listOptionText,
                listId === null && styles.listOptionTextSelected,
              ]}
            >
              No list
            </Text>
          </Pressable>
          {listOptions.map((opt) => {
            const selected = opt.id === listId;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setListId(opt.id)}
                style={[
                  styles.listOption,
                  selected && styles.listOptionSelected,
                ]}
              >
                <Text
                  style={[
                    styles.listOptionText,
                    selected && styles.listOptionTextSelected,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Actions */}
        <Pressable
          onPress={handleToggleComplete}
          disabled={saving}
          style={[styles.button, styles.secondaryButton, styles.actionSpacing]}
        >
          <Text style={styles.buttonText}>
            {completed ? "Mark as not done" : "Mark as done"}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={[styles.button, styles.primaryButton]}
        >
          {saving ? (
            <ActivityIndicator color={theme.colors.text} />
          ) : (
            <Text style={styles.buttonText}>Save</Text>
          )}
        </Pressable>

        <Pressable
          onPress={handleDelete}
          disabled={saving}
          style={[styles.button, styles.deleteButton]}
        >
          <Text style={[styles.buttonText, styles.deleteText]}>Delete</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bg },
  center: {
    alignItems: "center",
    justifyContent: "center",
    gap: theme.space.sm,
    padding: theme.space.lg,
  },
  scroll: { flex: 1 },
  scrollContent: {
    padding: theme.space.lg,
    gap: theme.space.sm,
    paddingBottom: theme.space.xl,
  },
  title: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: "800",
    marginBottom: theme.space.sm,
  },
  muted: { color: theme.colors.textMuted, fontSize: 15 },
  error: {
    color: theme.colors.accentHot,
    marginBottom: theme.space.sm,
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: theme.space.md,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    color: theme.colors.text,
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.sm,
    fontSize: 16,
  },
  multiline: { minHeight: 96 },
  segment: {
    flexDirection: "row",
    gap: theme.space.sm,
  },
  segmentItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  segmentText: { color: theme.colors.textMuted, fontWeight: "600" },
  segmentTextSelected: { color: theme.colors.bg },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: theme.space.sm,
  },
  dateValue: { color: theme.colors.text, fontSize: 16 },
  dateActions: { flexDirection: "row", gap: theme.space.sm },
  chip: {
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.xs,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.accent,
  },
  chipAlt: { backgroundColor: theme.colors.surfaceAlt },
  chipText: { color: theme.colors.text, fontWeight: "600" },
  listOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.space.sm,
  },
  listOption: {
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.sm,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  listOptionSelected: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  listOptionText: { color: theme.colors.textMuted, fontWeight: "600" },
  listOptionTextSelected: { color: theme.colors.text },
  button: {
    borderRadius: theme.radius.md,
    paddingVertical: theme.space.md,
    alignItems: "center",
    justifyContent: "center",
  },
  actionSpacing: { marginTop: theme.space.lg },
  primaryButton: { backgroundColor: theme.colors.accent },
  secondaryButton: {
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  deleteButton: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: theme.colors.accentHot,
  },
  buttonText: { color: theme.colors.text, fontSize: 16, fontWeight: "700" },
  deleteText: { color: theme.colors.accentHot },
});
