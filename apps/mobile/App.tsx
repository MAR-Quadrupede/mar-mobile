import React, { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as ScreenOrientation from "expo-screen-orientation";
import { useMarCore } from "@/hooks/useMarCore";
import { formatOtaDate, useOtaUpdates } from "@/hooks/useOtaUpdates";
import { LoginScreen } from "@/screens/LoginScreen";
import { CockpitScreen } from "@/screens/CockpitScreen";
import { FusionThoughtDrawer } from "@/screens/FusionThoughtScreen";
import { SettingsModal } from "@/screens/SettingsScreen";
import { OtaUpdatesScreen } from "@/screens/OtaUpdatesScreen";
import { ConsoleSheet } from "@/components/ConsoleSheet";
import { consoleColor } from "@/components/consoleTheme";

type Overlay = "none" | "fusion" | "settings" | "ota";

export default function App() {
  const core = useMarCore();
  const ota = useOtaUpdates();
  const [overlay, setOverlay] = useState<Overlay>("none");

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  const otaSummary = ota.status.createdAt
    ? formatOtaDate(ota.status.createdAt)
    : ota.status.isDev
      ? "Sviluppo"
      : "Integrata";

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
              otaSummary={otaSummary}
              onConnect={core.connectGroundStation}
              onEnterDemo={core.enterDemoMode}
              onOpenOta={() => setOverlay("ota")}
            />
            {overlay === "ota" && (
              <ConsoleSheet
                title="Aggiornamenti OTA"
                onClose={() => setOverlay("none")}
                emergency={null}
              >
                <OtaUpdatesScreen
                  status={ota.status}
                  onCheckAndApply={ota.checkAndApplyOta}
                />
              </ConsoleSheet>
            )}
          </SafeAreaView>
        ) : (
          <View style={styles.root}>
            <CockpitScreen
              snapshot={core.snapshot}
              foreground={core.foreground}
              blockedReason={core.blockedReason}
              commandAlert={core.commandAlert}
              isEmergencyStop={core.isEmergencyStop}
              emergency={core.emergency}
              demoMode={core.demoMode}
              onSendCommand={core.sendCommand}
              onEstop={core.sendEstop}
              onResume={core.sendResume}
              onOpenFusion={() => setOverlay("fusion")}
              onOpenSettings={() => setOverlay("settings")}
            />

            {overlay === "fusion" && (
              <FusionThoughtDrawer
                snapshot={core.snapshot}
                onEstop={core.sendEstop}
                onClose={() => setOverlay("none")}
              />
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
