import { DEFAULT_SERVER_PROFILES, SECTOR_ORDER, riskColor } from "../types/mar";

describe("M.A.R. Mobile Core Types & Profiles", () => {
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

  test("configures production, tailscale and groundstation endpoints matching dashboard", () => {
    expect(DEFAULT_SERVER_PROFILES.production.apiBaseUrl).toBe("https://mar-dashboard.gianlucamorello.it");
    expect(DEFAULT_SERVER_PROFILES.production.gatewayWsUrl).toBe("wss://mar-gateway.gianlucamorello.it");
    expect(DEFAULT_SERVER_PROFILES.tailscale.gatewayWsUrl).toContain(":30765");
    expect(DEFAULT_SERVER_PROFILES.groundstation.gatewayWsUrl).toBe("ws://192.168.42.1:8765");
    expect(DEFAULT_SERVER_PROFILES.groundstation.apiBaseUrl).toBe("http://192.168.42.1:8000");
  });
});
