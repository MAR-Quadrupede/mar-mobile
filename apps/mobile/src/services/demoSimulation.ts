import type {
  ActiveTransport,
  CoreSnapshot,
  RiskLevel,
  SectorName,
  TransportMode,
} from "@/types/mar";

export type DemoState = {
  tick: number;
  fsmState: "IDLE" | "AUTONOMOUS" | "EMERGENCY_STOP";
  emergency: boolean;
  transportMode: TransportMode;
  lastCommand: string;
};

export const INITIAL_DEMO_STATE: DemoState = {
  tick: 0,
  fsmState: "IDLE",
  emergency: false,
  transportMode: "AUTO",
  lastCommand: "CMD:IDLE",
};

function sectorRisk(distM: number): { risk: number; level: RiskLevel } {
  if (distM < 0.45) return { risk: 0.9, level: "CRITICAL" };
  if (distM < 0.8) return { risk: 0.65, level: "HIGH" };
  if (distM < 1.25) return { risk: 0.35, level: "MODERATE" };
  return { risk: 0.1, level: "LOW" };
}

export function createDemoSnapshot(state: DemoState): CoreSnapshot {
  const now = Date.now();
  const phase = state.tick * 0.25;
  const activeTransport: ActiveTransport =
    state.transportMode === "FORCE_LORA" ? "LORA" : "IP";

  const sectorDistancesM: Record<SectorName, number> = {
    Fronte: Number((1.85 + Math.sin(phase) * 0.08).toFixed(2)),
    "Front-DX": 1.42,
    Destra: 0.96,
    "Retro-DX": 1.15,
    Retro: 0.72,
    "Retro-SX": 1.08,
    Sinistra: 1.34,
    "Front-SX": 1.64,
  };

  const sectors = Object.fromEntries(
    (Object.keys(sectorDistancesM) as SectorName[]).map((name) => {
      const distM = sectorDistancesM[name];
      const { risk, level } = sectorRisk(distM);
      return [
        name,
        {
          risk,
          level,
          fused_dist_cm: Math.round(distM * 100),
          inputs: {
            lidar: Math.round(distM * 100),
            stereo: name === "Fronte" ? Math.round(distM * 100) + 2 : undefined,
            ultrasonic: name === "Fronte" ? Math.round(distM * 100) - 1 : undefined,
          },
        },
      ];
    })
  );

  const cloud: [number, number][] = Array.from({ length: 36 }, (_, idx) => {
    const angle = idx * 10;
    const rad = (angle * Math.PI) / 180;
    const dist = 1.15 + 0.55 * Math.cos(rad) + 0.25 * Math.sin(rad * 2 + phase * 0.3);
    return [angle, Number(Math.max(0.4, dist).toFixed(2))];
  });

  const fsmLabel = state.emergency ? "EMERGENCY_STOP" : state.fsmState;
  const decisionCmd = state.emergency
    ? "STOP"
    : state.fsmState === "AUTONOMOUS"
      ? "AVANTI"
      : "IDLE";

  return {
    link: "live",
    activeTransport,
    transportMode: state.transportMode,
    rfMetrics: {
      rssiDbm: -68,
      snrDb: 8.5,
      txCount: 14 + state.tick,
      rxCount: 14 + state.tick,
      linkAlive: activeTransport === "LORA",
      backend: "sx1262_uart (sim)",
    },
    ipMetrics: {
      connected: activeTransport === "IP",
      endpoint: "demo://simulation.local",
      latencyMs: 18,
    },
    telemetry: {
      batteryPercent: 86,
      batteryVoltage: 15.8,
      currentAmps: 2.1,
      temperatureCelsius: 46.2,
      frontDistanceMeters: sectorDistancesM.Fronte,
      ultrasonicMeters: Number((sectorDistancesM.Fronte - 0.02).toFixed(2)),
      lidarPoints: cloud.length,
      rollDegrees: Number((Math.sin(phase * 0.5) * 0.6).toFixed(2)),
      pitchDegrees: Number((Math.cos(phase * 0.4) * 0.5).toFixed(2)),
      latitude: 45.4064,
      longitude: 11.8768,
      connectivity: activeTransport,
      fsmState: fsmLabel,
      updatedAt: new Date(now).toISOString(),
    },
    thought: {
      currentStage: state.emergency ? "SAFETY_HOLD" : "SENSOR_FUSION",
      activeTarget: {
        label: "Ostacolo frontale simulato",
        confidence: 0.91,
        distanceMeters: sectorDistancesM.Fronte,
        azimuthDeg: 4,
      },
      currentDecision: {
        command: decisionCmd,
        justification: state.emergency
          ? "E-STOP operatore attivo nella simulazione"
          : `Corridoio libero a ${sectorDistancesM.Fronte.toFixed(2)} m (modalità demo)`,
        riskLevel: state.emergency ? "CRITICAL" : "LOW",
      },
      recentThoughts: [
        {
          id: "demo-1",
          timestamp: new Date(now - 1200).toISOString(),
          stage: "STEREO_DEPTH",
          targetObject: "corridoio",
          confidence: 0.92,
          distanceMeters: sectorDistancesM.Fronte,
          azimuthDeg: 0,
          reasoning: "Profondità stereo e LiDAR allineate nel corridoio frontale.",
          chosenAction: decisionCmd,
        },
        {
          id: "demo-2",
          timestamp: new Date(now - 2600).toISOString(),
          stage: "LIDAR_SLAM",
          targetObject: "parete_laterale",
          confidence: 0.96,
          distanceMeters: 0.96,
          azimuthDeg: 90,
          reasoning: "Margine laterale destro sufficiente per la marcia.",
          chosenAction: "MONITOR",
        },
      ],
    },
    visionFps: { camera: 12.0, depth: 12.0, stream: 15.0, yolo: 2.0 },
    lidarPointsCloud: cloud,
    fusion: {
      updatedAt: now,
      frontRisk: state.emergency ? 1.0 : 0.12,
      frontLevel: state.emergency ? "CRITICAL" : "LOW",
      frontDistCm: Math.round(sectorDistancesM.Fronte * 100),
      degraded: false,
      sectors,
      sensors: { lidar: true, vision: true, imu: true, ultrasonic: true },
      groundHazard: false,
      fovBlocked: false,
      riskValue: state.emergency ? 1.0 : 0.12,
      riskLevel: state.emergency ? "CRITICAL" : "LOW",
      state: fsmLabel,
    },
    hardware: { mode: "DEMO_SIMULATION" },
    lastTopicAt: now,
  };
}
