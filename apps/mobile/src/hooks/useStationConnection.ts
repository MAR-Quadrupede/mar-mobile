import { useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { marBridge } from "@/services/marBridge";
import { discoverStation, probeStation } from "@/services/stationDiscovery";
import { DEFAULT_SERVER_PROFILES, type ServerProfile, type ServerProfileId } from "@/types/mar";

const KEY = "mar_gs_profile";
const OPERATOR = "mar_gs_operator";
const protectedStorage = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const stationIdentity = (profile: ServerProfile) => [profile.apiBaseUrl, profile.gatewayWsUrl].join("|");
export function useStationConnection() {
  const [profile, setProfile] = useState(DEFAULT_SERVER_PROFILES.field);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setError] = useState<string | null>(null);
  const attempt = useRef<AbortController | null>(null);

  async function connectGroundStation(next?: ServerProfile, operatorKey = "", saved = profile) {
    attempt.current?.abort();
    const controller = new AbortController();
    attempt.current = controller;
    setLoading(true);
    setError(null);
    try {
      const station = next ? (await probeStation(next, controller.signal) ? next : null)
        : await discoverStation(saved, controller.signal, true);
      if (controller.signal.aborted) return;
      if (!station) throw new Error("Ground Station non raggiungibile via HTTPS. Verifica rete, permesso Rete locale e certificato.");
      setProfile(station);
      const identity = stationIdentity(station);
      const entry = await SecureStore.getItemAsync(OPERATOR, protectedStorage).catch(() => null);
      const prefix = `${identity}\n`;
      const key = operatorKey.trim() || (entry?.startsWith(prefix) ? entry.slice(prefix.length) : "");
      if (!key && !next) return;
      await marBridge.authenticateOperator(station, key, controller.signal);
      if (controller.signal.aborted) return;
      if (entry !== prefix + key) await SecureStore.setItemAsync(OPERATOR, prefix + key, protectedStorage);
      await SecureStore.setItemAsync(KEY, JSON.stringify(station));
      if (controller.signal.aborted) return;
      setConnected(true);
    } catch (error) {
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Connessione non riuscita.");
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }

  useEffect(() => {
    let alive = true;
    void SecureStore.getItemAsync(KEY).catch(() => null).then((value) => {
      if (!alive) return;
      let saved = DEFAULT_SERVER_PROFILES.field;
      try {
        const stored = value ? JSON.parse(value) as ServerProfile : null;
        if (stored?.id === "custom" && typeof stored.apiBaseUrl === "string" &&
            typeof stored.gatewayWsUrl === "string" && typeof stored.visionBaseUrl === "string") saved = stored;
        else if (stored && Object.prototype.hasOwnProperty.call(DEFAULT_SERVER_PROFILES, stored.id)) saved = DEFAULT_SERVER_PROFILES[stored.id];
      } catch {}
      setProfile(saved);
      void connectGroundStation(undefined, "", saved);
    });
    return () => { alive = false; attempt.current?.abort(); };
  }, []);

  const selectPresetProfile = async (id: ServerProfileId) => {
    setError(null);
    setProfile(DEFAULT_SERVER_PROFILES[id]);
  };
  return { profile, connected, loading, authError, connectGroundStation, selectPresetProfile,
    logout: async () => {
      marBridge.clearOperator();
      setConnected(false);
      try { await SecureStore.deleteItemAsync(OPERATOR, protectedStorage); }
      catch { setError("Impossibile rimuovere la chiave dal portachiavi. Riprova."); }
    } };
}
