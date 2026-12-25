import { discoverStation, probeStation } from "@/services/stationDiscovery";
import { DEFAULT_SERVER_PROFILES as profiles } from "@/types/mar";

const healthy = { service: "mar-ground-station", status: "healthy", active_transport: "IP" };
const reply = (data: unknown) => ({ ok: true, json: async () => data }) as Response;
afterEach(() => jest.restoreAllMocks());

test('prefers the last authenticated route if available', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(reply(healthy));
  await expect(discoverStation(profiles.tailscale, new AbortController().signal, true)).resolves.toEqual(profiles.tailscale);
});

test('falls back to the available LAN when the previous route disappears', async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async url => {
    if (url === `${profiles.lab.apiBaseUrl}/health`) return reply(healthy);
    throw new Error('offline');
  });
  await expect(discoverStation(profiles.tailscale, new AbortController().signal, true)).resolves.toEqual(profiles.lab);
});

test('does not accept a redirected health response', async () => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ...reply(healthy), redirected: true } as Response);
  await expect(probeStation(profiles.field)).resolves.toBeNull();
});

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
