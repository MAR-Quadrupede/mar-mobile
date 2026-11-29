import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { useOtaUpdates } from "@/hooks/useOtaUpdates";
import type { AuthUser, ServerProfile } from "@/types/mar";

type Props = {
  user: AuthUser | null;
  profile: ServerProfile;
  isRustCore: boolean;
  onLogout: () => Promise<void>;
};

export function SettingsScreen({ user, profile, isRustCore, onLogout }: Props) {
  const { status, checkAndApplyOta } = useOtaUpdates();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>SESSIONE & PROFILO</Text>
        <Text style={styles.rowText}>Utente: @{user?.username} ({user?.isAdmin ? "ADMIN" : "OPERATOR"})</Text>
        <Text style={styles.rowText}>Core Engine: {isRustCore ? "Rust Native (mar-core)" : "TS Fallback"}</Text>
        <Text style={styles.rowText}>Profilo: {profile.label}</Text>
        <Text style={styles.subText}>API: {profile.apiBaseUrl}</Text>
        <Text style={styles.subText}>WS: {profile.gatewayWsUrl}</Text>
        <Text style={styles.subText}>Vision: {profile.visionBaseUrl}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>AGGIORNAMENTI OTA (EAS UPDATE)</Text>
        <Text style={styles.rowText}>Canale: {status.channel}</Text>
        <Text style={styles.rowText}>Runtime Version: {status.runtimeVersion}</Text>
        <Text style={styles.subText}>Update ID: {status.updateId}</Text>
        {status.lastError && <Text style={styles.errorText}>{status.lastError}</Text>}

        <TouchableOpacity
          style={styles.otaBtn}
          onPress={checkAndApplyOta}
          disabled={status.checking || status.downloading}
        >
          {status.checking || status.downloading ? (
            <ActivityIndicator color="#090d16" />
          ) : (
            <Text style={styles.otaBtnText}>VERIFICA AGGIORNAMENTO OTA</Text>
          )}
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={styles.logoutText}>DISCONNETTI</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 12, gap: 12, backgroundColor: "#090d16" },
  card: {
    backgroundColor: "#111827",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#1f2937",
    gap: 6,
  },
  sectionTitle: { color: "#9ca3af", fontSize: 11, fontWeight: "700", letterSpacing: 0.8, marginBottom: 4 },
  rowText: { color: "#f9fafb", fontSize: 13, fontWeight: "600" },
  subText: { color: "#9ca3af", fontSize: 11 },
  errorText: { color: "#f87171", fontSize: 12, marginTop: 4 },
  otaBtn: {
    marginTop: 8,
    backgroundColor: "#38bdf8",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
  },
  otaBtnText: { color: "#090d16", fontSize: 12, fontWeight: "800" },
  logoutBtn: {
    backgroundColor: "#7f1d1d",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
  },
  logoutText: { color: "#fef2f2", fontSize: 13, fontWeight: "800" },
});
