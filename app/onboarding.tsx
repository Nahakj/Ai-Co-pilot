import { useRef, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Button } from "@/components/Button";
import { theme } from "@/theme";

interface Panel {
  emoji: string;
  title: string;
  body: string;
}

const PANELS: Panel[] = [
  {
    emoji: "🎙️",
    title: "Tap the mic",
    body: "Just say what's on your mind — errands, deadlines, ideas. No typing, no menus.",
  },
  {
    emoji: "🗂️",
    title: "We sort it into your lists",
    body: "Co-pilot understands each task and files it under the right list and section automatically.",
  },
  {
    emoji: "📅",
    title: "Dated tasks hit your calendar",
    body: "Anything with a due date lands on your calendar, so nothing slips through the cracks.",
  },
];

export default function Onboarding() {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<Panel>>(null);
  const isLast = index === PANELS.length - 1;

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index) setIndex(next);
  }

  function onNext() {
    if (isLast) {
      router.replace("/");
      return;
    }
    const next = index + 1;
    listRef.current?.scrollToOffset({ offset: next * width, animated: true });
    setIndex(next);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <FlatList
        ref={listRef}
        data={PANELS}
        keyExtractor={(item) => item.title}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        renderItem={({ item }) => (
          <View style={[styles.panel, { width }]}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </View>
        )}
      />

      <View style={styles.dots}>
        {PANELS.map((p, i) => (
          <View
            key={p.title}
            style={[styles.dot, i === index && styles.dotActive]}
          />
        ))}
      </View>

      <View style={styles.footer}>
        <Button
          title={isLast ? "Get started" : "Next"}
          onPress={onNext}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bg },
  panel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.space.xl,
  },
  emoji: {
    fontSize: 72,
    marginBottom: theme.space.lg,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.font.xl,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: theme.space.md,
  },
  body: {
    color: theme.colors.textMuted,
    fontSize: theme.font.md,
    lineHeight: 24,
    textAlign: "center",
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: theme.space.sm,
    paddingVertical: theme.space.lg,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.border,
  },
  dotActive: {
    backgroundColor: theme.colors.accent,
    width: 20,
  },
  footer: {
    paddingHorizontal: theme.space.lg,
    paddingBottom: theme.space.lg,
  },
});
