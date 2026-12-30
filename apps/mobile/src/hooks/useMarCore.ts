import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { EMPTY_FALLBACK_SNAPSHOT, marBridge } from "@/services/marBridge";
import {
  createDemoSnapshot,
  INITIAL_DEMO_STATE,
  type DemoState,
} from "@/services/demoSimulation";
import type { TransportMode } from "@/types/mar";
import { useStationConnection } from "./useStationConnection";
import { useRoverReadiness } from "./useRoverReadiness";
import { useFieldCommands } from "./useFieldCommands";

export function useMarCore() {
  const station = useStationConnection();
  const [snapshot, setSnapshot] = useState(EMPTY_FALLBACK_SNAPSHOT);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [demoMode, setDemoMode] = useState(false);
  const [demoState, setDemoState] = useState<DemoState>(INITIAL_DEMO_STATE);
  const readiness = useRoverReadiness(
    station.profile,
    station.connected && !demoMode,
    snapshot,
    foreground
  );
  const commands = useFieldCommands(
    readiness.canControl,
    station.connected && !demoMode,
    foreground
  );

  useEffect(() => {
    const app = AppState.addEventListener("change", (state) => {
      if (state !== "active" && station.connected && !demoMode) {
        void marBridge.sendMotion(null, "CMD:STOP", 0).catch(() => {});
      }
      setForeground(state === "active");
    });
    return () => app.remove();
  }, [station.connected, demoMode]);

  useEffect(() => {
    if (demoMode) return;
    const subscriptions = [
      marBridge.onSnapshot(setSnapshot),
      marBridge.onLinkState((link) =>
        setSnapshot((prev) =>
          link === "live" ? { ...prev, link } : { ...EMPTY_FALLBACK_SNAPSHOT, link }
        )
      ),
    ];
    return () => subscriptions.forEach((unsubscribe) => unsubscribe());
  }, [demoMode]);

  useEffect(() => {
    if (demoMode) return;
    setSnapshot(EMPTY_FALLBACK_SNAPSHOT);
    if (!station.connected || !foreground) return;
    void marBridge.connectGateway(station.profile.gatewayWsUrl).catch(() => {});
    return () => {
      void marBridge.disconnectGateway().catch(() => {});
    };
  }, [station.connected, station.profile.gatewayWsUrl, foreground, demoMode]);

  useEffect(() => {
    if (!demoMode || !foreground) return;
    const timer = setInterval(() => {
      setDemoState((prev) => ({ ...prev, tick: prev.tick + 1 }));
    }, 600);
    return () => clearInterval(timer);
  }, [demoMode, foreground]);

  const enterDemoMode = () => {
    setDemoState(INITIAL_DEMO_STATE);
    setDemoMode(true);
  };

  const logout = async () => {
    if (demoMode) {
      setDemoMode(false);
      return;
    }
    await commands.sendCommand("CMD:STOP", 0);
    await station.logout();
  };

  if (demoMode) {
    const demoSnapshot = createDemoSnapshot(demoState);
    return {
      ...station,
      ...readiness,
      ...commands,
      connected: true,
      demoMode: true,
      enterDemoMode,
      logout,
      emergency: demoState.emergency,
      isEmergencyStop: demoState.emergency,
      blockedReason: demoState.emergency ? "E‑STOP richiesto · premi Riprendi" : null,
      commandAlert: null,
      sendCommand: async (cmd: string) => {
        setDemoState((prev) => ({
          ...prev,
          lastCommand: cmd,
          fsmState:
            cmd === "CMD:AUTONOMOUS" || cmd === "CMD:AUTO"
              ? "AUTONOMOUS"
              : cmd === "CMD:IDLE" || cmd === "CMD:STOP"
                ? "IDLE"
                : prev.fsmState,
        }));
      },
      sendEstop: async () => {
        setDemoState((prev) => ({ ...prev, emergency: true, lastCommand: "ESTOP" }));
      },
      sendResume: async () => {
        setDemoState((prev) => ({ ...prev, emergency: false, lastCommand: "RESUME" }));
      },
      setTransportMode: async (mode: TransportMode) => {
        setDemoState((prev) => ({ ...prev, transportMode: mode }));
      },
      snapshot: demoSnapshot,
      isRustCore: marBridge.isNativeRust,
    };
  }

  return {
    ...station,
    ...readiness,
    ...commands,
    demoMode: false,
    enterDemoMode,
    logout,
    blockedReason: commands.emergency
      ? "E‑STOP richiesto · premi Riprendi"
      : readiness.blockedReason,
    snapshot: { ...snapshot, activeTransport: readiness.activeTransport },
    isRustCore: marBridge.isNativeRust,
  };
}
