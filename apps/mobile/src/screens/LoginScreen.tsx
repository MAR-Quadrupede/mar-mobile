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
import { DEFAULT_SERVER_PROFILES, type ServerProfile, type ServerProfileId } from "@/types/mar";

type Props = {
  profile: ServerProfile;
  loading: boolean;
  error: string | null;
  isRustCore: boolean;
  onSelectPreset: (id: ServerProfileId) => Promise<void>;
  onSelectCustom: (profile: ServerProfile) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
};

export function LoginScreen({
  profile,
  loading,
  error,
  isRustCore,
  onSelectPreset,
  onSelectCustom,
  onLogin,
}: Props) {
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
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.brand}>M.A.R. MOBILE CONSOLE</Text>
      <Text style={styles.subtitle}>
        Core: {isRustCore ? "Rust Native (UniFFI)" : "TS Fallback"} · EAS OTA Ready
      </Text>

      <View style={styles.card}>
        <Text style={styles.sectionLabel}>PROFILO CONNESSIONE</Text>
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
        <Text style={styles.endpointHint}>{profile.apiBaseUrl}</Text>

        {profile.id === "custom" && (
          <View style={{ gap: 8, marginTop: 8 }}>
            <TextInput
              style={styles.input}
              value={customApi}
              onChangeText={setCustomApi}
              placeholder="API Base URL (es. http://192.168.1.50:3000)"
              placeholderTextColor="#6b7280"
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              value={customWs}
              onChangeText={setCustomWs}
              placeholder="Gateway WS URL (es. ws://192.168.1.50:30765)"
              placeholderTextColor="#6b7280"
              autoCapitalize="none"
            />
          </View>
        )}

        <Text style={[styles.sectionLabel, { marginTop: 16 }]}>CREDENZIALI OPERATORE</Text>
        <TextInput
          style={styles.input}
          value={username}
          onChangeText={setUsername}
          placeholder="Username"
          placeholderTextColor="#6b7280"
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#6b7280"
          secureTextEntry
        />

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#090d16" />
          ) : (
            <Text style={styles.loginBtnText}>ACCEDI AL ROVER</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#090d16",
    justifyContent: "center",
    padding: 20,
  },
  brand: { color: "#f9fafb", fontSize: 22, fontWeight: "800", textAlign: "center", letterSpacing: 2 },
  subtitle: { color: "#34d399", fontSize: 11, textAlign: "center", marginTop: 4, marginBottom: 24 },
  card: {
    backgroundColor: "#111827",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#1f2937",
    gap: 10,
  },
  sectionLabel: { color: "#9ca3af", fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  presetRow: { flexDirection: "row", gap: 8 },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#1f2937",
    alignItems: "center",
  },
  presetBtnActive: { backgroundColor: "#065f46", borderWidth: 1, borderColor: "#10b981" },
  presetText: { color: "#9ca3af", fontSize: 11, fontWeight: "700" },
  presetTextActive: { color: "#ecfdf5" },
  endpointHint: { color: "#6b7280", fontSize: 11 },
  input: {
    backgroundColor: "#090d16",
    borderWidth: 1,
    borderColor: "#374151",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#f9fafb",
    fontSize: 14,
  },
  errorText: { color: "#f87171", fontSize: 12 },
  loginBtn: {
    marginTop: 8,
    backgroundColor: "#10b981",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
  },
  loginBtnText: { color: "#090d16", fontWeight: "800", fontSize: 14, letterSpacing: 1 },
});
