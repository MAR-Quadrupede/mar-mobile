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
} from "@/types/mar";

const TOKEN_KEY = "mar_mobile_token";
const USER_KEY = "mar_mobile_user";
const PROFILE_KEY = "mar_mobile_profile";

const EMPTY_SNAPSHOT: CoreSnapshot = {
  link: "offline",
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
      justification: "Connessione telemetria in corso",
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
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<ServerProfile>(DEFAULT_SERVER_PROFILES.production);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<CoreSnapshot>(EMPTY_SNAPSHOT);
  const [lock, setLock] = useState<ControlLockState | null>(null);
  const [frames, setFrames] = useState<{ left?: string; right?: string }>({});
  const [isMockMode, setIsMockMode] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser, storedProfile] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(USER_KEY),
          SecureStore.getItemAsync(PROFILE_KEY),
        ]);
        const activeProfile = storedProfile
          ? (JSON.parse(storedProfile) as ServerProfile)
          : DEFAULT_SERVER_PROFILES.production;
        setProfile(activeProfile);
        await marBridge.configureApi(activeProfile.apiBaseUrl);

        if (storedToken && storedUser) {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
        }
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
        // Obstacle right in front (azimuth 0 deg = +Y in radar)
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
        lastTopicAt: Date.now(),
        telemetry: {
          ...prev.telemetry,
          connectivity: "online",
          batteryPercent: 88,
          batteryVoltage: 15.4,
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

  const refreshLock = useCallback(async () => {
    if (!token || isMockMode) return;
    try {
      const state = await marBridge.getControlLock(token);
      setLock(state);
    } catch {
      // ignore transient network errors
    }
  }, [token, isMockMode]);

  useEffect(() => {
    if (!token || isMockMode) return;
    marBridge.connectGateway(profile.gatewayWsUrl).catch(() => {});
    refreshLock();
    const timer = setInterval(refreshLock, 5000);
    return () => {
      clearInterval(timer);
      marBridge.disconnectGateway().catch(() => {});
    };
  }, [token, profile.gatewayWsUrl, refreshLock, isMockMode]);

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

  const login = useCallback(async (username: string, password: string) => {
    setAuthError(null);
    setLoading(true);
    try {
      const session = await marBridge.login(username.trim(), password);
      setToken(session.token);
      setUser(session.user);
      setIsMockMode(false);
      await SecureStore.setItemAsync(TOKEN_KEY, session.token);
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user));
    } catch (err: any) {
      setAuthError(err?.message || "Credenziali non valide");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const loginMock = useCallback(() => {
    setAuthError(null);
    setLoading(false);
    const mockUser: AuthUser = { id: "mock-admin", username: "demo_pilot", isAdmin: true };
    setToken("mock-demo-token-active");
    setUser(mockUser);
    setLock({
      isHeld: true,
      holderUserId: "mock-admin",
      holderUsername: "demo_pilot",
      expiresInSeconds: 3600,
      isHeldByCaller: true,
    });
    setIsMockMode(true);
    setSnapshot((prev) => ({
      ...prev,
      link: "live",
      telemetry: {
        ...prev.telemetry,
        connectivity: "online",
        fsmState: "PATROL_FORWARD",
        batteryPercent: 88,
        batteryVoltage: 15.4,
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
            reasoning: "Sessione demo simulata avviata con successo",
            chosenAction: "PATROL_FORWARD",
          },
        ],
      },
    }));
  }, []);

  const logout = useCallback(async () => {
    if (token && lock?.isHeldByCaller && !isMockMode) {
      await marBridge.releaseControlLock(token, false).catch(() => {});
    }
    if (!isMockMode) {
      await marBridge.disconnectGateway().catch(() => {});
    }
    setToken(null);
    setUser(null);
    setLock(null);
    setIsMockMode(false);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  }, [token, lock?.isHeldByCaller, isMockMode]);

  const acquireLock = useCallback(async () => {
    if (isMockMode) {
      setLock({
        isHeld: true,
        holderUserId: "mock-admin",
        holderUsername: "demo_pilot",
        expiresInSeconds: 3600,
        isHeldByCaller: true,
      });
      return;
    }
    if (!token) return;
    const state = await marBridge.acquireControlLock(token, Boolean(user?.isAdmin));
    setLock(state);
  }, [token, user?.isAdmin, isMockMode]);

  const releaseLock = useCallback(async () => {
    if (isMockMode) {
      setLock({
        isHeld: false,
        holderUserId: null,
        holderUsername: null,
        expiresInSeconds: 0,
        isHeldByCaller: false,
      });
      return;
    }
    if (!token) return;
    await marBridge.releaseControlLock(token, false);
    await refreshLock();
  }, [token, refreshLock, isMockMode]);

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
            reasoning: `Comando simulato eseguito: ${command} (${speed ?? 50}%)`,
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
      await marBridge.sendMotion(token, command, speed);
    },
    [token, isMockMode]
  );

  const sendEstop = useCallback(async () => {
    if (isMockMode) {
      setSnapshot((prev) => ({
        ...prev,
        telemetry: { ...prev.telemetry, fsmState: "EMERGENCY_STOP" },
        thought: {
          ...prev.thought,
          currentDecision: {
            command: "CMD:ESTOP",
            justification: "Arresto di emergenza E-STOP attivato",
            riskLevel: "CRITICAL",
          },
          recentThoughts: [
            {
              id: `estop-${Date.now()}`,
              timestamp: new Date().toTimeString().split(" ")[0],
              stage: "ACTION_DECISION",
              targetObject: "E-STOP BUTTON",
              confidence: 1.0,
              distanceMeters: 0,
              azimuthDeg: 0,
              reasoning: "E-CUT emergenza attivato dall'operatore",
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
    token,
    user,
    profile,
    loading,
    authError,
    snapshot,
    lock,
    frames,
    isMockMode,
    isRustCore: marBridge.isNativeRust,
    login,
    loginMock,
    logout,
    selectProfile,
    selectPresetProfile,
    acquireLock,
    releaseLock,
    sendCommand,
    sendEstop,
  };
}
