import { DEFAULT_SERVER_PROFILES, SECTOR_ORDER, riskColor, type CoreSnapshot } from "../types/mar";
import { applyGroundStationPacket } from "../services/marBridge";

jest.mock("mar-core-native", () => ({
  getMarCoreNative: () => null,
  isRustCoreAvailable: false,
  subscribeLinkState: () => null,
  subscribeSnapshot: () => null,
  subscribeVideoFrame: () => null,
}));

describe("M.A.R. Mobile Core Types & Ground Station Protocol", () => {
  test("maps risk levels to expected hex colors", () => {
    expect(riskColor("CRITICAL")).toBe("#ef4444");
    expect(riskColor("HIGH")).toBe("#f97316");
    expect(riskColor("MODERATE")).toBe("#eab308");
    expect(riskColor("LOW")).toBe("#10b981");
  });

  test("defines all 8 fusion sectors in clockwise order", () => {
    expect(SECTOR_ORDER).toHaveLength(8);
    expect(SECTOR_ORDER[0]).toBe("Fronte");
    expect(SECTOR_ORDER[4]).toBe("Retro");
  });

  test("configures Ground Station field, lab, and tailscale endpoints", () => {
    expect(DEFAULT_SERVER_PROFILES.field.gatewayWsUrl).toBe("wss://192.168.42.1:8765");
    expect(DEFAULT_SERVER_PROFILES.field.apiBaseUrl).toBe("https://192.168.42.1:8000");
    expect(DEFAULT_SERVER_PROFILES.field.visionBaseUrl).toBe("http://192.168.42.1:30080");
    expect(DEFAULT_SERVER_PROFILES.lab.gatewayWsUrl).toBe("wss://192.168.188.166:8765");
    expect(DEFAULT_SERVER_PROFILES.lab.apiBaseUrl).toBe("https://192.168.188.166:8000");
    expect(DEFAULT_SERVER_PROFILES.tailscale.gatewayWsUrl).toBe("wss://100.123.101.11:8765");
    expect(DEFAULT_SERVER_PROFILES.tailscale.visionBaseUrl).toBe("http://100.72.15.72:30080");
  });

  test("builds vision MJPEG URLs matching the vision service", () => {
    const { buildVisionStreamUrl, snapshotUrlFromStreamUrl } = require("../utils/visionUrls");
    expect(buildVisionStreamUrl("http://100.72.15.72:30080", "left")).toBe(
      "http://100.72.15.72:30080/stream_left.mjpg"
    );
    expect(snapshotUrlFromStreamUrl("http://x/stream_right.mjpg")).toBe("http://x/snapshot_right.jpg");
    expect(snapshotUrlFromStreamUrl("http://x/stream/left")).toBe("http://x/snapshot_left.jpg");
  });

  test("parses mar/groundstation/status and mar/groundstation/telemetry packets", () => {
    const base: CoreSnapshot = {
      link: "live",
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
        activeTarget: { label: "", confidence: 0, distanceMeters: 0, azimuthDeg: 0 },
        currentDecision: { command: "—", justification: "", riskLevel: "LOW" },
        recentThoughts: [],
      },
      visionFps: null,
      lidarPointsCloud: [],
      fusion: null,
      hardware: {},
      lastTopicAt: 0,
    };

    const s1 = applyGroundStationPacket(base, "mar/groundstation/status", {
      data: {
        active_transport: "LORA",
        transport_mode: "AUTO",
        rf_metrics: { rssi_dbm: -68, snr_db: 10, tx_count: 5, rx_count: 30, link_alive: true },
        ip_metrics: { connected: true, latency_ms: 20.1 },
      },
    });
    expect(s1.activeTransport).toBe("LORA");
    expect(s1.rfMetrics?.rssiDbm).toBe(-68);
    expect(s1.ipMetrics?.latencyMs).toBe(20.1);

    const s2 = applyGroundStationPacket(s1, "mar/groundstation/telemetry", {
      data: {
        rover: {
          imu: { roll: 1.2, pitch: -0.5 },
          lidar: { front_distance_cm: 138, front_distance_m: 1.38 },
          ultrasonic: { distance_cm: 14 },
          battery: { voltage: 16.2 },
          fsm: { state: "PATROL_FORWARD", reason: "Clear" },
        },
        active_transport: "LORA",
      },
    });
    expect(s2.telemetry.rollDegrees).toBe(1.2);
    expect(s2.telemetry.pitchDegrees).toBe(-0.5);
    expect(s2.telemetry.frontDistanceMeters).toBe(1.38);
    expect(s2.telemetry.ultrasonicMeters).toBe(0.14);
    expect(s2.telemetry.batteryVoltage).toBe(16.2);
    expect(s2.telemetry.fsmState).toBe("PATROL_FORWARD");
  });
});
