export type RiskLevel = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

export const SECTOR_ORDER = [
  "Fronte",
  "Front-DX",
  "Destra",
  "Retro-DX",
  "Retro",
  "Retro-SX",
  "Sinistra",
  "Front-SX",
] as const;

export type SectorName = (typeof SECTOR_ORDER)[number];

export type ServerProfileId = "field" | "lab" | "tailscale" | "custom";

export type ActiveTransport = "LORA" | "IP" | "DISCONNECTED";
export type TransportMode = "AUTO" | "FORCE_LORA" | "FORCE_IP";

export type RfMetrics = {
  rssiDbm?: number | null;
  snrDb?: number | null;
  txCount: number;
  rxCount: number;
  linkAlive: boolean;
  backend?: string | null;
};

export type IpMetrics = {
  connected: boolean;
  endpoint?: string | null;
  latencyMs?: number | null;
};

export type ServerProfile = {
  id: ServerProfileId;
  label: string;
  apiBaseUrl: string;
  gatewayWsUrl: string;
  visionBaseUrl: string;
};

export const DEFAULT_SERVER_PROFILES: Record<ServerProfileId, ServerProfile> = {
  // Prefer Tailscale when phone stays on home Wi‑Fi for Expo Go (cannot join GS hotspot at the same time).
  tailscale: {
    id: "tailscale",
    label: "Tailscale GS (100.123.101.11)",
    apiBaseUrl: "https://100.123.101.11:8000",
    gatewayWsUrl: "wss://100.123.101.11:8765",
    visionBaseUrl: "http://100.72.15.72:30080",
  },
  lab: {
    id: "lab",
    label: "Laboratorio LAN (GS eth)",
    apiBaseUrl: "https://192.168.188.166:8000",
    gatewayWsUrl: "wss://192.168.188.166:8765",
    visionBaseUrl: "http://192.168.188.152:30080",
  },
  field: {
    id: "field",
    label: "Campo Wi-Fi (MAR-GROUND-STATION)",
    apiBaseUrl: "https://192.168.42.1:8000",
    gatewayWsUrl: "wss://192.168.42.1:8765",
    visionBaseUrl: "http://192.168.42.1:30080",
  },
  custom: {
    id: "custom",
    label: "Custom Endpoint",
    apiBaseUrl: "https://100.123.101.11:8000",
    gatewayWsUrl: "wss://100.123.101.11:8765",
    visionBaseUrl: "http://100.72.15.72:30080",
  },
};

export type AuthUser = {
  id: string;
  username: string;
  isAdmin: boolean;
};

export type ControlLockState = {
  isHeld: boolean;
  holderUserId: string | null;
  holderUsername: string | null;
  expiresInSeconds: number;
  isHeldByCaller: boolean;
};

export type SystemSettings = {
  leftStreamUrl: string;
  rightStreamUrl: string;
  gatewayWsUrl: string;
  lockTimeoutSeconds: number;
  criticalDistanceMeters: number;
};

export type RoverTelemetry = {
  batteryPercent: number;
  batteryVoltage: number;
  currentAmps: number;
  temperatureCelsius: number;
  frontDistanceMeters: number;
  ultrasonicMeters: number;
  lidarPoints: number;
  rollDegrees: number;
  pitchDegrees: number;
  latitude: number;
  longitude: number;
  connectivity: string;
  fsmState: string;
  updatedAt: string;
};

export type ThoughtEvent = {
  id: string;
  timestamp: string;
  stage: string;
  targetObject: string;
  confidence: number;
  distanceMeters: number;
  azimuthDeg: number;
  reasoning: string;
  chosenAction: string;
};

export type RoverLineOfThought = {
  currentStage: string;
  activeTarget: {
    label: string;
    confidence: number;
    distanceMeters: number;
    azimuthDeg: number;
  };
  currentDecision: {
    command: string;
    justification: string;
    riskLevel: RiskLevel;
  };
  recentThoughts: ThoughtEvent[];
};

export type SectorFusion = {
  risk: number;
  level: RiskLevel;
  fused_dist_cm: number | null;
  inputs: { lidar?: number; ultrasonic?: number; stereo?: number };
};

export type FusionState = {
  updatedAt: number;
  frontRisk: number;
  frontLevel: RiskLevel;
  frontDistCm: number | null;
  degraded: boolean;
  sectors: Partial<Record<SectorName, SectorFusion>>;
  sensors: Record<string, boolean>;
  groundHazard: boolean;
  fovBlocked: boolean;
  riskValue: number;
  riskLevel: RiskLevel;
  state: string;
};

export type VisionFps = {
  camera?: number;
  depth?: number;
  stream?: number;
  yolo?: number;
};

export type CoreSnapshot = {
  link: "offline" | "connecting" | "live" | "reconnecting";
  activeTransport: ActiveTransport;
  transportMode: TransportMode;
  rfMetrics: RfMetrics | null;
  ipMetrics: IpMetrics | null;
  telemetry: RoverTelemetry;
  thought: RoverLineOfThought;
  visionFps: VisionFps | null;
  lidarPointsCloud: [number, number][];
  fusion: FusionState | null;
  hardware: Record<string, any>;
  lastTopicAt: number;
};

export function riskColor(level?: RiskLevel | string): string {
  switch ((level || "").toUpperCase()) {
    case "CRITICAL":
      return "#ef4444";
    case "HIGH":
      return "#f97316";
    case "MODERATE":
      return "#eab308";
    default:
      return "#10b981";
  }
}
