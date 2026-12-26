import {
  extractOtaSnapshot,
  formatOtaDate,
  formatRelativeTime,
} from "../hooks/useOtaUpdates";
import { applyGroundStationPacket, EMPTY_FALLBACK_SNAPSHOT } from "../services/marBridge";

jest.mock("mar-core-native", () => ({
  getMarCoreNative: () => null,
  isRustCoreAvailable: false,
  subscribeLinkState: () => null,
  subscribeSnapshot: () => null,
  subscribeVideoFrame: () => null,
}));

jest.mock("expo-updates", () => ({
  isEnabled: true,
  channel: "production",
  runtimeVersion: "1.0.0",
  updateId: "0194a1b2-c3d4-7000-8000-abcdef123456",
  createdAt: new Date("2026-12-26T08:15:30Z"),
  isEmbeddedLaunch: false,
  isEmergencyLaunch: false,
  emergencyLaunchReason: null,
  manifest: {
    metadata: { message: "GitHub abc123def456" },
    extra: { expoClient: { version: "1.0.0" } },
  },
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}));

describe("OTA Update Status & Extended Bridge Parsing", () => {
  test("extracts OTA update date, id, channel, and origin cleanly", () => {
    const ota = extractOtaSnapshot(
      {
        isEnabled: true,
        channel: "production",
        runtimeVersion: "1.0.0",
        updateId: "upd-42",
        createdAt: new Date(2026, 11, 26, 9, 15, 30),
        isEmbeddedLaunch: false,
        isEmergencyLaunch: false,
        emergencyLaunchReason: null,
        manifest: { metadata: { message: "GitHub 1234567890ab" } } as any,
      },
      false
    );
    expect(ota.isEmbeddedLaunch).toBe(false);
    expect(ota.updateId).toBe("upd-42");
    expect(ota.channel).toBe("production");
    expect(ota.releaseMessage).toBe("GitHub 1234567890ab");
    expect(formatOtaDate(ota.createdAt)).toBe("26 dic 2026, 09:15:30");
    expect(formatOtaDate(null)).toBe("Non disponibile");
  });

  test("formats relative update times in Italian", () => {
    const base = new Date(2026, 11, 26, 10, 0, 0).getTime();
    expect(formatRelativeTime(new Date(base - 20_000), base)).toBe("adesso");
    expect(formatRelativeTime(new Date(base - 5 * 60_000), base)).toBe("5 min fa");
    expect(formatRelativeTime(new Date(base - 3 * 3600_000), base)).toBe("3 h fa");
    expect(formatRelativeTime(new Date(base - 48 * 3600_000), base)).toBe("2 giorni fa");
  });

  test("ignores initial NONE rover telemetry in groundstation status", () => {
    const s = applyGroundStationPacket(EMPTY_FALLBACK_SNAPSHOT, "mar/groundstation/status", {
      data: {
        active_transport: "DISCONNECTED",
        telemetry: {
          source: "NONE",
          fsm: { state: "BOOT", reason: "INIT" },
          battery: { voltage: 0.0 },
        },
      },
    });
    expect(s.telemetry.connectivity).toBe("offline");
    expect(s.telemetry.fsmState).toBe("IDLE");
  });

  test("parses hardware telemetry, vision detections, and estop packets", () => {
    let s = applyGroundStationPacket(EMPTY_FALLBACK_SNAPSHOT, "mar/hardware/telemetry", {
      payload: { batt: 16.0, us_cm: 45, simulated: false },
    });
    expect(s.telemetry.batteryVoltage).toBe(16.0);
    expect(s.telemetry.batteryPercent).toBe(80);
    expect(s.telemetry.ultrasonicMeters).toBe(0.45);

    s = applyGroundStationPacket(s, "mar/vision/detections", {
      payload: {
        objects: [{ class: "chair", confidence: 0.88, dist_cm: 120, bearing_deg: -12 }],
      },
    });
    expect(s.thought.activeTarget.label).toBe("chair");
    expect(s.thought.activeTarget.distanceMeters).toBe(1.2);

    s = applyGroundStationPacket(s, "mar/safety/estop", {
      payload: { reason: "OPERATOR" },
    });
    expect(s.telemetry.fsmState).toBe("EMERGENCY_STOP");
  });
});
