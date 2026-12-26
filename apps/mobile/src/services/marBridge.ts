import {
  getMarCoreNative,
  isRustCoreAvailable,
  subscribeLinkState,
  subscribeSnapshot,
  type LiveLinkState,
} from "mar-core-native";
import type {
  ActiveTransport,
  CoreSnapshot,
  RiskLevel,
  TransportMode,
} from "@/types/mar";
import { operatorEndpoints, verifyOperatorSession } from "./operatorSession";
import { pollStationCamera } from "./stationCamera";

export const EMPTY_FALLBACK_SNAPSHOT: CoreSnapshot = {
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

function voltageToPercent(v: number): number {
  return Math.max(0, Math.min(100, Math.round(((v - 12.8) / 4.0) * 100)));
}

export function applyGroundStationPacket(
  snap: CoreSnapshot,
  topic: string,
  packet: any
): CoreSnapshot {
  const next: CoreSnapshot = {
    ...snap,
    telemetry: { ...snap.telemetry },
    thought: {
      ...snap.thought,
      currentDecision: { ...snap.thought.currentDecision },
      recentThoughts: [...snap.thought.recentThoughts],
    },
  };
  next.lastTopicAt = Date.now();
  const data = packet?.data ?? packet?.payload ?? packet;
  const transport = packet?.active_transport ?? data?.active_transport;
  if (transport === "IP" || transport === "LORA" || transport === "DISCONNECTED") {
    next.activeTransport = transport;
  }

  if (topic === "mar/groundstation/status" || topic === "mar/groundstation/telemetry" || topic === "mar/groundstation/transport") {
    if (data?.active_transport) {
      next.activeTransport = String(data.active_transport).toUpperCase() as ActiveTransport;
    }
    const mode = data?.transport_mode ?? (topic === "mar/groundstation/transport" ? data?.mode : undefined);
    if (mode === "AUTO" || mode === "FORCE_IP" || mode === "FORCE_LORA") next.transportMode = mode;
    const rf = data?.rf_metrics ?? data?.rf;
    if (rf && typeof rf === "object") {
      next.rfMetrics = {
        rssiDbm: rf.rssi_dbm ?? null,
        snrDb: rf.snr_db ?? null,
        txCount: Number(rf.tx_count ?? 0),
        rxCount: Number(rf.rx_count ?? 0),
        linkAlive: Boolean(rf.link_alive),
        backend: rf.backend ?? null,
      };
    }
    const ip = data?.ip_metrics ?? data?.ip;
    if (ip && typeof ip === "object") {
      next.ipMetrics = {
        connected: Boolean(ip.connected),
        endpoint: ip.endpoint ?? null,
        latencyMs: ip.latency_ms ?? null,
      };
    }

    const rover = data?.rover ?? data?.telemetry?.rover ?? data?.telemetry;
    if (rover && typeof rover === "object") {
      const roverOnline = rover.source !== "NONE";
      if (roverOnline) {
        if (rover.imu) {
          if (rover.imu.roll != null) next.telemetry.rollDegrees = Number(rover.imu.roll);
          if (rover.imu.pitch != null) next.telemetry.pitchDegrees = Number(rover.imu.pitch);
        }
        if (rover.lidar) {
          if (rover.lidar.front_distance_m != null) {
            next.telemetry.frontDistanceMeters = Number(rover.lidar.front_distance_m);
          } else if (rover.lidar.front_distance_cm != null) {
            next.telemetry.frontDistanceMeters = Number(rover.lidar.front_distance_cm) / 100;
          }
        }
        if (rover.ultrasonic?.distance_cm != null) {
          const cm = Number(rover.ultrasonic.distance_cm);
          next.telemetry.ultrasonicMeters = cm >= 390 || cm <= 0 ? 0 : cm / 100;
        }
        if (rover.battery?.voltage != null && Number(rover.battery.voltage) > 0) {
          const v = Number(rover.battery.voltage);
          next.telemetry.batteryVoltage = v;
          next.telemetry.batteryPercent = voltageToPercent(v);
        }
        if (rover.fsm?.state) {
          const state = String(rover.fsm.state);
          const reason = String(rover.fsm.reason || "");
          const prevState = next.telemetry.fsmState;
          next.telemetry.fsmState = state;
          next.thought.currentDecision.command = state;
          if (reason) next.thought.currentDecision.justification = reason;

          if (state !== prevState || reason) {
            next.thought.recentThoughts = [
              {
                id: `gs-${Date.now()}`,
                timestamp: new Date().toTimeString().split(" ")[0],
                stage: "ACTION_DECISION",
                targetObject: state,
                confidence: 1,
                distanceMeters: next.telemetry.frontDistanceMeters,
                azimuthDeg: 0,
                reasoning: reason || `FSM: ${state}`,
                chosenAction: state,
              },
              ...next.thought.recentThoughts,
            ].slice(0, 12);
          }
        }
        next.telemetry.connectivity = "online";
        next.telemetry.updatedAt = new Date().toISOString();
      }
    }
    return next;
  }

  if (topic === "mar/hardware/status") {
    next.hardware = { ...next.hardware, serial: data };
    if (data?.imu_connected !== undefined || data?.imu_status) {
      next.hardware = {
        ...next.hardware,
        imu: { available: Boolean(data?.imu_connected), reason: data?.imu_status },
      };
    }
  } else if (topic === "mar/imu/status") {
    next.hardware = {
      ...next.hardware,
      imu: { available: Boolean(data?.available), reason: data?.reason },
    };
  } else if (topic === "mar/lidar/status") {
    next.hardware = { ...next.hardware, lidar: data };
  } else if (topic === "mar/decision/health") {
    next.hardware = { ...next.hardware, decision: data };
  } else if (topic === "mar/safety/estop") {
    next.telemetry.fsmState = "EMERGENCY_STOP";
    next.thought.currentDecision.command = "CMD:STOP";
    next.thought.currentDecision.justification = String(data?.reason || "E-STOP");
    next.thought.currentDecision.riskLevel = "CRITICAL";
  } else if (topic === "mar/fsm/state") {
    next.telemetry.fsmState = data?.state || "IDLE";
    const frontM =
      data?.lidar_front_m != null
        ? Number(data.lidar_front_m)
        : data?.fusion?.inputs?.lidar != null
          ? Number(data.fusion.inputs.lidar) / 100
          : null;
    if (frontM != null && Number.isFinite(frontM) && frontM > 0) {
      next.telemetry.frontDistanceMeters = frontM;
    }
    if (data?.point_count != null && Number(data.point_count) > 0) {
      next.telemetry.lidarPoints = Number(data.point_count);
    }
    next.thought.currentDecision.command = data?.active_command || "—";
    next.thought.currentDecision.justification = data?.reason || "";
    next.thought.currentDecision.riskLevel = (data?.risk_level || "LOW") as RiskLevel;
    if (data?.fusion) {
      const f = data.fusion;
      next.fusion = {
        updatedAt: Date.now(),
        frontRisk: Number(f.front_risk ?? 0),
        frontLevel: (f.front_level || data?.risk_level || "LOW") as RiskLevel,
        frontDistCm: f.front_dist_cm != null ? Number(f.front_dist_cm) : null,
        degraded: Boolean(f.degraded),
        sectors: f.sectors || {},
        sensors: f.sensors || {},
        groundHazard: Boolean(f.ground_hazard),
        fovBlocked: Boolean(f.fov_blocked),
        riskValue: Number(data?.risk_value ?? f.front_risk ?? 0),
        riskLevel: (data?.risk_level || "LOW") as RiskLevel,
        state: String(data?.state || "IDLE"),
      };
    }
    next.telemetry.connectivity = "online";
  } else if (topic === "mar/lidar/scan" || topic === "mar/lidar/alert" || topic === "mar/lidar/telemetry") {
    if (topic === "mar/lidar/scan" && Array.isArray(data?.points)) {
      next.lidarPointsCloud = data.points.slice(0, 180);
    }
    const front = Number(data?.front_distance_m);
    if (Number.isFinite(front) && front > 0 && front < 90) {
      next.telemetry.frontDistanceMeters = front;
    }
    const pts = Number(data?.point_count ?? data?.cloud_count);
    if (Number.isFinite(pts) && pts > 0) {
      next.telemetry.lidarPoints = pts;
    }
    next.telemetry.connectivity = "online";
  } else if (topic === "mar/vision/detections" || topic === "mar/vision/status") {
    if (data?.fps_camera != null || data?.fps_depth != null || data?.fps_stream != null) {
      next.visionFps = {
        camera: data?.fps_camera != null ? Number(data.fps_camera) : undefined,
        depth: data?.fps_depth != null ? Number(data.fps_depth) : undefined,
        stream: data?.fps_stream != null ? Number(data.fps_stream) : undefined,
        yolo: data?.fps_yolo != null ? Number(data.fps_yolo) : undefined,
      };
    }
    const top = Array.isArray(data?.objects) ? data.objects[0] : null;
    if (top) {
      const label = String(top.class || top.label || "Oggetto");
      const conf = Number(top.confidence ?? 0.8);
      const distM =
        top.dist_cm != null
          ? Number(top.dist_cm) / 100
          : top.estimated_distance_cm != null
            ? Number(top.estimated_distance_cm) / 100
            : 0;
      next.thought.activeTarget = {
        label,
        confidence: conf,
        distanceMeters: distM,
        azimuthDeg: Number(top.bearing_deg ?? 0) || 0,
      };
    }
  } else if (topic === "mar/ultrasonic/range" || topic === "mar/hardware/telemetry") {
    const battV = Number(data?.batt ?? data?.batt_v ?? data?.battery_v ?? data?.voltage ?? NaN);
    if (Number.isFinite(battV) && battV > 0) {
      next.telemetry.batteryVoltage = battV;
      next.telemetry.batteryPercent = voltageToPercent(battV);
    }
    const simulated =
      Boolean(data?.simulated) || String(data?.source || "").toUpperCase().startsWith("SIM");
    if (!simulated) {
      const usCm = Number(data?.us_cm ?? data?.ultrasonic_cm ?? data?.ultrasonic ?? data?.us ?? NaN);
      if (Number.isFinite(usCm) && usCm > 0) {
        next.telemetry.ultrasonicMeters = usCm >= 390 ? 0 : usCm / 100;
      }
    }
  } else if (topic === "mar/imu/telemetry") {
    if (data?.roll != null) next.telemetry.rollDegrees = Number(data.roll);
    if (data?.pitch != null) next.telemetry.pitchDegrees = Number(data.pitch);
  }
  return next;
}

class MarBridgeService {
  private authorization: string | null = null;
  private authorizedWs: string | null = null;

  async authenticateOperator(station: { apiBaseUrl: string; gatewayWsUrl: string }, key: string, signal: AbortSignal) {
    const { origin, socket } = operatorEndpoints(station.apiBaseUrl, station.gatewayWsUrl);
    if (key.trim().length < 32) throw new Error("Inserisci la chiave operatore della Ground Station.");
    const authorization = `Bearer ${key.trim()}`;
    await verifyOperatorSession(origin, authorization, signal);
    if (signal.aborted) return;
    this.apiBaseUrl = origin;
    this.authorization = authorization;
    this.authorizedWs = socket;
  }

  clearOperator() { this.authorization = null; this.authorizedWs = null; }
  private apiBaseUrl = "http://192.168.42.1:8000";
  private wsFallback: WebSocket | null = null;
  private fallbackHbTimer: any = null;
  private fallbackReconnectTimer: any = null;
  private fallbackDisposed = false;
  private fallbackSnapshot: CoreSnapshot = JSON.parse(JSON.stringify(EMPTY_FALLBACK_SNAPSHOT));

  private snapshotListeners = new Set<(snapshot: CoreSnapshot) => void>();
  private linkListeners = new Set<(state: LiveLinkState) => void>();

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

  async checkGroundStationHealth(): Promise<{ ok: boolean; wsUrl?: string }> {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${this.apiBaseUrl}/health`, { signal: controller.signal });
      clearTimeout(t);
      if (!res.ok) return { ok: false };
      const json = await res.json().catch(() => ({}));
      return { ok: true, wsUrl: json.ws_url || json.wsUrl };
    } catch {
      return { ok: false };
    }
  }

  async fetchGroundStationStatus(): Promise<void> {
    try {
      const res = await fetch(`${this.apiBaseUrl}/api/status`);
      if (!res.ok) return;
      const json = await res.json();
      this.fallbackSnapshot = applyGroundStationPacket(
        this.fallbackSnapshot,
        "mar/groundstation/status",
        { data: json }
      );
      for (const l of this.snapshotListeners) l(this.fallbackSnapshot);
    } catch {
      // ignore
    }
  }




  async connectGateway(wsUrl: string): Promise<void> {
    if (!this.authorization || this.authorizedWs !== wsUrl.replace(/\/$/, "")) {
      throw new Error("Operator authorization required");
    }
    await this.disconnectGateway();
    this.fallbackSnapshot = EMPTY_FALLBACK_SNAPSHOT;
    this.fallbackDisposed = false;
    this.openFallbackWs(wsUrl, 0);
  }

  private openFallbackWs(wsUrl: string, attempt: number) {
    if (this.fallbackDisposed) return;
    this.notifyLink(attempt === 0 ? "connecting" : "reconnecting");

    try {
      const ws = new WebSocket(wsUrl);
      this.wsFallback = ws;

      let lastPong = Date.now();
      const connectTimeout = setTimeout(() => {
        if (this.wsFallback === ws && ws.readyState === WebSocket.CONNECTING) ws.close();
      }, 4000);
      ws.onopen = () => {
        clearTimeout(connectTimeout);
        if (this.wsFallback !== ws) return;
        lastPong = Date.now();
        try {
          if (!this.authorization) { ws.close(); return; }
          ws.send(JSON.stringify({ type: "AUTH", authorization: this.authorization }));
          ws.send(JSON.stringify({ type: "HEARTBEAT" }));
        } catch {}

        // CommanderWatchdog requires HEARTBEAT every ~500ms (1.5s timeout)
        if (this.fallbackHbTimer) clearInterval(this.fallbackHbTimer);
        this.fallbackHbTimer = setInterval(() => {
          if (Date.now() - lastPong > 2500) { ws.close(); return; }
          if (ws.readyState === WebSocket.OPEN) {
            try { ws.send(JSON.stringify({ type: "HEARTBEAT" })); } catch { ws.close(); }
          }
        }, 500);
      };

      ws.onmessage = (ev) => {
        if (this.wsFallback !== ws) return;
        try {
          const packet = JSON.parse(String(ev.data));
          if (packet?.type === "PONG") {
            lastPong = Date.now();
            if (this.fallbackSnapshot.link !== "live") this.notifyLink("live");
            return;
          }
          const topic = packet?.topic;
          if (topic && topic !== "mar/gateway/hello" && topic !== "mar/gateway/pong") {
            this.fallbackSnapshot = applyGroundStationPacket(this.fallbackSnapshot, topic, packet);
            for (const l of this.snapshotListeners) l(this.fallbackSnapshot);
          }
        } catch {}
      };

      ws.onclose = () => {
        clearTimeout(connectTimeout);
        if (this.wsFallback !== ws) return;
        this.fallbackSnapshot = EMPTY_FALLBACK_SNAPSHOT;
        if (this.fallbackHbTimer) {
          clearInterval(this.fallbackHbTimer);
          this.fallbackHbTimer = null;
        }
        if (this.fallbackDisposed) {
          this.notifyLink("offline");
          return;
        }
        this.notifyLink("reconnecting");
        const delay = Math.min(8000, 600 * 2 ** Math.min(attempt + 1, 4));
        this.fallbackReconnectTimer = setTimeout(() => {
          this.openFallbackWs(wsUrl, attempt + 1);
        }, delay);
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {}
      };
    } catch {
      this.notifyLink("offline");
    }
  }

  async disconnectGateway(): Promise<void> {
    this.fallbackDisposed = true;
    if (this.fallbackReconnectTimer) {
      clearTimeout(this.fallbackReconnectTimer);
      this.fallbackReconnectTimer = null;
    }
    if (this.fallbackHbTimer) {
      clearInterval(this.fallbackHbTimer);
      this.fallbackHbTimer = null;
    }
    if (this.wsFallback) {
      this.wsFallback.close();
      this.wsFallback = null;
    }
    this.notifyLink("offline");
  }

  async sendMotion(token: string | null, command: string, speed?: number): Promise<boolean> {
    if (!this.authorization || this.fallbackSnapshot.link !== "live") return false;
    const raw = command.replace(/^CMD:/i, "").trim();
    const [cmd, paramFromCmd] = raw.split(",", 2);
    const cleanCmd = cmd.toUpperCase();
    const param = paramFromCmd ?? (speed !== undefined ? String(speed) : "50");

    let wsSent = false;
    if (this.wsFallback && this.wsFallback.readyState === WebSocket.OPEN) {
      this.wsFallback.send(
        JSON.stringify({
          type: "MOTION_CMD",
          data: {
            cmd: cleanCmd,
            param,
          },
        })
      );
      wsSent = true;
    }
    return wsSent;
  }

  async sendEstop(): Promise<boolean> {
    const authorization = this.authorization;
    if (!authorization) return false;
    let queued = false;
    try {
      if (this.fallbackSnapshot.link === "live" && this.wsFallback?.readyState === WebSocket.OPEN) {
        this.wsFallback.send(JSON.stringify({ type: "ESTOP", reason: "MOBILE_OPERATOR" }));
        queued = true;
      }
    } catch {}
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2200);
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/estop`, {
        method: "POST", headers: { Authorization: authorization }, signal: controller.signal, redirect: "error",
      });
      if (response.ok && (await response.json()).success === true) return true;
    } catch {} finally { clearTimeout(timeout); }
    return queued;
  }

  async sendResume(): Promise<boolean> {
    const authorization = this.authorization;
    if (!authorization) return false;
    let queued = false;
    try {
      if (this.fallbackSnapshot.link === "live" && this.wsFallback?.readyState === WebSocket.OPEN) {
        this.wsFallback.send(JSON.stringify({ type: "RESUME", reason: "MOBILE_OPERATOR" }));
        queued = true;
      }
    } catch {}
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2200);
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/command`, {
        method: "POST",
        headers: { Authorization: authorization, "Content-Type": "application/json" },
        body: JSON.stringify({ cmd: "RESUME", param: "" }),
        signal: controller.signal,
        redirect: "error",
      });
      if (response.ok && (await response.json()).success === true) return true;
    } catch {} finally { clearTimeout(timeout); }
    return queued;
  }

  async setTransportMode(mode: TransportMode): Promise<boolean> {
    if (!this.authorization || this.fallbackSnapshot.link !== "live" ||
        this.wsFallback?.readyState !== WebSocket.OPEN) return false;
    this.wsFallback.send(JSON.stringify({ type: "SET_TRANSPORT", mode }));
    return true;
  }

  watchStationCamera(side: "left" | "right", onFrame: (frame: string | null) => void) {
    if (!this.authorization) { onFrame(null); return () => {}; }
    return pollStationCamera(this.apiBaseUrl, side, this.authorization, onFrame);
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

  private notifyLink(state: LiveLinkState) {
    this.fallbackSnapshot = { ...this.fallbackSnapshot, link: state };
    for (const l of this.linkListeners) l(state);
  }
}

export const marBridge = new MarBridgeService();
