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
import { Play } from "lucide-react-native";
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
            Controller mobile per il quadrupede autonomo M.A.R.
          </Text>
          <Text style={styles.metaText}>
            {isRustCore ? "Rust Native Core" : "Expo JS"} · EAS OTA
          </Text>

          <TouchableOpacity style={styles.demoBtn} onPress={onSkipLogin} activeOpacity={0.8}>
            <Play size={14} color="#0B0C0E" fill="#0B0C0E" />
            <Text style={styles.demoBtnText}>Avvia Demo Simulata</Text>
          </TouchableOpacity>
        </View>

        {/* Right: Auth Card */}
        <View style={styles.rightCol}>
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Server</Text>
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
                      {id === "production" ? "Cloud" : id === "tailscale" ? "Tailscale" : "Custom"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.endpointHint} numberOfLines={1}>
              {profile.apiBaseUrl}
            </Text>

            {profile.id === "custom" && (
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={customApi}
                  onChangeText={setCustomApi}
                  placeholder="API URL"
                  placeholderTextColor="#52525B"
                  autoCapitalize="none"
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={customWs}
                  onChangeText={setCustomWs}
                  placeholder="WS URL"
                  placeholderTextColor="#52525B"
                  autoCapitalize="none"
                />
              </View>
            )}

            <View style={styles.rowGap}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={username}
                onChangeText={setUsername}
                placeholder="Username"
                placeholderTextColor="#52525B"
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor="#52525B"
                secureTextEntry
              />
            </View>

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#0B0C0E" />
              ) : (
                <Text style={styles.loginBtnText}>Accedi</Text>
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
    backgroundColor: "#F4F4F5",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 9,
    alignSelf: "flex-start",
  },
  demoBtnText: { color: "#0B0C0E", fontSize: 13, fontWeight: "700" },
  card: {
    backgroundColor: "#14161A",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    gap: 10,
  },
  sectionLabel: { color: "#71717A", fontSize: 11, fontWeight: "600" },
  presetRow: { flexDirection: "row", backgroundColor: "#0B0C0E", borderRadius: 8, padding: 3, gap: 3 },
  presetBtn: { flex: 1, paddingVertical: 6, borderRadius: 6, alignItems: "center" },
  presetBtnActive: { backgroundColor: "#27272A" },
  presetText: { color: "#71717A", fontSize: 11, fontWeight: "600" },
  presetTextActive: { color: "#F4F4F5" },
  endpointHint: { color: "#52525B", fontSize: 11 },
  rowGap: { flexDirection: "row", gap: 8 },
  input: {
    backgroundColor: "#0B0C0E",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    color: "#F4F4F5",
    fontSize: 13,
  },
  errorText: { color: "#EF4444", fontSize: 11 },
  loginBtn: {
    marginTop: 2,
    backgroundColor: "#27272A",
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
  },
  loginBtnText: { color: "#F4F4F5", fontWeight: "700", fontSize: 13 },
});
