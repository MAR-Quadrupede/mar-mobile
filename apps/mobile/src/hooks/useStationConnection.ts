import { useEffect, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { AppState } from "react-native";
import { marBridge } from "@/services/marBridge";
import { discoverStation, probeStation } from "@/services/stationDiscovery";
import { InvalidOperatorKeyError } from "@/services/operatorSession";
import { stationIdentity, storedStationProfile } from "@/services/stationProfile";
import { DEFAULT_SERVER_PROFILES, type ServerProfile } from "@/types/mar";

const KEY = "mar_gs_profile";
const OPERATOR = "mar_gs_operator";
const protectedStorage = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
export function useStationConnection() {
  const [profile, setProfile] = useState(DEFAULT_SERVER_PROFILES.field);
  const [detected, setDetected] = useState<ServerProfile | null>(null);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setError] = useState<string | null>(null);
  const attempt = useRef<AbortController | null>(null);
  const rejected = useRef<string | null>(null);

  async function connectGroundStation(next?: ServerProfile, operatorKey = "", saved = profile, quiet = false) {
    if (quiet && attempt.current) return;
    attempt.current?.abort();
    const controller = new AbortController();
    attempt.current = controller;
    if (!quiet) { setLoading(true); setError(null); }
    try {
      const station = next ? (await probeStation(next, controller.signal) ? next : null)
        : await discoverStation(saved, controller.signal, true);
      if (controller.signal.aborted) return;
      if (!station) {
        if (!next || detected?.apiBaseUrl === next.apiBaseUrl) setDetected(null);
        if (next) throw new Error("Ground Station non raggiungibile. Verifica rete, permesso Rete locale e certificato.");
        return;
      }
      setDetected(station);
      const identity = stationIdentity(station);
      const entry = await SecureStore.getItemAsync(OPERATOR, protectedStorage).catch(() => null);
      const prefix = `${identity}\n`;
      const key = operatorKey.trim() || (entry?.startsWith(prefix) ? entry.slice(prefix.length) : "");
      if (controller.signal.aborted || (!key && !next) || (!operatorKey && rejected.current === identity)) return;
      try { await marBridge.authenticateOperator(station, key, controller.signal); }
      catch (error) {
        if (!controller.signal.aborted && error instanceof InvalidOperatorKeyError && !operatorKey) rejected.current = identity;
        throw error;
      }
      if (controller.signal.aborted) return;
      if (entry !== prefix + key) await SecureStore.setItemAsync(OPERATOR, prefix + key, protectedStorage);
      await SecureStore.setItemAsync(KEY, JSON.stringify(station));
      if (controller.signal.aborted) return;
      rejected.current = null;
      setProfile(station);
      setError(null);
      setConnected(true);
    } catch (error) {
      if (!controller.signal.aborted && (!quiet || error instanceof InvalidOperatorKeyError)) {
        setError(error instanceof Error ? error.message : "Connessione non riuscita.");
      }
    } finally {
      if (attempt.current === controller) {
        attempt.current = null;
        if (!quiet) setLoading(false);
      }
    }
  }

  useEffect(() => {
    let alive = true;
    void SecureStore.getItemAsync(KEY).catch(() => null).then((value) => {
      if (!alive) return;
      const saved = storedStationProfile(value);
      setProfile(saved);
      void connectGroundStation(undefined, "", saved);
    });
    return () => { alive = false; attempt.current?.abort(); };
  }, []);

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      setForeground(state === 'active');
      if (state === 'active' && !connected && !loading) void connectGroundStation(undefined, '', profile, true);
    });
    return () => listener.remove();
  }, [connected, loading, profile]);

  useEffect(() => {
    if (connected || loading || !foreground) return;
    const search = () => void connectGroundStation(undefined, '', profile, true);
    const timer = setInterval(search, 6000);
    return () => clearInterval(timer);
  }, [connected, loading, foreground, profile]);

  return { profile, detected, connected, loading, authError, connectGroundStation,
    logout: async () => {
      marBridge.clearOperator();
      rejected.current = stationIdentity(profile);
      try { await SecureStore.deleteItemAsync(OPERATOR, protectedStorage); }
      catch { setError("Impossibile rimuovere la chiave dal portachiavi. Riprova."); }
      finally { setConnected(false); }
    } };
}
