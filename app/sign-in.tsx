import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth";
import { theme } from "@/theme";

export default function SignInScreen() {
  const { signInWithEmail } = useAuth();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = email.trim();
  const canSubmit = trimmed.length > 0 && !sending;

  async function handleSend() {
    if (!canSubmit) return;
    setSending(true);
    setError(null);
    try {
      await signInWithEmail(trimmed);
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.container}>
          <Text style={styles.title}>AI Co-pilot</Text>
          <Text style={styles.subtitle}>
            Sign in with a magic link — no password needed.
          </Text>

          {sent ? (
            <View style={styles.confirmation}>
              <Text style={styles.confirmationText}>
                Check your email for the sign-in link.
              </Text>
              <Pressable
                onPress={() => {
                  setSent(false);
                  setError(null);
                }}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.secondaryButtonText}>Use a different email</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={theme.colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                keyboardType="email-address"
                inputMode="email"
                editable={!sending}
                onSubmitEditing={handleSend}
                returnKeyType="send"
                style={styles.input}
              />

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                onPress={handleSend}
                disabled={!canSubmit}
                style={({ pressed }) => [
                  styles.button,
                  (!canSubmit || pressed) && styles.buttonDisabled,
                ]}
              >
                {sending ? (
                  <ActivityIndicator color={theme.colors.text} />
                ) : (
                  <Text style={styles.buttonText}>Send magic link</Text>
                )}
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: theme.space.lg,
    gap: theme.space.md,
  },
  title: {
    color: theme.colors.text,
    fontSize: 32,
    fontWeight: "700",
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontSize: 16,
    marginBottom: theme.space.md,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    color: theme.colors.text,
    fontSize: 16,
    paddingHorizontal: theme.space.md,
    paddingVertical: theme.space.md,
  },
  button: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    paddingVertical: theme.space.md,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.6,
  },
  secondaryButton: {
    paddingVertical: theme.space.sm,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: theme.colors.accent,
    fontSize: 15,
    fontWeight: "600",
  },
  confirmation: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    padding: theme.space.lg,
    gap: theme.space.md,
  },
  confirmationText: {
    color: theme.colors.text,
    fontSize: 16,
    textAlign: "center",
  },
  error: {
    color: theme.colors.accentHot,
    fontSize: 14,
  },
});
