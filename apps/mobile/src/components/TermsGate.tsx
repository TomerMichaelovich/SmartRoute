import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { he } from "@smartroute/core/i18n/he";
import { Button } from "@/components/Button";
import { TermsCheckbox } from "@/components/TermsConsent";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { useAuth } from "@/lib/auth-context";

const t = he.auth.terms.prompt;

/**
 * Signed-in users who haven't agreed to the current terms + privacy policy
 * (accounts older than the sign-up checkbox, or after the terms changed - the
 * server decides, see TERMS_ACCEPTANCE_REQUIRED_SINCE) get this blocking
 * prompt over the app. Agreeing or signing out are the only ways past it; the
 * app stays mounted underneath so nothing is lost meanwhile.
 */
export function TermsGate() {
  const { status, needsTerms, acceptTerms, logout } = useAuth();
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const visible = status === "authenticated" && needsTerms;

  async function handleAccept() {
    if (!checked) {
      setError(he.auth.errors.termsRequired);
      return;
    }
    setPending(true);
    setError(undefined);
    const result = await acceptTerms();
    setPending(false);
    if (!result.ok) setError(result.error);
  }

  async function handleLogout() {
    setPending(true);
    await logout();
    setPending(false);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{t.title}</Text>
          <Text style={styles.body}>{t.body}</Text>
          <TermsCheckbox
            checked={checked}
            onChange={(next) => {
              setChecked(next);
              if (next) setError(undefined);
            }}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <Button onPress={handleAccept} disabled={pending} fullWidth>
            {pending ? t.accepting : t.accept}
          </Button>
          <Pressable onPress={handleLogout} disabled={pending} hitSlop={8} style={styles.logout}>
            <Text style={styles.logoutText}>{t.logout}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
  },
  sheet: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    gap: 16,
    padding: 24,
    borderRadius: 20,
    backgroundColor: COLORS.white,
  },
  title: {
    fontSize: 20,
    fontFamily: FONTS.bold,
    color: COLORS.neutral900,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: FONTS.regular,
    color: COLORS.neutral600,
  },
  error: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: "#dc2626",
  },
  logout: {
    alignSelf: "center",
  },
  logoutText: {
    fontSize: 14,
    fontFamily: FONTS.medium,
    color: COLORS.neutral500,
  },
});
