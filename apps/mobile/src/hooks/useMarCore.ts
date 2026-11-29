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
  }, []);

  const refreshLock = useCallback(async () => {
    if (!token) return;
    try {
      const state = await marBridge.getControlLock(token);
      setLock(state);
    } catch {
      // ignore transient network errors
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    marBridge.connectGateway(profile.gatewayWsUrl).catch(() => {});
    refreshLock();
    const timer = setInterval(refreshLock, 5000);
    return () => {
      clearInterval(timer);
      marBridge.disconnectGateway().catch(() => {});
    };
  }, [token, profile.gatewayWsUrl, refreshLock]);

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
      await SecureStore.setItemAsync(TOKEN_KEY, session.token);
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user));
    } catch (err: any) {
      setAuthError(err?.message || "Credenziali non valide");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    if (token && lock?.isHeldByCaller) {
      await marBridge.releaseControlLock(token, false).catch(() => {});
    }
    await marBridge.disconnectGateway().catch(() => {});
    setToken(null);
    setUser(null);
    setLock(null);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  }, [token, lock?.isHeldByCaller]);

  const acquireLock = useCallback(async () => {
    if (!token) return;
    const state = await marBridge.acquireControlLock(token, Boolean(user?.isAdmin));
    setLock(state);
  }, [token, user?.isAdmin]);

  const releaseLock = useCallback(async () => {
    if (!token) return;
    await marBridge.releaseControlLock(token, false);
    await refreshLock();
  }, [token, refreshLock]);

  const sendCommand = useCallback(
    async (command: string, speed?: number) => {
      const upper = command.toUpperCase();
      if (upper.includes("ESTOP") || upper === "E-CUT") {
        await marBridge.sendEstop();
        return;
      }
      await marBridge.sendMotion(token, command, speed);
    },
    [token]
  );

  const sendEstop = useCallback(async () => {
    await marBridge.sendEstop();
  }, []);

  return {
    token,
    user,
    profile,
    loading,
    authError,
    snapshot,
    lock,
    frames,
    isRustCore: marBridge.isNativeRust,
    login,
    logout,
    selectProfile,
    selectPresetProfile,
    acquireLock,
    releaseLock,
    sendCommand,
    sendEstop,
  };
}
