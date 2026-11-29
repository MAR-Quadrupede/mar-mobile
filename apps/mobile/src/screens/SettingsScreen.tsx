import React from "react";
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from "react-native";
import { X } from "lucide-react-native";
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
          <Text style={styles.headerTitle}>Impostazioni</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={16} color="#A1A1AA" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.rowCards}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Sessione</Text>
              <Text style={styles.rowText}>
                @{user?.username} ({isMockMode ? "Demo" : user?.isAdmin ? "Admin" : "Operatore"})
              </Text>
              <Text style={styles.subText}>
                {isRustCore ? "Rust Native (mar-core)" : "Expo JS Fallback"}
              </Text>
              <Text style={styles.subText} numberOfLines={1}>{profile.apiBaseUrl}</Text>
              <Text style={styles.subText} numberOfLines={1}>{profile.gatewayWsUrl}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Aggiornamenti OTA</Text>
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
    maxWidth: 580,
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
    gap: 5,
  },
  sectionTitle: { color: "#71717A", fontSize: 11, fontWeight: "600", marginBottom: 2 },
  rowText: { color: "#F4F4F5", fontSize: 12, fontWeight: "600" },
  subText: { color: "#71717A", fontSize: 11 },
  errorText: { color: "#EF4444", fontSize: 11, marginTop: 2 },
  otaBtn: {
    marginTop: 6,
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
