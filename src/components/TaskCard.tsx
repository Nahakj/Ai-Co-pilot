import { StyleSheet, Text, View } from "react-native";
import { format, isValid, parseISO } from "date-fns";
import { priorityColor, theme } from "@/theme";
import type { Priority } from "@/types";

export interface TaskCardProps {
  title: string;
  listLabel?: string;
  due_date?: string | null;
  priority: Priority;
}

function formatDue(due?: string | null): string | null {
  if (!due) return null;
  const parsed = parseISO(due);
  if (!isValid(parsed)) return null;
  return format(parsed, "EEE, MMM d");
}

export function TaskCard({ title, listLabel, due_date, priority }: TaskCardProps) {
  const due = formatDue(due_date);
  const meta = [listLabel, due ? `due ${due}` : null].filter(Boolean).join("  ·  ");

  return (
    <View style={styles.card}>
      <View style={[styles.bar, { backgroundColor: priorityColor[priority] }]} />
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {meta.length > 0 && <Text style={styles.meta}>{meta}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: "hidden",
  },
  bar: { width: 6 },
  body: { flex: 1, padding: theme.space.md },
  title: {
    color: theme.colors.text,
    fontSize: theme.font.md,
    fontWeight: "600",
  },
  meta: {
    color: theme.colors.textMuted,
    fontSize: theme.font.sm,
    marginTop: theme.space.xs,
  },
});

export default TaskCard;
