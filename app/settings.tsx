import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { getGoogleConnectionStatus, startGoogleConnect } from "@/lib/google";
import { theme } from "@/theme";

export default function Settings() {
  const [email, setEmail] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [checkingGoogle, setCheckingGoogle] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshGoogleStatus = useCallback(async () => {
    setCheckingGoogle(true);
    try {
      const isConnected = await getGoogleConnectionStatus();
      setConnected(isConnected);
    } finally {
      setCheckingGoogle(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();
        if (userError) throw userError;
        if (active) setEmail(user?.email ?? null);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      }
    })();

    refreshGoogleStatus();

    return () => {
      active = false;
    };
  }, [refreshGoogleStatus]);

  async function onConnect() {
    setError(null);
    setConnecting(true);
    try {
      await startGoogleConnect();
      await refreshGoogleStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setConnecting(false);
    }
  }

  async function onSignOut() {
    setError(null);
    setSigningOut(true);
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSigningOut(false);
    }
  }

  function onBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Settings</Text>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Account</Text>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Signed in as</Text>
          <Text style={styles.cardValue}>{email ?? "—"}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Integrations</Text>
        <View style={styles.row}>
          <View style={styles.rowBody}>
            <Text style={styles.cardValue}>Google Calendar</Text>
            <Text style={styles.cardLabel}>
              {checkingGoogle
                ? "Checking…"
                : connected
                  ? "Connected"
                  : "Not connected"}
            </Text>
          </View>
          {checkingGoogle ? (
            <ActivityIndicator color={theme.colors.accent} />
          ) : connected ? (
            <Text style={styles.connected}>Connected</Text>
          ) : (
            <Pressable
              onPress={onConnect}
              disabled={connecting}
              accessibilityRole="button"
              style={[styles.button, connecting && styles.buttonDisabled]}
            >
              {connecting ? (
                <ActivityIndicator color={theme.colors.text} />
              ) : (
                <Text style={styles.buttonText}>Connect</Text>
              )}
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.spacer} />

      <Pressable
        onPress={onSignOut}
        disabled={signingOut}
        accessibilityRole="button"
        style={[
          styles.button,
          styles.signOut,
          signingOut && styles.buttonDisabled,
        ]}
      >
        {signingOut ? (
          <ActivityIndicator color={theme.colors.accentHot} />
        ) : (
          <Text style={styles.signOutText}>Sign out</Text>
        )}
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.bg,
    paddingHorizontal: theme.space.lg,
  },
  header: {
    paddingTop: theme.space.md,
    gap: theme.space.sm,
  },
  back: { color: theme.colors.accent, fontSize: 17, fontWeight: "600" },
  title: { color: theme.colors.text, fontSize: 30, fontWeight: "800" },
  error: {
    color: theme.colors.accentHot,
    marginTop: theme.space.md,
  },
  section: { marginTop: theme.space.lg, gap: theme.space.sm },
  sectionLabel: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.space.md,
    gap: theme.space.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.space.md,
    gap: theme.space.md,
  },
  rowBody: { flex: 1, gap: theme.space.xs },
  cardLabel: { color: theme.colors.textMuted, fontSize: 14 },
  cardValue: { color: theme.colors.text, fontSize: 17, fontWeight: "600" },
  connected: { color: theme.colors.success, fontSize: 15, fontWeight: "700" },
  button: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.space.lg,
    paddingVertical: theme.space.sm,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 96,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: theme.colors.text, fontSize: 16, fontWeight: "700" },
  spacer: { flex: 1 },
  signOut: {
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.accentHot,
    marginBottom: theme.space.lg,
  },
  signOutText: {
    color: theme.colors.accentHot,
    fontSize: 16,
    fontWeight: "700",
  },
});
