import { useCallback, useState } from "react";
import * as Updates from "expo-updates";

export type OtaCheckResult = "idle" | "up-to-date" | "available" | "error" | "dev";

export type OtaStatus = {
  enabled: boolean;
  isDev: boolean;
  checking: boolean;
  available: boolean;
  downloading: boolean;
  checkResult: OtaCheckResult;
  lastError: string | null;
  lastCheckedAt: Date | null;
  channel: string;
  runtimeVersion: string;
  appVersion: string;
  updateId: string;
  createdAt: Date | null;
  isEmbeddedLaunch: boolean;
  isEmergencyLaunch: boolean;
  emergencyReason: string | null;
  releaseMessage: string | null;
};

const MONTHS_IT = [
  "gen", "feb", "mar", "apr", "mag", "giu",
  "lug", "ago", "set", "ott", "nov", "dic",
] as const;

function parseDate(raw: unknown): Date | null {
  if (raw instanceof Date) {
    return Number.isFinite(raw.getTime()) ? raw : null;
  }
  if (typeof raw === "string" || typeof raw === "number") {
    const d = new Date(raw);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  return null;
}

export function formatOtaDate(date: Date | null | undefined): string {
  if (!date || !Number.isFinite(date.getTime())) return "Non disponibile";
  const day = date.getDate();
  const month = MONTHS_IT[date.getMonth()] ?? "";
  const year = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hh}:${mm}:${ss}`;
}

export function formatRelativeTime(date: Date | null | undefined, nowMs: number = Date.now()): string {
  if (!date || !Number.isFinite(date.getTime())) return "";
  const diffSec = Math.max(0, Math.round((nowMs - date.getTime()) / 1000));
  if (diffSec < 60) return "adesso";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min fa`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h fa`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 giorno fa" : `${days} giorni fa`;
}

function readReleaseMessage(manifest: unknown): string | null {
  if (!manifest || typeof manifest !== "object") return null;
  const m = manifest as Record<string, any>;
  const candidates = [
    m?.metadata?.message,
    m?.extra?.expoClient?.extra?.otaMessage,
    m?.extra?.message,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  return null;
}

export function extractOtaSnapshot(
  u: Partial<typeof Updates> = Updates,
  isDev: boolean = typeof __DEV__ !== "undefined" ? __DEV__ : false
): Pick<
  OtaStatus,
  | "enabled"
  | "isDev"
  | "channel"
  | "runtimeVersion"
  | "appVersion"
  | "updateId"
  | "createdAt"
  | "isEmbeddedLaunch"
  | "isEmergencyLaunch"
  | "emergencyReason"
  | "releaseMessage"
> {
  const manifest = u.manifest as Record<string, any> | undefined;
  const createdAt =
    parseDate(u.createdAt) ??
    parseDate(manifest?.createdAt) ??
    parseDate(manifest?.commitTime) ??
    null;

  const appVersion =
    (manifest?.extra?.expoClient?.version as string | undefined) ?? "1.0.0";

  return {
    enabled: Boolean(u.isEnabled),
    isDev,
    channel: u.channel || (isDev ? "development" : "production"),
    runtimeVersion: u.runtimeVersion || "1.0.0",
    appVersion,
    updateId: u.updateId || (u.isEmbeddedLaunch ? "embedded" : "locale"),
    createdAt,
    isEmbeddedLaunch: Boolean(u.isEmbeddedLaunch),
    isEmergencyLaunch: Boolean(u.isEmergencyLaunch),
    emergencyReason: u.emergencyLaunchReason || null,
    releaseMessage: readReleaseMessage(manifest),
  };
}

export function useOtaUpdates() {
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [checkResult, setCheckResult] = useState<OtaCheckResult>("idle");
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);

  const checkAndApplyOta = useCallback(async (): Promise<boolean> => {
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      setCheckResult("dev");
      setLastCheckedAt(new Date());
      setLastError("OTA non disponibile in sviluppo Metro (__DEV__). Usa la build TestFlight o production.");
      return false;
    }
    setChecking(true);
    setLastError(null);
    try {
      const res = await Updates.checkForUpdateAsync();
      setLastCheckedAt(new Date());
      setAvailable(res.isAvailable);
      if (!res.isAvailable) {
        setCheckResult("up-to-date");
        return false;
      }

      setCheckResult("available");
      setDownloading(true);
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
      return true;
    } catch (err: any) {
      setLastCheckedAt(new Date());
      setCheckResult("error");
      setLastError(err?.message || "Errore durante la verifica OTA");
      return false;
    } finally {
      setChecking(false);
      setDownloading(false);
    }
  }, []);

  const base = extractOtaSnapshot(Updates);
  const status: OtaStatus = {
    ...base,
    checking,
    available,
    downloading,
    checkResult,
    lastError,
    lastCheckedAt,
  };

  return { status, checkAndApplyOta };
}
