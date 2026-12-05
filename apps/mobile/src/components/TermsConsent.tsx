import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { he } from "@smartroute/core/i18n/he";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { apiUrl } from "@/lib/api";

const t = he.auth.terms;

// The texts live on the website (navio.co.il/terms, /privacy), so the stores,
// the site and the app all point at one copy.
function openLegal(path: "/terms" | "/privacy") {
  void Linking.openURL(apiUrl(path));
}

function LegalLinks({ prefix }: { prefix: string }) {
  return (
    <>
      {prefix}
      <Text style={styles.link} onPress={() => openLegal("/terms")}>
        {t.termsLink}
      </Text>
      {t.and}
      <Text style={styles.link} onPress={() => openLegal("/privacy")}>
        {t.privacyLink}
      </Text>
    </>
  );
}

/** Sign-up checkbox: "I've read and agree to the terms of use and the privacy policy". */
export function TermsCheckbox({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange(next: boolean): void;
  error?: string;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable
          onPress={() => onChange(!checked)}
          hitSlop={10}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          style={[styles.box, checked && styles.boxChecked, error && !checked && styles.boxError]}
        >
          {checked && (
            <Svg width={14} height={14} viewBox="0 0 24 24">
              <Path d="M5 12.5l4.5 4.5L19 7.5" stroke={COLORS.white} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          )}
        </Pressable>
        <Text style={styles.text} onPress={() => onChange(!checked)}>
          <LegalLinks prefix={t.agreePrefix} />
        </Text>
      </View>
      {error && !checked && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/** Under a Google button: continuing with Google means agreeing to both texts. */
export function GoogleTermsNotice() {
  return (
    <Text style={[styles.text, styles.notice]}>
      <LegalLinks prefix={t.googlePrefix} />
    </Text>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  box: {
    width: 22,
    height: 22,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.neutral300,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  boxChecked: {
    borderColor: COLORS.cyan600,
    backgroundColor: COLORS.cyan600,
  },
  boxError: {
    borderColor: "#dc2626",
  },
  text: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
    fontFamily: FONTS.regular,
    color: COLORS.neutral600,
  },
  notice: {
    flex: 0,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.neutral500,
    textAlign: "center",
  },
  link: {
    fontFamily: FONTS.semiBold,
    color: COLORS.cyan700,
    textDecorationLine: "underline",
  },
  error: {
    fontSize: 13,
    fontFamily: FONTS.regular,
    color: "#dc2626",
  },
});
