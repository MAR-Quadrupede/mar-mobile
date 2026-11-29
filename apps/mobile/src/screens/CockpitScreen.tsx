import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Image, ScrollView, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { marBridge } from "@/services/marBridge";
import { LidarRadar } from "@/components/LidarRadar";
import { riskColor, type ControlLockState, type CoreSnapshot, type ServerProfile } from "@/types/mar";

type Props = {
  snapshot: CoreSnapshot;
  lock: ControlLockState | null;
  frames: { left?: string; right?: string };
  profile: ServerProfile;
  onAcquireLock: () => Promise<void>;
  onReleaseLock: () => Promise<void>;
  onSendCommand: (cmd: string, speed?: number) => Promise<void>;
  onEstop: () => Promise<void>;
};

export function CockpitScreen({
  snapshot,
  lock,
  frames,
  profile,
  onAcquireLock,
  onReleaseLock,
  onSendCommand,
  onEstop,
}: Props) {
  const [gait, setGait] = useState("TROT");
  const [speed, setSpeed] = useState(50);
  const [camSide, setCamSide] = useState<"left" | "right">("left");

  const canControl = Boolean(lock?.isHeldByCaller);

  useEffect(() => {
    const url = `${profile.visionBaseUrl}/stream_${camSide}.mjpg`;
    marBridge.startVideoStream(camSide, url).catch(() => {});
    return () => {
      marBridge.stopVideoStream(camSide).catch(() => {});
    };
  }, [camSide, profile.visionBaseUrl]);

  const triggerMotion = async (cmd: string) => {
    if (!canControl) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await onSendCommand(cmd, speed);
  };

  const triggerEstop = async () => {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    await onEstop();
  };

  const activeFrame = camSide === "left" ? frames.left : frames.right;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Status & Control Lock Bar */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.badgeLive}>
            LINK: {snapshot.link.toUpperCase()} · FSM: {snapshot.telemetry.fsmState}
          </Text>
          <Text style={styles.battText}>
            {snapshot.telemetry.batteryPercent}% ({snapshot.telemetry.batteryVoltage.toFixed(1)}V)
          </Text>
        </View>

        <View style={[styles.rowBetween, { marginTop: 10 }]}>
          <Text style={styles.lockLabel}>
            {canControl
              ? `PILOTA ATTIVO (${lock?.expiresInSeconds ?? 0}s)`
              : lock?.holderUsername
                ? `In uso da @${lock.holderUsername}`
                : "Sola lettura"}
          </Text>
          <TouchableOpacity
            style={[styles.lockBtn, canControl ? styles.lockRelease : styles.lockAcquire]}
            onPress={canControl ? onReleaseLock : onAcquireLock}
          >
            <Text style={styles.lockBtnText}>
              {canControl ? "RILASCIA" : "PRENDI CONTROLLO"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stereo Camera View */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>STEREOCAMERA ({camSide.toUpperCase()})</Text>
          <View style={styles.segRow}>
            {(["left", "right"] as const).map((s) => (
              <TouchableOpacity
                key={s}
                style={[styles.segBtn, camSide === s && styles.segBtnActive]}
                onPress={() => setCamSide(s)}
              >
                <Text style={styles.segText}>{s.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.videoBox}>
          {activeFrame ? (
            <Image source={{ uri: activeFrame }} style={styles.videoImg} resizeMode="cover" />
          ) : (
            <View style={styles.mockVideoHud}>
              <View style={styles.hudHeader}>
                <Text style={styles.hudTitle}>SIMULAZIONE STEREO VISION HUD</Text>
                <Text style={styles.hudBadge}>CAM {camSide.toUpperCase()}</Text>
              </View>
              <View style={styles.hudReticle}>
                <View style={styles.hudCrossHoriz} />
                <View style={styles.hudCrossVert} />
                <View style={styles.hudBox} />
              </View>
              <View style={styles.hudFooter}>
                <Text style={styles.hudText}>RIS: 1280x720 · FPS: 30 · FOV: 110°</Text>
                <Text style={styles.hudTarget}>TARGET: OSTACOLO [1.35m | 94%]</Text>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Gait & Speed */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>ANDATURA</Text>
          <Text style={styles.sectionTitle}>VELOCITÀ: {speed}%</Text>
        </View>
        <View style={styles.segRow}>
          {["STAND", "TROT", "WALK", "SIT"].map((g) => (
            <TouchableOpacity
              key={g}
              disabled={!canControl}
              style={[styles.segBtn, gait === g && styles.segBtnActive, !canControl && styles.disabled]}
              onPress={() => {
                setGait(g);
                triggerMotion(`CMD:GAIT_${g}`);
              }}
            >
              <Text style={styles.segText}>{g}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={[styles.segRow, { marginTop: 8 }]}>
          {[25, 50, 75, 100].map((v) => (
            <TouchableOpacity
              key={v}
              style={[styles.segBtn, speed === v && styles.segBtnActive]}
              onPress={() => setSpeed(v)}
            >
              <Text style={styles.segText}>{v}%</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Directional Pad */}
        <View style={styles.padGrid}>
          <View style={styles.padRow}>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.padBtn, !canControl && styles.disabled]}
              onPress={() => triggerMotion("CMD:STRAFE_L")}
            >
              <Text style={styles.padText}>↖</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.padBtn, !canControl && styles.disabled]}
              onPress={() => triggerMotion("CMD:FORWARD")}
            >
              <Text style={styles.padText}>▲</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.padBtn, !canControl && styles.disabled]}
              onPress={() => triggerMotion("CMD:STRAFE_R")}
            >
              <Text style={styles.padText}>↗</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.padRow}>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.padBtn, !canControl && styles.disabled]}
              onPress={() => triggerMotion("CMD:TURN_L")}
            >
              <Text style={styles.padText}>↺</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.padBtn, styles.stopBtn, !canControl && styles.disabled]}
              onPress={() => triggerMotion("CMD:STOP")}
            >
              <Text style={styles.padText}>STOP</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.padBtn, !canControl && styles.disabled]}
              onPress={() => triggerMotion("CMD:TURN_R")}
            >
              <Text style={styles.padText}>↻</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.padRow}>
            <View style={{ flex: 1 }} />
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.padBtn, !canControl && styles.disabled]}
              onPress={() => triggerMotion("CMD:BACKWARD")}
            >
              <Text style={styles.padText}>▼</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
          </View>
        </View>

        {/* E-STOP */}
        <TouchableOpacity style={styles.estopBtn} onPress={triggerEstop}>
          <Text style={styles.estopText}>E-STOP EMERGENZA</Text>
        </TouchableOpacity>
      </View>

      {/* LiDAR Radar */}
      <LidarRadar
        points={snapshot.lidarPointsCloud}
        frontDistanceM={snapshot.telemetry.frontDistanceMeters}
        fusion={snapshot.fusion}
      />

      {/* Quick Decision Banner */}
      <View
        style={[
          styles.card,
          { borderLeftWidth: 4, borderLeftColor: riskColor(snapshot.thought.currentDecision.riskLevel) },
        ]}
      >
        <Text style={styles.sectionTitle}>
          DECISIONE: {snapshot.thought.currentDecision.command} ({snapshot.thought.currentDecision.riskLevel})
        </Text>
        <Text style={styles.reasonText}>{snapshot.thought.currentDecision.justification}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 12, gap: 12, backgroundColor: "#090d16" },
  card: {
    backgroundColor: "#111827",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1f2937",
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badgeLive: { color: "#34d399", fontSize: 11, fontWeight: "700" },
  battText: { color: "#e5e7eb", fontSize: 12, fontWeight: "700" },
  lockLabel: { color: "#fbbf24", fontSize: 12, fontWeight: "600" },
  lockBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  lockAcquire: { backgroundColor: "#2563eb" },
  lockRelease: { backgroundColor: "#374151" },
  lockBtnText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  sectionTitle: { color: "#9ca3af", fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
  segRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  segBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    backgroundColor: "#1f2937",
    borderRadius: 6,
    alignItems: "center",
  },
  segBtnActive: { backgroundColor: "#065f46", borderWidth: 1, borderColor: "#10b981" },
  segText: { color: "#f9fafb", fontSize: 11, fontWeight: "700" },
  videoBox: {
    marginTop: 8,
    height: 190,
    backgroundColor: "#030712",
    borderRadius: 8,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  videoImg: { width: "100%", height: "100%" },
  mockVideoHud: {
    width: "100%",
    height: "100%",
    backgroundColor: "#030712",
    padding: 10,
    justifyContent: "space-between",
  },
  hudHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  hudTitle: { color: "#38bdf8", fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  hudBadge: { color: "#10b981", fontSize: 9, fontWeight: "800", backgroundColor: "#064e3b", paddingHorizontal: 5, paddingVertical: 2, borderRadius: 3 },
  hudReticle: { alignSelf: "center", width: 50, height: 50, justifyContent: "center", alignItems: "center" },
  hudCrossHoriz: { position: "absolute", width: 34, height: 1.5, backgroundColor: "#38bdf8", opacity: 0.8 },
  hudCrossVert: { position: "absolute", width: 1.5, height: 34, backgroundColor: "#38bdf8", opacity: 0.8 },
  hudBox: { width: 44, height: 44, borderWidth: 1, borderColor: "#38bdf8", opacity: 0.5, borderStyle: "dashed" },
  hudFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  hudText: { color: "#6b7280", fontSize: 9, fontWeight: "600" },
  hudTarget: { color: "#fbbf24", fontSize: 9, fontWeight: "700" },
  videoPlaceholder: { color: "#6b7280", fontSize: 12 },
  padGrid: { gap: 8, marginTop: 12 },
  padRow: { flexDirection: "row", gap: 8 },
  padBtn: {
    flex: 1,
    height: 48,
    backgroundColor: "#1f2937",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  stopBtn: { backgroundColor: "#7c2d12" },
  padText: { color: "#f9fafb", fontSize: 16, fontWeight: "800" },
  disabled: { opacity: 0.4 },
  estopBtn: {
    marginTop: 12,
    backgroundColor: "#dc2626",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  estopText: { color: "#fff", fontSize: 15, fontWeight: "900", letterSpacing: 1.5 },
  reasonText: { color: "#d1d5db", fontSize: 12, marginTop: 4 },
});
