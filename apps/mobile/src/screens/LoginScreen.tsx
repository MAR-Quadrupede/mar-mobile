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
import { Cpu, Radio, ShieldCheck, Zap } from "lucide-react-native";
import { DEFAULT_SERVER_PROFILES, type ServerProfile, type ServerProfileId } from "@/types/mar";

type Props = {
  profile: ServerProfile;
  loading: boolean;
  error: string | null;
  isRustCore: boolean;
  onSelectPreset: (id: ServerProfileId) => Promise<void>;
  onSelectCustom: (profile: ServerProfile) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
  onSkipLogin: () => void;
};

export function LoginScreen({
  profile,
  loading,
  error,
  isRustCore,
  onSelectPreset,
  onSelectCustom,
  onLogin,
  onSkipLogin,
}: Props) {
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [customApi, setCustomApi] = useState(profile.apiBaseUrl);
  const [customWs, setCustomWs] = useState(profile.gatewayWsUrl);

  const handleLogin = async () => {
    if (!username.trim() || !password) return;
    if (profile.id === "custom") {
      await onSelectCustom({
        ...profile,
        apiBaseUrl: customApi.trim(),
        gatewayWsUrl: customWs.trim(),
      });
    }
    await onLogin(username, password).catch(() => {});
  };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          paddingLeft: Math.max(20, insets.left),
          paddingRight: Math.max(20, insets.right),
        },
      ]}
    >
      <View style={styles.columns}>
        {/* Left Column: Brand + Simulation Quick Access */}
        <View style={styles.leftCol}>
          <View style={styles.brandRow}>
            <View style={styles.logoDot} />
            <Text style={styles.brand}>M.A.R. CONSOLE</Text>
          </View>
          <Text style={styles.tagline}>
            Teleoperazione FPV & Supervisione Autonoma Quadrupede
          </Text>

          <View style={styles.chipRow}>
            <View style={styles.chip}>
              <Cpu size={12} color="#34d399" />
              <Text style={styles.chipText}>
                {isRustCore ? "Rust Native Core" : "Expo JS Engine"}
              </Text>
            </View>
            <View style={styles.chip}>
              <Radio size={12} color="#38bdf8" />
              <Text style={styles.chipText}>EAS OTA Ready</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.mockCard} onPress={onSkipLogin} activeOpacity={0.82}>
            <View style={styles.mockTop}>
              <View style={styles.mockPill}>
                <Zap size={11} color="#090d16" />
                <Text style={styles.mockPillText}>DEMO INTERATTIVA</Text>
              </View>
              <Text style={styles.mockGo}>AVVIA →</Text>
            </View>
            <Text style={styles.mockTitle}>Salta Login & Simula Rover</Text>
            <Text style={styles.mockDesc}>
              Testa subito il Cockpit FPV orizzontale, il radar LiDAR 360°, le andature e l'E-STOP senza server collegato.
            </Text>
          </TouchableOpacity>
        </View>

        {/* Right Column: Real Rover Authentication */}
        <View style={styles.rightCol}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <ShieldCheck size={14} color="#9ca3af" />
              <Text style={styles.sectionLabel}>CONNESSIONE ROVER REALE</Text>
            </View>

            <View style={styles.presetRow}>
              {(Object.keys(DEFAULT_SERVER_PROFILES) as ServerProfileId[]).map((id) => {
                const active = profile.id === id;
                return (
                  <TouchableOpacity
                    key={id}
                    style={[styles.presetBtn, active && styles.presetBtnActive]}
                    onPress={() => onSelectPreset(id)}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {id.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.endpointHint} numberOfLines={1}>
              {profile.apiBaseUrl}
            </Text>

            {profile.id === "custom" && (
              <View style={styles.customRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={customApi}
                  onChangeText={setCustomApi}
                  placeholder="API URL"
                  placeholderTextColor="#6b7280"
                  autoCapitalize="none"
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={customWs}
                  onChangeText={setCustomWs}
                  placeholder="WS URL"
                  placeholderTextColor="#6b7280"
                  autoCapitalize="none"
                />
              </View>
            )}

            <View style={styles.credRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={username}
                onChangeText={setUsername}
                placeholder="Username"
                placeholderTextColor="#6b7280"
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor="#6b7280"
                secureTextEntry
              />
            </View>

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.loginBtnText}>CONNETTI AL ROVER</Text>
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
    backgroundColor: "#060911",
    justifyContent: "center",
    paddingVertical: 16,
  },
  columns: {
    flexDirection: "row",
    gap: 18,
    alignItems: "center",
    maxWidth: 880,
    width: "100%",
    alignSelf: "center",
  },
  leftCol: {
    flex: 1,
    gap: 10,
  },
  rightCol: {
    flex: 1.1,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  logoDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#10b981" },
  brand: { color: "#f8fafc", fontSize: 22, fontWeight: "900", letterSpacing: 1.5 },
  tagline: { color: "#94a3b8", fontSize: 12, lineHeight: 16 },
  chipRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0f172a",
    borderWidth: 1,
    borderColor: "#1e293b",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  chipText: { color: "#cbd5e1", fontSize: 10, fontWeight: "700" },
  mockCard: {
    marginTop: 6,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1.5,
    borderColor: "#10b981",
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  mockTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  mockPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#10b981",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  mockPillText: { color: "#060911", fontSize: 9, fontWeight: "900" },
  mockGo: { color: "#34d399", fontSize: 11, fontWeight: "800" },
  mockTitle: { color: "#f8fafc", fontSize: 14, fontWeight: "800", marginTop: 2 },
  mockDesc: { color: "#94a3b8", fontSize: 11, lineHeight: 15 },
  card: {
    backgroundColor: "#0f172a",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#1e293b",
    gap: 9,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionLabel: { color: "#94a3b8", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  presetRow: { flexDirection: "row", gap: 6 },
  presetBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 7,
    backgroundColor: "#1e293b",
    alignItems: "center",
  },
  presetBtnActive: { backgroundColor: "#065f46", borderWidth: 1, borderColor: "#10b981" },
  presetText: { color: "#94a3b8", fontSize: 10, fontWeight: "800" },
  presetTextActive: { color: "#ecfdf5" },
  endpointHint: { color: "#64748b", fontSize: 10 },
  customRow: { flexDirection: "row", gap: 8 },
  credRow: { flexDirection: "row", gap: 8 },
  input: {
    backgroundColor: "#060911",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: "#f8fafc",
    fontSize: 13,
  },
  errorText: { color: "#f87171", fontSize: 11 },
  loginBtn: {
    marginTop: 2,
    backgroundColor: "#2563eb",
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: "center",
  },
  loginBtnText: { color: "#ffffff", fontWeight: "800", fontSize: 12, letterSpacing: 0.8 },
});
