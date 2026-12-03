import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { X } from "lucide-react-native";
import { useOtaUpdates } from "@/hooks/useOtaUpdates";
import type { CoreSnapshot, ServerProfile, TransportMode } from "@/types/mar";

type Props = {
  profile: ServerProfile;
  snapshot: CoreSnapshot;
  isRustCore: boolean;
  isMockMode: boolean;
  onSetTransportMode: (mode: TransportMode) => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
};

export function SettingsModal({
  profile,
  snapshot,
  isRustCore,
  isMockMode,
  onSetTransportMode,
  onLogout,
  onClose,
}: Props) {
  const { status, checkAndApplyOta } = useOtaUpdates();

  return (
    <View style={styles.backdrop}>
      <View style={styles.modal}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Impostazioni Ground Station</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={16} color="#A1A1AA" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.rowCards}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Trasporto Rover</Text>
              <Text style={styles.rowText}>
                Attivo: {snapshot.activeTransport} ({isMockMode ? "Demo" : profile.label})
              </Text>
              <View style={styles.segRow}>
                {(
                  [
                    { id: "AUTO", label: "Auto" },
                    { id: "FORCE_LORA", label: "LoRa" },
                    { id: "FORCE_IP", label: "IP" },
                  ] as const
                ).map((opt) => {
                  const active = snapshot.transportMode === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.segBtn, active && styles.segActive]}
                      onPress={() => onSetTransportMode(opt.id)}
                    >
                      <Text style={[styles.segText, active && styles.segTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.subText} numberOfLines={1}>
                WS: {profile.gatewayWsUrl}
              </Text>
              <Text style={styles.subText} numberOfLines={1}>
                REST: {profile.apiBaseUrl}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Aggiornamenti OTA</Text>
              <Text style={styles.rowText}>
                {isRustCore ? "Rust Native (mar-core)" : "Expo JS Fallback"}
              </Text>
              <Text style={styles.subText}>
                Canale: {status.channel} · Runtime: {status.runtimeVersion}
              </Text>
              {status.lastError && <Text style={styles.errorText}>{status.lastError}</Text>}

              <TouchableOpacity
                style={styles.otaBtn}
                onPress={checkAndApplyOta}
                disabled={status.checking || status.downloading}
              >
                {status.checking || status.downloading ? (
                  <ActivityIndicator color="#0B0C0E" size="small" />
                ) : (
                  <Text style={styles.otaBtnText}>Verifica Aggiornamenti</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
            <Text style={styles.logoutText}>Disconnetti</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    zIndex: 60,
  },
  modal: {
    width: "100%",
    maxWidth: 600,
    maxHeight: "90%",
    backgroundColor: "#14161A",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.09)",
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.06)",
  },
  headerTitle: { color: "#F4F4F5", fontSize: 13, fontWeight: "700" },
  closeBtn: { padding: 4 },
  scroll: { padding: 14, gap: 12 },
  rowCards: { flexDirection: "row", gap: 12 },
  card: {
    flex: 1,
    backgroundColor: "#0B0C0E",
    borderRadius: 8,
    padding: 12,
    gap: 6,
  },
  sectionTitle: { color: "#71717A", fontSize: 11, fontWeight: "600" },
  rowText: { color: "#F4F4F5", fontSize: 12, fontWeight: "600" },
  subText: { color: "#71717A", fontSize: 10 },
  segRow: {
    flexDirection: "row",
    backgroundColor: "#14161A",
    borderRadius: 7,
    padding: 2,
    gap: 2,
    marginVertical: 2,
  },
  segBtn: { flex: 1, paddingVertical: 5, borderRadius: 5, alignItems: "center" },
  segActive: { backgroundColor: "#F4F4F5" },
  segText: { color: "#A1A1AA", fontSize: 10, fontWeight: "600" },
  segTextActive: { color: "#0B0C0E", fontWeight: "700" },
  errorText: { color: "#EF4444", fontSize: 10 },
  otaBtn: {
    marginTop: 4,
    backgroundColor: "#F4F4F5",
    borderRadius: 7,
    paddingVertical: 8,
    alignItems: "center",
  },
  otaBtnText: { color: "#0B0C0E", fontSize: 11, fontWeight: "700" },
  logoutBtn: {
    backgroundColor: "#27272A",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
  },
  logoutText: { color: "#EF4444", fontSize: 12, fontWeight: "700" },
});
