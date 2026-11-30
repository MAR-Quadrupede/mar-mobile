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

export type ServerProfileId = "production" | "tailscale" | "groundstation" | "custom";

export type ServerProfile = {
  id: ServerProfileId;
  label: string;
  apiBaseUrl: string;
  gatewayWsUrl: string;
  visionBaseUrl: string;
};

export const DEFAULT_SERVER_PROFILES: Record<ServerProfileId, ServerProfile> = {
  production: {
    id: "production",
    label: "Cloudflare Tunnel (gianlucamorello.it)",
    apiBaseUrl: "https://mar-dashboard.gianlucamorello.it",
    gatewayWsUrl: "wss://mar-gateway.gianlucamorello.it",
    visionBaseUrl: "https://mar-vision.gianlucamorello.it",
  },
  tailscale: {
    id: "tailscale",
    label: "Tailscale / LAN Direct",
    apiBaseUrl: "http://100.72.15.72:3000",
    gatewayWsUrl: "ws://100.72.15.72:30765",
    visionBaseUrl: "http://100.72.15.72:30080",
  },
  groundstation: {
    id: "groundstation",
    label: "Ground Station Field AP (192.168.42.1)",
    apiBaseUrl: "http://192.168.42.1:8000",
    gatewayWsUrl: "ws://192.168.42.1:8765",
    visionBaseUrl: "http://192.168.42.1:8080",
  },
  custom: {
    id: "custom",
    label: "Custom Endpoint",
    apiBaseUrl: "http://127.0.0.1:3000",
    gatewayWsUrl: "ws://127.0.0.1:30765",
    visionBaseUrl: "http://127.0.0.1:30080",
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
