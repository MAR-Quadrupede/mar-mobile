import { DEFAULT_SERVER_PROFILES, type ActiveTransport, type ServerProfile } from "@/types/mar";
import { operatorEndpoints } from "./operatorSession";

export async function probeStation(profile: ServerProfile, signal?: AbortSignal): Promise<{ transport: ActiveTransport } | null> {
  let base: string;
  try { base = operatorEndpoints(profile.apiBaseUrl, profile.gatewayWsUrl).origin; }
  catch { return null; }
  const controller = new AbortController();
  if (signal?.aborted) return null;
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 2200);
  try {
    const response = await fetch(`${base}/health`, { signal: controller.signal, redirect: "error" });
    if (!response.ok || response.redirected) return null;
    const health = await response.json();
    if (health?.service !== "mar-ground-station" || health.status !== "healthy") return null;
    const transport: unknown = health.active_transport;
    return { transport: transport === "IP" || transport === "LORA" ? transport : "DISCONNECTED" as const };
  } catch { return null; }
  finally { clearTimeout(timeout); signal?.removeEventListener("abort", abort); }
}

export async function discoverStation(saved: ServerProfile, signal: AbortSignal, preferSaved = false) {
  const { field, lab, tailscale } = DEFAULT_SERVER_PROFILES;
  const ordered = preferSaved ? [saved, field, lab, tailscale] : [field, saved, lab, tailscale];
  const candidates = ordered.filter((profile, index, list) =>
    list.findIndex((other) => other.apiBaseUrl === profile.apiBaseUrl) === index);
  const checks = await Promise.all(candidates.map(async (profile) =>
    await probeStation(profile, signal) ? profile : null));
  return signal.aborted ? null : checks.find(Boolean) ?? null;
}
