import { useCallback, useState } from "react";
import * as Updates from "expo-updates";

export type OtaStatus = {
  checking: boolean;
  available: boolean;
  downloading: boolean;
  lastError: string | null;
  channel: string;
  runtimeVersion: string;
  updateId: string;
};

export function useOtaUpdates() {
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);

  const checkAndApplyOta = useCallback(async (): Promise<boolean> => {
    if (__DEV__) {
      setLastError("OTA disabilitato in modalità Metro dev (__DEV__). Usa una build preview/production.");
      return false;
    }
    setChecking(true);
    setLastError(null);
    try {
      const res = await Updates.checkForUpdateAsync();
      setAvailable(res.isAvailable);
      if (!res.isAvailable) return false;

      setDownloading(true);
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
      return true;
    } catch (err: any) {
      setLastError(err?.message || "Errore verifica aggiornamento OTA");
      return false;
    } finally {
      setChecking(false);
      setDownloading(false);
    }
  }, []);

  const status: OtaStatus = {
    checking,
    available,
    downloading,
    lastError,
    channel: Updates.channel || "development",
    runtimeVersion: Updates.runtimeVersion || "1.0.0",
    updateId: Updates.updateId || "embedded",
  };

  return { status, checkAndApplyOta };
}
