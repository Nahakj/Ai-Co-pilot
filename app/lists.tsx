import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { format, parseISO } from "date-fns";
import {
  fetchListsAndTasks,
  toggleTaskComplete,
  type ListGroup,
} from "@/lib/listsQueries";
import type { Task } from "@/types";
import { priorityColor, theme } from "@/theme";

export default function Lists() {
  const [groups, setGroups] = useState<ListGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchListsAndTasks();
      setGroups(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    (async () => {
      await load();
      setLoading(false);
    })();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const onToggle = useCallback(
    async (task: Task) => {
      try {
        await toggleTaskComplete(task.id, !task.completed);
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    },
    [load],
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.accent} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  const isEmpty =
    groups.length === 0 ||
    groups.every(
      (g) =>
        g.tasks.length === 0 &&
        g.subsections.every((s) => s.tasks.length === 0),
    );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Lists</Text>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        {isEmpty && !error && (
          <Text style={styles.empty}>
            No tasks yet. Capture some from the home screen.
          </Text>
        )}

        {groups.map((group) => (
          <View key={group.list.id} style={styles.section}>
            <View style={styles.sectionHeader}>
              <View
                style={[styles.colorDot, { backgroundColor: group.list.color }]}
              />
              <Text style={styles.sectionTitle}>{group.list.name}</Text>
            </View>

            {group.tasks.map((task) => (
              <TaskRow key={task.id} task={task} onToggle={onToggle} />
            ))}

            {group.subsections.map((sub) => (
              <View key={sub.list.id} style={styles.subsection}>
                <Text style={styles.subsectionTitle}>{sub.list.name}</Text>
                {sub.tasks.length === 0 ? (
                  <Text style={styles.subEmpty}>No tasks</Text>
                ) : (
                  sub.tasks.map((task) => (
                    <TaskRow key={task.id} task={task} onToggle={onToggle} />
                  ))
                )}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function TaskRow({
  task,
  onToggle,
}: {
  task: Task;
  onToggle: (task: Task) => void;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onToggle(task)}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.completed }}
        style={[styles.checkbox, task.completed && styles.checkboxChecked]}
      >
        {task.completed && <Text style={styles.checkmark}>✓</Text>}
      </Pressable>

      <Pressable
        style={styles.rowBody}
        onPress={() => router.push(`/task/${task.id}`)}
      >
        <View style={styles.rowTitleLine}>
          <View
            style={[
              styles.priorityDot,
              { backgroundColor: priorityColor[task.priority] },
            ]}
          />
          <Text
            style={[styles.taskTitle, task.completed && styles.taskTitleDone]}
            numberOfLines={2}
          >
            {task.title}
          </Text>
        </View>
        {task.due_date && (
          <Text style={[styles.dueDate, task.completed && styles.dueDateDone]}>
            {format(parseISO(task.due_date), "EEE, MMM d")}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bg },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    paddingTop: theme.space.lg,
    paddingHorizontal: theme.space.lg,
    paddingBottom: theme.space.sm,
  },
  title: { color: theme.colors.text, fontSize: 34, fontWeight: "800" },
  error: {
    color: theme.colors.accentHot,
    textAlign: "center",
    paddingHorizontal: theme.space.lg,
    marginBottom: theme.space.sm,
  },
  scroll: { flex: 1 },
  scrollContent: { padding: theme.space.lg, gap: theme.space.lg },
  empty: {
    color: theme.colors.textMuted,
    textAlign: "center",
    marginTop: theme.space.xl,
  },
  section: { gap: theme.space.sm },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.sm,
    marginBottom: theme.space.xs,
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: theme.radius.pill,
  },
  sectionTitle: { color: theme.colors.text, fontSize: 22, fontWeight: "700" },
  subsection: {
    marginTop: theme.space.sm,
    marginLeft: theme.space.md,
    paddingLeft: theme.space.md,
    borderLeftWidth: 2,
    borderLeftColor: theme.colors.border,
    gap: theme.space.sm,
  },
  subsectionTitle: {
    color: theme.colors.textMuted,
    fontSize: 15,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  subEmpty: { color: theme.colors.textMuted, fontSize: 14 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.md,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.space.md,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: theme.radius.sm,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: theme.colors.success,
    borderColor: theme.colors.success,
  },
  checkmark: { color: theme.colors.bg, fontSize: 15, fontWeight: "900" },
  rowBody: { flex: 1, gap: theme.space.xs },
  rowTitleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.space.sm,
  },
  priorityDot: {
    width: 10,
    height: 10,
    borderRadius: theme.radius.pill,
  },
  taskTitle: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 17,
    fontWeight: "600",
  },
  taskTitleDone: {
    color: theme.colors.textMuted,
    textDecorationLine: "line-through",
  },
  dueDate: {
    color: theme.colors.textMuted,
    fontSize: 14,
    marginLeft: theme.space.md + 2,
  },
  dueDateDone: { textDecorationLine: "line-through" },
});
