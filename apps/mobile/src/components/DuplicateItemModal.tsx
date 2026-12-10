import { useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { he } from "@smartroute/core/i18n/he";
import { Button } from "@/components/Button";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";

function BellIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="#d97706" strokeWidth={2}>
      <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * "This is already on your list" - with a bell, and a way to add it anyway.
 * `confirm(names)` opens it and resolves true for "הוסף בכל זאת", false for "הבנתי"
 * or dismissing it; render `modal` once in the screen.
 */
export function useDuplicateConfirm() {
  const [names, setNames] = useState<string[] | null>(null);
  const resolveRef = useRef<((addAnyway: boolean) => void) | null>(null);

  function close(addAnyway: boolean) {
    setNames(null);
    resolveRef.current?.(addAnyway);
    resolveRef.current = null;
  }

  function confirm(duplicateNames: string[]): Promise<boolean> {
    resolveRef.current?.(false);
    setNames(duplicateNames);
    return new Promise((resolve) => {
      resolveRef.current = resolve;
    });
  }

  const body = names ? he.list.duplicate.body(names) : null;

  const modal = (
    <Modal visible={names !== null} transparent animationType="fade" onRequestClose={() => close(false)}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close(false)} />
        <View style={styles.dialog}>
          <View style={styles.iconCircle}>
            <BellIcon />
          </View>
          <Text style={styles.title}>{he.list.duplicate.title}</Text>
          {body && (
            <Text style={styles.body}>
              {body.before}
              <Text style={styles.name}>{body.names}</Text>
              {body.after}
            </Text>
          )}
          <View style={styles.actions}>
            <Button onPress={() => close(false)} fullWidth>
              {he.list.duplicate.ok}
            </Button>
            <Pressable onPress={() => close(true)} style={styles.addAnyway} hitSlop={6} accessibilityRole="button">
              <Text style={styles.addAnywayText}>{he.list.duplicate.addAnyway}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );

  return { confirm, modal };
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  dialog: {
    width: "100%",
    maxWidth: 320,
    alignItems: "center",
    borderRadius: 20,
    backgroundColor: COLORS.white,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fef3c7",
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.bold,
    color: COLORS.neutral900,
    textAlign: "center",
  },
  body: {
    marginTop: 6,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: FONTS.regular,
    color: COLORS.neutral600,
    textAlign: "center",
  },
  name: {
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral900,
  },
  actions: {
    alignSelf: "stretch",
    alignItems: "center",
    marginTop: 20,
    gap: 4,
  },
  addAnyway: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  addAnywayText: {
    fontSize: 15,
    fontFamily: FONTS.medium,
    color: COLORS.cyan700,
  },
});
