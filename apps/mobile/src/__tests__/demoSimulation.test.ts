import { createDemoSnapshot, INITIAL_DEMO_STATE } from "../services/demoSimulation";

describe("demoSimulation", () => {
  test("creates a complete live snapshot for App Review / Demo mode", () => {
    const snap = createDemoSnapshot(INITIAL_DEMO_STATE);
    expect(snap.link).toBe("live");
    expect(snap.activeTransport).toBe("IP");
    expect(snap.telemetry.fsmState).toBe("IDLE");
    expect(snap.lidarPointsCloud.length).toBeGreaterThan(10);
    expect(snap.fusion?.sensors.lidar).toBe(true);
    expect(snap.fusion?.sectors.Fronte?.fused_dist_cm).toBeGreaterThan(100);
  });

  test("reflects emergency stop and LORA transport switch", () => {
    const snap = createDemoSnapshot({
      ...INITIAL_DEMO_STATE,
      emergency: true,
      transportMode: "FORCE_LORA",
    });
    expect(snap.activeTransport).toBe("LORA");
    expect(snap.telemetry.fsmState).toBe("EMERGENCY_STOP");
    expect(snap.fusion?.riskLevel).toBe("CRITICAL");
    expect(snap.thought.currentDecision.command).toBe("STOP");
  });
});
