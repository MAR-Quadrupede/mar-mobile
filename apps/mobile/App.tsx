import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import { useMarCore } from "@/hooks/useMarCore";
import { LoginScreen } from "@/screens/LoginScreen";
import { CockpitScreen } from "@/screens/CockpitScreen";
import { FusionThoughtDrawer } from "@/screens/FusionThoughtScreen";
import { SettingsModal } from "@/screens/SettingsScreen";

type Overlay = "none" | "fusion" | "settings";

export default function App() {
  const core = useMarCore();
  const [overlay, setOverlay] = useState<Overlay>("none");

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  if (core.loading && !core.token) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.center}>
          <StatusBar hidden />
          <ActivityIndicator color="#10b981" size="large" />
          <Text style={styles.initText}>INIZIALIZZAZIONE M.A.R. CORE…</Text>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        <StatusBar hidden={Boolean(core.token)} style="light" />
        {!core.token ? (
          <SafeAreaView style={styles.root}>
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
          </SafeAreaView>
        ) : (
          <View style={styles.root}>
            <CockpitScreen
              snapshot={core.snapshot}
              lock={core.lock}
              frames={core.frames}
              profile={core.profile}
              isMockMode={core.isMockMode}
              onAcquireLock={core.acquireLock}
              onReleaseLock={core.releaseLock}
              onSendCommand={core.sendCommand}
              onEstop={core.sendEstop}
              onOpenFusion={() => setOverlay("fusion")}
              onOpenSettings={() => setOverlay("settings")}
            />

            {overlay === "fusion" && (
              <FusionThoughtDrawer snapshot={core.snapshot} onClose={() => setOverlay("none")} />
            )}

            {overlay === "settings" && (
              <SettingsModal
                user={core.user}
                profile={core.profile}
                isRustCore={core.isRustCore}
                isMockMode={core.isMockMode}
                onLogout={async () => {
                  setOverlay("none");
                  await core.logout();
                }}
                onClose={() => setOverlay("none")}
              />
            )}
          </View>
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#04070e" },
  center: { flex: 1, backgroundColor: "#04070e", justifyContent: "center", alignItems: "center", gap: 12 },
  initText: { color: "#94a3b8", fontSize: 12, fontWeight: "700" },
});
