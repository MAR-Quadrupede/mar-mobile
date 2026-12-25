import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { marBridge } from "@/services/marBridge";
import {
  DEFAULT_SERVER_PROFILES,
  type AuthUser,
  type ControlLockState,
  type CoreSnapshot,
  type ServerProfile,
  type ServerProfileId,
  type ThoughtEvent,
  type TransportMode,
} from "@/types/mar";

const PROFILE_KEY = "mar_gs_profile";

const EMPTY_SNAPSHOT: CoreSnapshot = {
  link: "offline",
  activeTransport: "DISCONNECTED",
  transportMode: "AUTO",
  rfMetrics: null,
  ipMetrics: null,
  telemetry: {
    batteryPercent: 0,
    batteryVoltage: 0,
    currentAmps: 0,
    temperatureCelsius: 0,
    frontDistanceMeters: 0,
    ultrasonicMeters: 0,
    lidarPoints: 0,
    rollDegrees: 0,
    pitchDegrees: 0,
    latitude: 0,
    longitude: 0,
    connectivity: "offline",
    fsmState: "IDLE",
    updatedAt: "",
  },
  thought: {
    currentStage: "SCANNING_PERIMETER",
    activeTarget: {
      label: "In attesa sensori…",
      confidence: 0,
      distanceMeters: 0,
      azimuthDeg: 0,
    },
    currentDecision: {
      command: "—",
      justification: "Connessione Ground Station in corso",
      riskLevel: "LOW",
    },
    recentThoughts: [],
  },
  visionFps: null,
  lidarPointsCloud: [],
  fusion: null,
  hardware: {},
  lastTopicAt: 0,
};

export function useMarCore() {
  const [connected, setConnected] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<ServerProfile>(DEFAULT_SERVER_PROFILES.field);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<CoreSnapshot>(EMPTY_SNAPSHOT);
  const [lock, setLock] = useState<ControlLockState | null>(null);
  const [frames, setFrames] = useState<{ left?: string; right?: string }>({});
  const [isMockMode, setIsMockMode] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const storedProfile = await SecureStore.getItemAsync(PROFILE_KEY);
        const saved = storedProfile ? (JSON.parse(storedProfile) as ServerProfile) : null;
        const activeProfile = saved?.id === "custom"
          ? saved
          : (saved && DEFAULT_SERVER_PROFILES[saved.id]) || DEFAULT_SERVER_PROFILES.field;
        setProfile(activeProfile);
        await marBridge.configureApi(activeProfile.apiBaseUrl);
      } catch {
        // ignore storage errors
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (isMockMode) return;

    const unsubSnap = marBridge.onSnapshot(setSnapshot);
    const unsubLink = marBridge.onLinkState((link) => {
      setSnapshot((prev) => ({ ...prev, link }));
    });
    const unsubVid = marBridge.onVideoFrame((side, jpegBase64) => {
      setFrames((prev) => ({ ...prev, [side]: `data:image/jpeg;base64,${jpegBase64}` }));
    });
    return () => {
      unsubSnap();
      unsubLink();
      unsubVid();
    };
  }, [isMockMode]);

  // Mock simulation runner
  useEffect(() => {
    if (!isMockMode) return;

    let step = 0;
    const interval = setInterval(() => {
      step += 0.25;

      const pts: [number, number][] = [];
      for (let i = 0; i < 72; i++) {
        const angle = (i * 5 * Math.PI) / 180;
        let r = 2.4 + Math.sin(angle * 3 + step * 0.4) * 0.25;
        if (angle > 1.25 && angle < 1.85) {
          r = 1.35 + Math.sin(step * 2) * 0.05;
        }
        pts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
      }

      const frontDist = 1.35 + Math.sin(step * 1.8) * 0.04;
      const usDist = 1.32 + Math.sin(step * 1.5) * 0.03;
      const roll = Math.sin(step * 0.7) * 1.4;
      const pitch = Math.cos(step * 0.5) * 1.1;

      setSnapshot((prev) => ({
        ...prev,
        link: "live",
        activeTransport: prev.transportMode === "FORCE_IP" ? "IP" : "LORA",
        rfMetrics: {
          rssiDbm: -68,
          snrDb: 10,
          txCount: 12,
          rxCount: 64,
          linkAlive: true,
          backend: "sx1262_uart",
        },
        ipMetrics: {
          connected: true,
          endpoint: "ws://100.72.15.72:30765/",
          latencyMs: 20.1,
        },
        lastTopicAt: Date.now(),
        telemetry: {
          ...prev.telemetry,
          connectivity: "online",
          batteryPercent: 88,
          batteryVoltage: 16.2,
          currentAmps: 2.2,
          temperatureCelsius: 32.5,
          frontDistanceMeters: Number(frontDist.toFixed(2)),
          ultrasonicMeters: Number(usDist.toFixed(2)),
          lidarPoints: 72,
          rollDegrees: Number(roll.toFixed(1)),
          pitchDegrees: Number(pitch.toFixed(1)),
          fsmState: prev.telemetry.fsmState === "IDLE" ? "PATROL_FORWARD" : prev.telemetry.fsmState,
          updatedAt: new Date().toISOString(),
        },
        lidarPointsCloud: pts,
        fusion: {
          updatedAt: Date.now(),
          frontRisk: 0.35,
          frontLevel: "MODERATE",
          frontDistCm: Math.round(frontDist * 100),
          degraded: false,
          sectors: {
            Fronte: { risk: 0.35, level: "MODERATE", fused_dist_cm: Math.round(frontDist * 100), inputs: { lidar: 135, ultrasonic: 132 } },
            "Front-DX": { risk: 0.1, level: "LOW", fused_dist_cm: 220, inputs: { lidar: 220 } },
            Destra: { risk: 0.05, level: "LOW", fused_dist_cm: 260, inputs: { lidar: 260 } },
            "Retro-DX": { risk: 0.05, level: "LOW", fused_dist_cm: 240, inputs: { lidar: 240 } },
            Retro: { risk: 0.05, level: "LOW", fused_dist_cm: 250, inputs: { lidar: 250 } },
            "Retro-SX": { risk: 0.05, level: "LOW", fused_dist_cm: 240, inputs: { lidar: 240 } },
            Sinistra: { risk: 0.08, level: "LOW", fused_dist_cm: 230, inputs: { lidar: 230 } },
            "Front-SX": { risk: 0.15, level: "LOW", fused_dist_cm: 190, inputs: { lidar: 190 } },
          },
          sensors: { lidar: true, ultrasonic: true, stereo: true, imu: true, slam: true },
          groundHazard: false,
          fovBlocked: false,
          riskValue: 0.35,
          riskLevel: "MODERATE",
          state: prev.telemetry.fsmState,
        },
        thought: {
          ...prev.thought,
          currentStage: prev.telemetry.fsmState === "EMERGENCY_STOP" ? "ACTION_DECISION" : "YOLO_CLASSIFICATION",
          activeTarget: {
            label: "Ostacolo simulato",
            confidence: 0.94,
            distanceMeters: Number(frontDist.toFixed(2)),
            azimuthDeg: 3.2,
          },
        },
      }));
    }, 250);

    return () => clearInterval(interval);
  }, [isMockMode]);

  useEffect(() => {
    if (!connected || isMockMode) return;
    marBridge.fetchGroundStationStatus().catch(() => {});
    marBridge.connectGateway(profile.gatewayWsUrl).catch(() => {});
    return () => {
      marBridge.disconnectGateway().catch(() => {});
    };
  }, [connected, profile.gatewayWsUrl, isMockMode]);

  const selectProfile = useCallback(async (next: ServerProfile) => {
    setProfile(next);
    await SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(next));
    await marBridge.configureApi(next.apiBaseUrl);
  }, []);

  const selectPresetProfile = useCallback(
    async (id: ServerProfileId) => {
      await selectProfile(DEFAULT_SERVER_PROFILES[id]);
    },
    [selectProfile]
  );

  const connectGroundStation = useCallback(async () => {
    setAuthError(null);
    setLoading(true);
    try {
      await marBridge.configureApi(profile.apiBaseUrl);
      const health = await marBridge.checkGroundStationHealth().catch(() => ({ ok: false as const }));
      if (!health.ok) {
        throw new Error(
          `GS non raggiungibile su ${profile.apiBaseUrl}. ` +
            (profile.id === "tailscale"
              ? "Attiva Tailscale sul telefono e riprova."
              : profile.id === "field"
                ? "Collegati all'hotspot MAR-GROUND-STATION (o usa il profilo Tailscale)."
                : "Verifica rete/IP della Ground Station.")
        );
      }
      setIsMockMode(false);
      setUser({ id: "gs-operator", username: "groundstation", isAdmin: true });
      setLock({
        isHeld: true,
        holderUserId: "gs-operator",
        holderUsername: "groundstation",
        expiresInSeconds: 3600,
        isHeldByCaller: true,
      });
      setConnected(true);
    } catch (err: any) {
      setAuthError(err?.message || "Impossibile connettersi alla Ground Station");
    } finally {
      setLoading(false);
    }
  }, [profile.apiBaseUrl, profile.id]);

  const loginMock = useCallback(() => {
    setAuthError(null);
    setLoading(false);
    setUser({ id: "mock-admin", username: "demo_pilot", isAdmin: true });
    setLock({
      isHeld: true,
      holderUserId: "mock-admin",
      holderUsername: "demo_pilot",
      expiresInSeconds: 3600,
      isHeldByCaller: true,
    });
    setIsMockMode(true);
    setConnected(true);
    setSnapshot((prev) => ({
      ...prev,
      link: "live",
      activeTransport: "LORA",
      transportMode: "AUTO",
      telemetry: {
        ...prev.telemetry,
        connectivity: "online",
        fsmState: "PATROL_FORWARD",
        batteryPercent: 88,
        batteryVoltage: 16.2,
      },
      thought: {
        currentStage: "SCANNING_PERIMETER",
        activeTarget: {
          label: "Ostacolo simulato",
          confidence: 0.92,
          distanceMeters: 1.35,
          azimuthDeg: 2.5,
        },
        currentDecision: {
          command: "CMD:FORWARD",
          justification: "Navigazione simulata autonoma attiva",
          riskLevel: "LOW",
        },
        recentThoughts: [
          {
            id: "init-sim",
            timestamp: new Date().toTimeString().split(" ")[0],
            stage: "SCANNING_PERIMETER",
            targetObject: "Area Perimetrale",
            confidence: 1.0,
            distanceMeters: 1.35,
            azimuthDeg: 0,
            reasoning: "Sessione demo Ground Station avviata",
            chosenAction: "PATROL_FORWARD",
          },
        ],
      },
    }));
  }, []);

  const logout = useCallback(async () => {
    if (!isMockMode) {
      await marBridge.disconnectGateway().catch(() => {});
    }
    setConnected(false);
    setUser(null);
    setLock(null);
    setIsMockMode(false);
  }, [isMockMode]);

  const setTransportMode = useCallback(
    async (mode: TransportMode) => {
      if (isMockMode) {
        setSnapshot((prev) => ({
          ...prev,
          transportMode: mode,
          activeTransport: mode === "FORCE_IP" ? "IP" : "LORA",
        }));
        return;
      }
      await marBridge.setTransportMode(mode);
    },
    [isMockMode]
  );

  const sendCommand = useCallback(
    async (command: string, speed?: number) => {
      const upper = command.toUpperCase();

      if (isMockMode) {
        let nextState = "MANUAL";
        if (upper.includes("FORWARD")) nextState = "PATROL_FORWARD";
        else if (upper.includes("BACKWARD")) nextState = "REVERSING";
        else if (upper.includes("TURN_L")) nextState = "TURNING_LEFT";
        else if (upper.includes("TURN_R")) nextState = "TURNING_RIGHT";
        else if (upper.includes("STRAFE_L")) nextState = "STRAFING_LEFT";
        else if (upper.includes("STRAFE_R")) nextState = "STRAFING_RIGHT";
        else if (upper.includes("STOP")) nextState = "IDLE";
        else if (upper.includes("GAIT")) nextState = upper.replace("CMD:GAIT_", "GAIT_");

        setSnapshot((prev) => {
          const ev: ThoughtEvent = {
            id: `sim-${Date.now()}`,
            timestamp: new Date().toTimeString().split(" ")[0],
            stage: "ACTION_DECISION",
            targetObject: "Rover Kinematics",
            confidence: 1.0,
            distanceMeters: prev.telemetry.frontDistanceMeters,
            azimuthDeg: 0,
            reasoning: `Comando eseguito: ${command} (${speed ?? 50}%)`,
            chosenAction: nextState,
          };
          return {
            ...prev,
            telemetry: { ...prev.telemetry, fsmState: nextState },
            thought: {
              ...prev.thought,
              currentDecision: {
                command,
                justification: `Comando operatore: ${command}`,
                riskLevel: "LOW",
              },
              recentThoughts: [ev, ...prev.thought.recentThoughts].slice(0, 12),
            },
          };
        });
        return;
      }

      if (upper.includes("ESTOP") || upper === "E-CUT") {
        await marBridge.sendEstop();
        return;
      }
      await marBridge.sendMotion(null, command, speed);
    },
    [isMockMode]
  );

  const sendEstop = useCallback(async () => {
    if (isMockMode) {
      setSnapshot((prev) => ({
        ...prev,
        telemetry: { ...prev.telemetry, fsmState: "EMERGENCY_STOP" },
        thought: {
          ...prev.thought,
          currentDecision: {
            command: "ESTOP",
            justification: "Arresto di emergenza E-STOP attivato",
            riskLevel: "CRITICAL",
          },
          recentThoughts: [
            {
              id: `estop-${Date.now()}`,
              timestamp: new Date().toTimeString().split(" ")[0],
              stage: "ACTION_DECISION",
              targetObject: "E-STOP",
              confidence: 1.0,
              distanceMeters: 0,
              azimuthDeg: 0,
              reasoning: "Dual-Broadcast ESTOP (LoRa x3 + IP)",
              chosenAction: "EMERGENCY_STOP",
            },
            ...prev.thought.recentThoughts,
          ].slice(0, 12),
        },
      }));
      return;
    }
    await marBridge.sendEstop();
  }, [isMockMode]);

  return {
    connected,
    user,
    profile,
    loading,
    authError,
    snapshot,
    lock,
    frames,
    isMockMode,
    isRustCore: marBridge.isNativeRust,
    connectGroundStation,
    loginMock,
    logout,
    selectProfile,
    selectPresetProfile,
    setTransportMode,
    sendCommand,
    sendEstop,
  };
}
