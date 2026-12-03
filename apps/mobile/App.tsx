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

  if (core.loading && !core.connected) {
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
        <StatusBar hidden={core.connected} style="light" />
        {!core.connected ? (
          <SafeAreaView style={styles.root}>
            <LoginScreen
              profile={core.profile}
              loading={core.loading}
              error={core.authError}
              isRustCore={core.isRustCore}
              onSelectPreset={core.selectPresetProfile}
              onSelectCustom={core.selectProfile}
              onConnect={core.connectGroundStation}
              onSkipLogin={core.loginMock}
            />
          </SafeAreaView>
        ) : (
          <View style={styles.root}>
            <CockpitScreen
              snapshot={core.snapshot}
              frames={core.frames}
              profile={core.profile}
              isMockMode={core.isMockMode}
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
                profile={core.profile}
                snapshot={core.snapshot}
                isRustCore={core.isRustCore}
                isMockMode={core.isMockMode}
                onSetTransportMode={core.setTransportMode}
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
  root: { flex: 1, backgroundColor: "#0B0C0E" },
  center: { flex: 1, backgroundColor: "#0B0C0E", justifyContent: "center", alignItems: "center", gap: 12 },
  initText: { color: "#71717A", fontSize: 12, fontWeight: "700" },
});
