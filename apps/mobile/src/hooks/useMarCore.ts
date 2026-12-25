import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { EMPTY_FALLBACK_SNAPSHOT, marBridge } from "@/services/marBridge";
import { useStationConnection } from "./useStationConnection";
import { useRoverReadiness } from "./useRoverReadiness";
import { useFieldCommands } from "./useFieldCommands";

export function useMarCore() {
  const station = useStationConnection();
  const [snapshot, setSnapshot] = useState(EMPTY_FALLBACK_SNAPSHOT);
  const [frames, setFrames] = useState<{ left?: string; right?: string }>({});
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const readiness = useRoverReadiness(station.profile, station.connected, snapshot, foreground);
  const commands = useFieldCommands(readiness.canControl, station.connected, foreground);
  useEffect(() => {
    const app = AppState.addEventListener("change", (state) => {
      if (state !== "active" && station.connected) {
        void marBridge.sendMotion(null, "CMD:STOP", 0).catch(() => {});
      }
      setForeground(state === "active");
    });
    return () => app.remove();
  }, [station.connected]);
  useEffect(() => {
    const subscriptions = [marBridge.onSnapshot(setSnapshot),
      marBridge.onLinkState((link) => setSnapshot((prev) => link === "live"
        ? { ...prev, link } : { ...EMPTY_FALLBACK_SNAPSHOT, link })),
      marBridge.onVideoFrame((side, jpeg) => setFrames((prev) => ({ ...prev, [side]: `data:image/jpeg;base64,${jpeg}` })))];
    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
  }, []);
  useEffect(() => {
    setSnapshot(EMPTY_FALLBACK_SNAPSHOT);
    setFrames({});
    if (!station.connected || !foreground) return;
    void marBridge.connectGateway(station.profile.gatewayWsUrl).catch(() => {});
    return () => { void marBridge.disconnectGateway().catch(() => {}); };
  }, [station.connected, station.profile.gatewayWsUrl, foreground]);
  const logout = async () => {
    await commands.sendCommand("CMD:STOP", 0);
    await station.logout();
  };
  return { ...station, ...readiness, ...commands, logout,
    blockedReason: commands.emergency ? "E‑STOP richiesto · sessione bloccata" : readiness.blockedReason,
    snapshot: { ...snapshot, activeTransport: readiness.activeTransport }, frames,
    isRustCore: marBridge.isNativeRust };
}
