import React, { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useMarCore } from "@/hooks/useMarCore";
import { LoginScreen } from "@/screens/LoginScreen";
import { CockpitScreen } from "@/screens/CockpitScreen";
import { FusionThoughtScreen } from "@/screens/FusionThoughtScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";

type Tab = "cockpit" | "fusion" | "settings";

export default function App() {
  const core = useMarCore();
  const [tab, setTab] = useState<Tab>("cockpit");

  if (core.loading && !core.token) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.center}>
          <StatusBar style="light" />
          <ActivityIndicator color="#10b981" size="large" />
          <Text style={styles.initText}>INIZIALIZZAZIONE M.A.R. CORE…</Text>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        {!core.token ? (
          <LoginScreen
            profile={core.profile}
            loading={core.loading}
            error={core.authError}
            isRustCore={core.isRustCore}
            onSelectPreset={core.selectPresetProfile}
            onSelectCustom={core.selectProfile}
            onLogin={core.login}
            onSkipLogin={core.loginMock}
          />
        ) : (
          <View style={styles.root}>
            <View style={styles.content}>
              {tab === "cockpit" && (
                <CockpitScreen
                  snapshot={core.snapshot}
                  lock={core.lock}
                  frames={core.frames}
                  profile={core.profile}
                  onAcquireLock={core.acquireLock}
                  onReleaseLock={core.releaseLock}
                  onSendCommand={core.sendCommand}
                  onEstop={core.sendEstop}
                />
              )}
              {tab === "fusion" && <FusionThoughtScreen snapshot={core.snapshot} />}
              {tab === "settings" && (
                <SettingsScreen
                  user={core.user}
                  profile={core.profile}
                  isRustCore={core.isRustCore}
                  onLogout={core.logout}
                />
              )}
            </View>

            <View style={styles.tabBar}>
              {(
                [
                  { id: "cockpit", label: "COCKPIT" },
                  { id: "fusion", label: "FUSION & AI" },
                  { id: "settings", label: "IMPOSTAZIONI" },
                ] as const
              ).map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.tabBtn, tab === t.id && styles.tabBtnActive]}
                  onPress={() => setTab(t.id)}
                >
                  <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#090d16" },
  center: { flex: 1, backgroundColor: "#090d16", justifyContent: "center", alignItems: "center", gap: 12 },
  initText: { color: "#9ca3af", fontSize: 12, fontWeight: "700" },
  content: { flex: 1 },
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#111827",
    borderTopWidth: 1,
    borderTopColor: "#1f2937",
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 8,
  },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  tabBtnActive: { backgroundColor: "#1f2937" },
  tabText: { color: "#6b7280", fontSize: 11, fontWeight: "700" },
  tabTextActive: { color: "#10b981" },
});
