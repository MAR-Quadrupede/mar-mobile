import {
  getMarCoreNative,
  isRustCoreAvailable,
  subscribeLinkState,
  subscribeSnapshot,
  subscribeVideoFrame,
  type LiveLinkState,
} from "mar-core-native";
import {
  riskColor,
  type AuthUser,
  type ControlLockState,
  type CoreSnapshot,
  type FusionState,
  type RiskLevel,
  type SystemSettings,
} from "@/types/mar";

export type BridgeSession = {
  token: string;
  user: AuthUser;
};

const EMPTY_FALLBACK_SNAPSHOT: CoreSnapshot = {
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

class MarBridgeService {
  private apiBaseUrl = "https://mar-dashboard.gianlucamorello.it";
  private wsFallback: WebSocket | null = null;
  private fallbackPingTimer: any = null;
  private fallbackVideoTimers: { left?: any; right?: any } = {};
  private lockHbTimer: any = null;
  private fallbackSnapshot: CoreSnapshot = JSON.parse(JSON.stringify(EMPTY_FALLBACK_SNAPSHOT));

  private snapshotListeners = new Set<(snapshot: CoreSnapshot) => void>();
  private linkListeners = new Set<(state: LiveLinkState) => void>();
  private videoListeners = new Set<(side: "left" | "right", jpegBase64: string) => void>();

  get isNativeRust(): boolean {
    return isRustCoreAvailable;
  }

  async configureApi(baseUrl: string): Promise<void> {
    this.apiBaseUrl = baseUrl.replace(/\/+$/, "");
    const native = getMarCoreNative();
    if (native) {
      await native.configureApi(this.apiBaseUrl);
    }
  }

  async login(username: string, password: string): Promise<BridgeSession> {
    const native = getMarCoreNative();
    if (native) {
      return native.login(username, password);
    }
    const res = await fetch(`${this.apiBaseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || `Login failed (${res.status})`);
    }
    return res.json();
  }

  async getControlLock(token: string): Promise<ControlLockState> {
    const native = getMarCoreNative();
    if (native) return native.getControlLock(token);

    const res = await fetch(`${this.apiBaseUrl}/api/control-lock`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Control lock fetch failed (${res.status})`);
    return res.json();
  }

  async acquireControlLock(token: string, force: boolean): Promise<ControlLockState> {
    const native = getMarCoreNative();
    if (native) return native.acquireControlLock(token, force);

    const res = await fetch(`${this.apiBaseUrl}/api/control-lock`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ force }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.message || `Acquire lock failed (${res.status})`);
    }
    const data = await res.json();
    this.startFallbackHeartbeat(token);
    return data.state ?? data;
  }

  async releaseControlLock(token: string, force: boolean): Promise<boolean> {
    const native = getMarCoreNative();
    if (native) return native.releaseControlLock(token, force);

    this.stopFallbackHeartbeat();
    const res = await fetch(`${this.apiBaseUrl}/api/control-lock`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ force }),
    });
    return res.ok;
  }

  async getSettings(token: string): Promise<SystemSettings> {
    const res = await fetch(`${this.apiBaseUrl}/api/settings`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Settings failed (${res.status})`);
    return res.json();
  }

  async updateSettings(token: string, data: Partial<SystemSettings>): Promise<SystemSettings> {
    const res = await fetch(`${this.apiBaseUrl}/api/settings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`Settings update failed (${res.status})`);
    return res.json();
  }

  async connectGateway(wsUrl: string): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.connectGateway(wsUrl);
      return;
    }

    this.disconnectGateway();
    this.notifyLink("connecting");

    try {
      const ws = new WebSocket(wsUrl);
      this.wsFallback = ws;

      ws.onopen = () => {
        this.notifyLink("live");
        try {
          ws.send(JSON.stringify({ type: "PING" }));
        } catch {}

        this.fallbackPingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "PING" }));
          }
        }, 15000);
      };

      ws.onmessage = (ev) => {
        try {
          const packet = JSON.parse(String(ev.data));
          const topic = packet?.topic;
          if (topic && topic !== "mar/gateway/hello" && topic !== "mar/gateway/pong") {
            this.handleFallbackTopic(topic, packet.payload);
          }
        } catch {}
      };

      ws.onclose = () => {
        this.notifyLink("reconnecting");
        if (this.fallbackPingTimer) clearInterval(this.fallbackPingTimer);
      };

      ws.onerror = () => {
        this.notifyLink("offline");
      };
    } catch {
      this.notifyLink("offline");
    }
  }

  async disconnectGateway(): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.disconnectGateway();
      return;
    }
    if (this.fallbackPingTimer) {
      clearInterval(this.fallbackPingTimer);
      this.fallbackPingTimer = null;
    }
    if (this.wsFallback) {
      this.wsFallback.close();
      this.wsFallback = null;
    }
    this.notifyLink("offline");
  }

  async sendMotion(token: string | null, command: string, speed?: number): Promise<boolean> {
    const native = getMarCoreNative();
    if (native) {
      return native.sendMotion(token, command, speed ?? null);
    }
    const raw = command.replace(/^CMD:/i, "").trim();
    const [cmd, paramFromCmd] = raw.split(",", 2);
    const param = paramFromCmd ?? (speed !== undefined ? String(speed) : "");

    let wsSent = false;
    if (this.wsFallback && this.wsFallback.readyState === WebSocket.OPEN) {
      this.wsFallback.send(
        JSON.stringify({
          type: "MOTION_CMD",
          data: {
            cmd: cmd.toUpperCase(),
            param,
            reason: "MOBILE_MANUAL",
            state: "MANUAL",
          },
        })
      );
      wsSent = true;
    }
    if (token) {
      fetch(`${this.apiBaseUrl}/api/rover/command`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ command, speed }),
      }).catch(() => {});
    }
    return wsSent;
  }

  async sendEstop(): Promise<boolean> {
    const native = getMarCoreNative();
    if (native) return native.sendEstop();
    if (this.wsFallback && this.wsFallback.readyState === WebSocket.OPEN) {
      this.wsFallback.send(JSON.stringify({ type: "ESTOP" }));
      return true;
    }
    return false;
  }

  async startVideoStream(side: "left" | "right", streamUrl: string): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.startVideoStream(side, streamUrl);
      return;
    }

    // In Expo Go without Rust native MJPEG decoder, fallback to snapshot polling
    this.stopVideoStream(side);
    const snapshotUrl = streamUrl.replace(/\/stream_([a-z]+)\.mjpg/, "/snapshot_$1.jpg");
    this.fallbackVideoTimers[side] = setInterval(async () => {
      try {
        const res = await fetch(`${snapshotUrl}?t=${Date.now()}`);
        if (res.ok) {
          const blob = await res.blob();
          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = reader.result as string;
            const b64 = dataUrl.split(",")[1];
            if (b64) this.notifyVideo(side, b64);
          };
          reader.readAsDataURL(blob);
        }
      } catch {}
    }, 600);
  }

  async stopVideoStream(side: "left" | "right"): Promise<void> {
    const native = getMarCoreNative();
    if (native) {
      await native.stopVideoStream(side);
      return;
    }
    if (this.fallbackVideoTimers[side]) {
      clearInterval(this.fallbackVideoTimers[side]);
      delete this.fallbackVideoTimers[side];
    }
  }

  onSnapshot(cb: (snapshot: CoreSnapshot) => void): () => void {
    this.snapshotListeners.add(cb);
    cb(this.fallbackSnapshot);

    const sub = subscribeSnapshot((json) => {
      try {
        cb(JSON.parse(json));
      } catch {}
    });
    return () => {
      this.snapshotListeners.delete(cb);
      sub?.remove();
    };
  }

  onLinkState(cb: (state: LiveLinkState) => void): () => void {
    this.linkListeners.add(cb);
    const sub = subscribeLinkState(cb);
    return () => {
      this.linkListeners.delete(cb);
      sub?.remove();
    };
  }

  onVideoFrame(cb: (side: "left" | "right", jpegBase64: string) => void): () => void {
    this.videoListeners.add(cb);
    const sub = subscribeVideoFrame(cb);
    return () => {
      this.videoListeners.delete(cb);
      sub?.remove();
    };
  }

  private notifyLink(state: LiveLinkState) {
    this.fallbackSnapshot.link = state;
    for (const l of this.linkListeners) l(state);
  }

  private notifyVideo(side: "left" | "right", b64: string) {
    for (const l of this.videoListeners) l(side, b64);
  }

  private handleFallbackTopic(topic: string, payload: any) {
    const snap = this.fallbackSnapshot;
    snap.lastTopicAt = Date.now();

    if (topic === "mar/fsm/state") {
      snap.telemetry.fsmState = payload?.state || "IDLE";
      snap.telemetry.frontDistanceMeters = payload?.lidar_front_m ? Number(payload.lidar_front_m) : snap.telemetry.frontDistanceMeters;
      snap.thought.currentDecision.command = payload?.active_command || "—";
      snap.thought.currentDecision.justification = payload?.reason || "";
      snap.thought.currentDecision.riskLevel = (payload?.risk_level || "LOW") as RiskLevel;
      if (payload?.fusion) snap.fusion = payload.fusion;
    } else if (topic === "mar/lidar/scan") {
      if (Array.isArray(payload?.points)) {
        snap.lidarPointsCloud = payload.points.slice(0, 180);
      }
      snap.telemetry.frontDistanceMeters = Number(payload?.front_distance_m ?? snap.telemetry.frontDistanceMeters);
      snap.telemetry.lidarPoints = Number(payload?.point_count ?? snap.telemetry.lidarPoints);
    } else if (topic === "mar/ultrasonic/range") {
      if (payload?.batt) {
        snap.telemetry.batteryVoltage = Number(payload.batt);
        snap.telemetry.batteryPercent = Math.max(0, Math.min(100, Math.round(((Number(payload.batt) - 12.8) / 4.0) * 100)));
      }
      if (payload?.us_cm) snap.telemetry.ultrasonicMeters = Number(payload.us_cm) / 100;
    } else if (topic === "mar/imu/telemetry") {
      if (payload?.roll) snap.telemetry.rollDegrees = Number(payload.roll);
      if (payload?.pitch) snap.telemetry.pitchDegrees = Number(payload.pitch);
    }

    for (const l of this.snapshotListeners) l({ ...snap });
  }

  private startFallbackHeartbeat(token: string) {
    this.stopFallbackHeartbeat();
    this.lockHbTimer = setInterval(() => {
      fetch(`${this.apiBaseUrl}/api/control-lock`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "heartbeat" }),
      }).catch(() => {});
    }, 10000);
  }

  private stopFallbackHeartbeat() {
    if (this.lockHbTimer) {
      clearInterval(this.lockHbTimer);
      this.lockHbTimer = null;
    }
  }
}

export const marBridge = new MarBridgeService();
