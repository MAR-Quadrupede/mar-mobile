import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Play, Radio } from "lucide-react-native";
import { DEFAULT_SERVER_PROFILES, type ServerProfile, type ServerProfileId } from "@/types/mar";

type Props = {
  profile: ServerProfile;
  loading: boolean;
  error: string | null;
  isRustCore: boolean;
  onSelectPreset: (id: ServerProfileId) => Promise<void>;
  onSelectCustom: (profile: ServerProfile) => Promise<void>;
  onConnect: () => Promise<void>;
  onSkipLogin: () => void;
};

export function LoginScreen({
  profile,
  loading,
  error,
  isRustCore,
  onSelectPreset,
  onSelectCustom,
  onConnect,
  onSkipLogin,
}: Props) {
  const insets = useSafeAreaInsets();
  const [customWs, setCustomWs] = useState(profile.gatewayWsUrl);
  const [customApi, setCustomApi] = useState(profile.apiBaseUrl);
  const [customVision, setCustomVision] = useState(profile.visionBaseUrl);

  const handleConnect = async () => {
    if (profile.id === "custom") {
      await onSelectCustom({
        ...profile,
        gatewayWsUrl: customWs.trim(),
        apiBaseUrl: customApi.trim(),
        visionBaseUrl: customVision.trim(),
      });
    }
    await onConnect();
  };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          paddingLeft: Math.max(24, insets.left),
          paddingRight: Math.max(24, insets.right),
        },
      ]}
    >
      <View style={styles.columns}>
        {/* Left: Brand & Demo */}
        <View style={styles.leftCol}>
          <Text style={styles.brand}>M.A.R.</Text>
          <Text style={styles.tagline}>
            Collega la Ground Station per vedere il rover e accedere ai comandi.
          </Text>

          <TouchableOpacity style={styles.demoBtn} onPress={onSkipLogin} activeOpacity={0.8}>
            <Play size={14} color="#0B0C0E" fill="#0B0C0E" />
            <Text style={styles.demoBtnText}>Avvia Demo Simulata</Text>
          </TouchableOpacity>
        </View>

        {/* Right: Ground Station Connection Card */}
        <View style={styles.rightCol}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Radio size={13} color="#A1A1AA" />
              <Text style={styles.sectionLabel}>Ground Station (RPi 4)</Text>
            </View>

            <View style={styles.presetRow}>
              {(Object.keys(DEFAULT_SERVER_PROFILES) as ServerProfileId[]).map((id) => {
                const active = profile.id === id;
                const label =
                  id === "field"
                    ? "Campo"
                    : id === "lab"
                      ? "Lab"
                      : id === "tailscale"
                        ? "Tailscale"
                        : "Custom";
                return (
                  <TouchableOpacity
                    key={id}
                    style={[styles.presetBtn, active && styles.presetBtnActive]}
                    onPress={() => onSelectPreset(id)}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.endpointBox}>
              <Text style={styles.endpointText} numberOfLines={1}>
                WS: {profile.gatewayWsUrl}
              </Text>
              <Text style={styles.endpointText} numberOfLines={1}>
                REST: {profile.apiBaseUrl}
              </Text>
              {profile.id === "tailscale" && (
                <Text style={styles.endpointHint}>
                  Telefono su Wi‑Fi casa + Tailscale ON (non serve l’hotspot GS)
                </Text>
              )}
              {profile.id === "field" && (
                <Text style={styles.endpointHint}>
                  Richiede Wi‑Fi MAR-GROUND-STATION (AP attivo solo senza cavo eth sulla GS)
                </Text>
              )}
            </View>

            {profile.id === "custom" && (
              <View style={styles.customStack}>
                <TextInput
                  style={styles.input}
                  value={customWs}
                  onChangeText={setCustomWs}
                  placeholder="WS URL (es. ws://192.168.42.1:8765)"
                  placeholderTextColor="#52525B"
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.input}
                  value={customApi}
                  onChangeText={setCustomApi}
                  placeholder="REST URL (es. http://192.168.42.1:8000)"
                  placeholderTextColor="#52525B"
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.input}
                  value={customVision}
                  onChangeText={setCustomVision}
                  placeholder="Vision base (es. http://100.72.15.72:30080)"
                  placeholderTextColor="#52525B"
                  autoCapitalize="none"
                />
              </View>
            )}

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity style={styles.connectBtn} onPress={handleConnect} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#0B0C0E" />
              ) : (
                <Text style={styles.connectBtnText}>Connetti alla Ground Station</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#0B0C0E",
    justifyContent: "center",
    paddingVertical: 16,
  },
  columns: {
    flexDirection: "row",
    gap: 28,
    alignItems: "center",
    maxWidth: 820,
    width: "100%",
    alignSelf: "center",
  },
  leftCol: { flex: 0.9, gap: 8 },
  rightCol: { flex: 1.1 },
  brand: { color: "#F4F4F5", fontSize: 28, fontWeight: "800", letterSpacing: 1 },
  tagline: { color: "#A1A1AA", fontSize: 13, lineHeight: 18 },
  metaText: { color: "#52525B", fontSize: 11, fontWeight: "600", marginBottom: 8 },
  demoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#27272A",
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 9,
    alignSelf: "flex-start",
  },
  demoBtnText: { color: "#F4F4F5", fontSize: 13, fontWeight: "700" },
  card: {
    backgroundColor: "#14161A",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 10,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionLabel: { color: "#A1A1AA", fontSize: 11, fontWeight: "700" },
  presetRow: { flexDirection: "row", backgroundColor: "#0B0C0E", borderRadius: 8, padding: 3, gap: 3 },
  presetBtn: { flex: 1, paddingVertical: 7, borderRadius: 6, alignItems: "center" },
  presetBtnActive: { backgroundColor: "#27272A" },
  presetText: { color: "#71717A", fontSize: 11, fontWeight: "600" },
  presetTextActive: { color: "#F4F4F5" },
  endpointBox: {
    backgroundColor: "#0B0C0E",
    borderRadius: 8,
    padding: 10,
    gap: 3,
  },
  endpointText: { color: "#A1A1AA", fontSize: 11, fontVariant: ["tabular-nums"] },
  endpointHint: { color: "#71717A", fontSize: 10, marginTop: 4, lineHeight: 14 },
  customStack: { gap: 6 },
  input: {
    backgroundColor: "#0B0C0E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: "#F4F4F5",
    fontSize: 12,
  },
  errorText: { color: "#EF4444", fontSize: 11 },
  connectBtn: {
    marginTop: 2,
    backgroundColor: "#F4F4F5",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  connectBtnText: { color: "#0B0C0E", fontWeight: "700", fontSize: 13 },
});
