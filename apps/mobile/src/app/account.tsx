import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { he } from "@smartroute/core/i18n/he";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { COLORS } from "@/constants/colors";
import { FONTS } from "@/constants/fonts";
import { apiUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const RED = "#dc2626";

export default function AccountScreen() {
  const router = useRouter();
  const { status, user, logout, deleteAccount } = useAuth();
  const [pending, setPending] = useState<"logout" | "delete" | null>(null);

  if (status === "guest") {
    return <Redirect href="/login" />;
  }
  if (status === "loading" || !user) {
    return <View style={styles.center} />;
  }

  async function handleLogout() {
    setPending("logout");
    await logout();
    setPending(null);
    router.replace("/");
  }

  async function runDelete() {
    setPending("delete");
    const result = await deleteAccount();
    setPending(null);
    if (!result.ok) {
      Alert.alert(result.error ?? he.common.error);
      return;
    }
    router.replace("/");
    Alert.alert(he.account.delete.doneTitle, he.account.delete.doneBody);
  }

  function confirmDelete() {
    Alert.alert(he.account.delete.confirmTitle, he.account.delete.confirmBody, [
      { text: he.account.delete.cancel, style: "cancel" },
      { text: he.account.delete.confirm, style: "destructive", onPress: () => void runDelete() },
    ]);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.page}>
        <Text style={styles.title}>{he.account.title}</Text>

        <Card style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{he.account.nameLabel}</Text>
            <Text style={styles.rowValue}>{user.displayName}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>{he.account.emailLabel}</Text>
            <Text style={[styles.rowValue, styles.ltr]}>{user.email}</Text>
          </View>
        </Card>

        <Button variant="secondary" fullWidth onPress={handleLogout} disabled={pending !== null}>
          {pending === "logout" ? he.account.loggingOut : he.account.logout}
        </Button>

        <View style={styles.legal}>
          <Text style={styles.legalHeading}>{he.account.legalHeading}</Text>
          <Pressable onPress={() => void Linking.openURL(apiUrl("/terms"))} hitSlop={6}>
            <Text style={styles.legalLink}>{he.account.terms}</Text>
          </Pressable>
          <Pressable onPress={() => void Linking.openURL(apiUrl("/privacy"))} hitSlop={6}>
            <Text style={styles.legalLink}>{he.account.privacy}</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={confirmDelete}
          disabled={pending !== null}
          style={({ pressed }) => [styles.deleteButton, pressed && styles.deletePressed]}
          accessibilityRole="button"
        >
          <Text style={styles.deleteText}>
            {pending === "delete" ? he.account.delete.deleting : he.account.delete.button}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.neutral50,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.neutral50,
  },
  page: {
    width: "100%",
    maxWidth: 448,
    alignSelf: "center",
    gap: 24,
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  title: {
    fontSize: 24,
    fontFamily: FONTS.bold,
    color: COLORS.neutral900,
  },
  card: {
    gap: 16,
  },
  row: {
    gap: 2,
  },
  rowLabel: {
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: COLORS.neutral500,
  },
  rowValue: {
    fontSize: 16,
    fontFamily: FONTS.regular,
    color: COLORS.neutral900,
  },
  ltr: {
    writingDirection: "ltr",
    textAlign: "left",
  },
  legal: {
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.neutral200,
  },
  legalHeading: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: FONTS.medium,
    color: COLORS.neutral500,
  },
  legalLink: {
    fontSize: 15,
    fontFamily: FONTS.medium,
    color: COLORS.cyan700,
  },
  deleteButton: {
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: COLORS.white,
  },
  deletePressed: {
    backgroundColor: "#fef2f2",
  },
  deleteText: {
    fontSize: 15,
    fontFamily: FONTS.semiBold,
    color: RED,
  },
});
