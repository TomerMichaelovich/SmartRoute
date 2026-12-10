import { useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { he } from "@smartroute/core/i18n/he";
import { Button } from "@/components/Button";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";

function BellIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={28} height={28} fill="none" stroke="#b45309" strokeWidth={2}>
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

  const modal = (
    <Modal visible={names !== null} transparent animationType="fade" onRequestClose={() => close(false)}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close(false)} />
        <View style={styles.dialog}>
          <View style={styles.iconCircle}>
            <BellIcon />
          </View>
          <Text style={styles.title}>{he.list.duplicate.title}</Text>
          <Text style={styles.body}>{names ? he.list.duplicate.body(names) : ""}</Text>
          <View style={styles.actions}>
            <Button variant="secondary" onPress={() => close(true)} style={styles.action}>
              {he.list.duplicate.addAnyway}
            </Button>
            <Button onPress={() => close(false)} style={styles.action}>
              {he.list.duplicate.ok}
            </Button>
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
    padding: 24,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  dialog: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    padding: 20,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fef3c7",
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.semiBold,
    color: COLORS.neutral900,
    textAlign: "center",
  },
  body: {
    fontSize: 15,
    fontFamily: FONTS.regular,
    color: COLORS.neutral700,
    textAlign: "center",
  },
  actions: {
    alignSelf: "stretch",
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  action: {
    flex: 1,
  },
});
