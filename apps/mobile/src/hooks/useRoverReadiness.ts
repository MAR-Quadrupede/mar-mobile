import { useEffect, useState } from "react";
import { probeStation } from "@/services/stationDiscovery";
import type { ActiveTransport, CoreSnapshot, ServerProfile } from "@/types/mar";

export function useRoverReadiness(
  profile: ServerProfile,
  connected: boolean,
  snapshot: CoreSnapshot,
  foreground: boolean
) {
  const [health, setHealth] = useState<{ at: number; transport: ActiveTransport } | null>(null);

  useEffect(() => {
    setHealth(null);
    if (!connected || !foreground) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const result = await probeStation(profile, controller.signal);
      if (controller.signal.aborted) return;
      setHealth(result ? { at: Date.now(), transport: result.transport } : null);
      timer = setTimeout(poll, 1200);
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [profile, connected, foreground]);

  const serial = snapshot.hardware?.serial;
  const stamp = serial?.timestamp;
  const [hardwareAt, setHardwareAt] = useState(0);
  useEffect(() => {
    setHardwareAt(typeof stamp === "number" ? Date.now() : 0);
  }, [stamp]);

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!connected || !foreground) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [connected, foreground]);

  const activeTransport: ActiveTransport = health?.transport ?? "DISCONNECTED";
  const isEmergencyStop = snapshot.telemetry.fsmState === "EMERGENCY_STOP";

  const blockedReason =
    !connected || !foreground
      ? "Sessione non attiva"
      : !health || now - health.at > 4000
        ? "Ground Station non raggiungibile"
        : snapshot.link !== "live"
          ? "Collegamento comandi non pronto"
          : activeTransport === "DISCONNECTED"
            ? "Rover non raggiungibile dalla stazione"
            : isEmergencyStop
              ? "Arresto di emergenza attivo"
              : activeTransport === "IP" && (!hardwareAt || !stamp || now - hardwareAt > 4000)
                ? "Stato controller non confermato"
                : activeTransport === "IP" && serial?.motion_connected !== true
                  ? "Controller motori scollegato"
                  : null;

  return {
    canControl: blockedReason === null,
    blockedReason,
    isEmergencyStop,
    foreground,
    activeTransport,
  };
}
