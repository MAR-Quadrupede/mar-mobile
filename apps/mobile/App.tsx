import React, { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import { useMarCore } from "@/hooks/useMarCore";
import { LoginScreen } from "@/screens/LoginScreen";
import { CockpitScreen } from "@/screens/CockpitScreen";
import { FusionThoughtDrawer } from "@/screens/FusionThoughtScreen";
import { SettingsModal } from "@/screens/SettingsScreen";
import { consoleColor } from "@/components/consoleTheme";

type Overlay = "none" | "fusion" | "settings";

export default function App() {
  const core = useMarCore();
  const [overlay, setOverlay] = useState<Overlay>("none");

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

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
              detected={core.detected}
              onConnect={core.connectGroundStation}
            />
          </SafeAreaView>
        ) : (
          <View style={styles.root}>
            <CockpitScreen
              snapshot={core.snapshot}
              foreground={core.foreground}
              blockedReason={core.blockedReason}
              commandAlert={core.commandAlert}
              onSendCommand={core.sendCommand}
              onEstop={core.sendEstop}
              onOpenFusion={() => setOverlay("fusion")}
              onOpenSettings={() => setOverlay("settings")}
            />

            {overlay === "fusion" && (
              <FusionThoughtDrawer snapshot={core.snapshot} onEstop={core.sendEstop} onClose={() => setOverlay("none")} />
            )}

            {overlay === "settings" && (
              <SettingsModal
                profile={core.profile}
                snapshot={core.snapshot}
                onEstop={core.sendEstop}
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
  root: { flex: 1, backgroundColor: consoleColor.background },
});
