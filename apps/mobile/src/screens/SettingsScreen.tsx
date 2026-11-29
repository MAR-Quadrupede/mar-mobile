import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { X, Settings, RefreshCw, LogOut } from "lucide-react-native";
import { useOtaUpdates } from "@/hooks/useOtaUpdates";
import type { AuthUser, ServerProfile } from "@/types/mar";

type Props = {
  user: AuthUser | null;
  profile: ServerProfile;
  isRustCore: boolean;
  isMockMode: boolean;
  onLogout: () => Promise<void>;
  onClose: () => void;
};

export function SettingsModal({ user, profile, isRustCore, isMockMode, onLogout, onClose }: Props) {
  const { status, checkAndApplyOta } = useOtaUpdates();

  return (
    <View style={styles.backdrop}>
      <View style={styles.modal}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Settings size={15} color="#34d399" />
            <Text style={styles.headerTitle}>IMPOSTAZIONI & OTA</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={16} color="#e2e8f0" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.rowCards}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>SESSIONE</Text>
              <Text style={styles.rowText}>
                @{user?.username} ({isMockMode ? "DEMO" : user?.isAdmin ? "ADMIN" : "OPERATOR"})
              </Text>
              <Text style={styles.subText}>
                Engine: {isRustCore ? "Rust Native (mar-core)" : "Expo JS Fallback"}
              </Text>
              <Text style={styles.subText}>Profilo: {profile.label}</Text>
              <Text style={styles.subText} numberOfLines={1}>API: {profile.apiBaseUrl}</Text>
              <Text style={styles.subText} numberOfLines={1}>WS: {profile.gatewayWsUrl}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>EAS UPDATE (OTA)</Text>
              <Text style={styles.rowText}>Canale: {status.channel}</Text>
              <Text style={styles.subText}>Runtime: {status.runtimeVersion}</Text>
              <Text style={styles.subText} numberOfLines={1}>ID: {status.updateId}</Text>
              {status.lastError && <Text style={styles.errorText}>{status.lastError}</Text>}

              <TouchableOpacity
                style={styles.otaBtn}
                onPress={checkAndApplyOta}
                disabled={status.checking || status.downloading}
              >
                {status.checking || status.downloading ? (
                  <ActivityIndicator color="#060911" size="small" />
                ) : (
                  <View style={styles.btnInner}>
                    <RefreshCw size={12} color="#060911" />
                    <Text style={styles.otaBtnText}>VERIFICA OTA</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
            <View style={styles.btnInner}>
              <LogOut size={13} color="#fef2f2" />
              <Text style={styles.logoutText}>ESCI / CAMBIA CONNESSIONE</Text>
            </View>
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
    backgroundColor: "rgba(2, 6, 14, 0.72)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    zIndex: 60,
  },
  modal: {
    width: "100%",
    maxWidth: 620,
    maxHeight: "90%",
    backgroundColor: "#0f172a",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.08)",
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  headerTitle: { color: "#f8fafc", fontSize: 12, fontWeight: "800", letterSpacing: 1 },
  closeBtn: { padding: 5, borderRadius: 6, backgroundColor: "rgba(255, 255, 255, 0.08)" },
  scroll: { padding: 14, gap: 12 },
  rowCards: { flexDirection: "row", gap: 12 },
  card: {
    flex: 1,
    backgroundColor: "#060911",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1e293b",
    gap: 5,
  },
  sectionTitle: { color: "#94a3b8", fontSize: 10, fontWeight: "800", letterSpacing: 0.8, marginBottom: 2 },
  rowText: { color: "#f8fafc", fontSize: 12, fontWeight: "700" },
  subText: { color: "#94a3b8", fontSize: 10 },
  errorText: { color: "#f87171", fontSize: 10, marginTop: 2 },
  otaBtn: {
    marginTop: 6,
    backgroundColor: "#38bdf8",
    borderRadius: 7,
    paddingVertical: 8,
    alignItems: "center",
  },
  otaBtnText: { color: "#060911", fontSize: 11, fontWeight: "800" },
  btnInner: { flexDirection: "row", alignItems: "center", gap: 6 },
  logoutBtn: {
    backgroundColor: "#7f1d1d",
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: "center",
  },
  logoutText: { color: "#fef2f2", fontSize: 11, fontWeight: "800", letterSpacing: 0.6 },
});
