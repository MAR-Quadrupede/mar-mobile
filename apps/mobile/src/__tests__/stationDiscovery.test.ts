import { discoverStation, probeStation } from "@/services/stationDiscovery";
import { DEFAULT_SERVER_PROFILES as profiles } from "@/types/mar";

const healthy = { service: "mar-ground-station", status: "healthy", active_transport: "IP" };
const reply = (data: unknown) => ({ ok: true, json: async () => data }) as Response;
afterEach(() => jest.restoreAllMocks());

test("prefers the field station even when a saved station responds", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue(reply(healthy));
  await expect(discoverStation(profiles.lab, new AbortController().signal)).resolves.toEqual(profiles.field);
});

test("rejects unrelated services and fails closed on unknown transports", async () => {
  jest.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(reply({ ...healthy, service: "other" }))
    .mockResolvedValueOnce(reply({ ...healthy, active_transport: "unknown" }));
  await expect(probeStation(profiles.field)).resolves.toBeNull();
  await expect(probeStation(profiles.field)).resolves.toEqual({ transport: "DISCONNECTED" });
});
