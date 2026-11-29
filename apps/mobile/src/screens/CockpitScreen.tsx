import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Image, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Svg, { Line, Circle, Rect } from "react-native-svg";
import {
  ArrowUp,
  ArrowDown,
  ArrowUpLeft,
  ArrowUpRight,
  RotateCcw,
  RotateCw,
  Square,
  BatteryCharging,
  Brain,
  Settings,
  Lock,
  Unlock,
  AlertOctagon,
  Camera,
} from "lucide-react-native";
import { marBridge } from "@/services/marBridge";
import { LidarRadar } from "@/components/LidarRadar";
import { riskColor, type ControlLockState, type CoreSnapshot, type ServerProfile } from "@/types/mar";

type Props = {
  snapshot: CoreSnapshot;
  lock: ControlLockState | null;
  frames: { left?: string; right?: string };
  profile: ServerProfile;
  isMockMode: boolean;
  onAcquireLock: () => Promise<void>;
  onReleaseLock: () => Promise<void>;
  onSendCommand: (cmd: string, speed?: number) => Promise<void>;
  onEstop: () => Promise<void>;
  onOpenFusion: () => void;
  onOpenSettings: () => void;
};

export function CockpitScreen({
  snapshot,
  lock,
  frames,
  profile,
  isMockMode,
  onAcquireLock,
  onReleaseLock,
  onSendCommand,
  onEstop,
  onOpenFusion,
  onOpenSettings,
}: Props) {
  const insets = useSafeAreaInsets();
  const [gait, setGait] = useState("TROT");
  const [speed, setSpeed] = useState(50);
  const [camSide, setCamSide] = useState<"left" | "right">("left");

  const canControl = Boolean(lock?.isHeldByCaller);

  useEffect(() => {
    if (isMockMode) return;
    const url = `${profile.visionBaseUrl}/stream_${camSide}.mjpg`;
    marBridge.startVideoStream(camSide, url).catch(() => {});
    return () => {
      marBridge.stopVideoStream(camSide).catch(() => {});
    };
  }, [camSide, profile.visionBaseUrl, isMockMode]);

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
  const riskCol = riskColor(snapshot.thought.currentDecision.riskLevel);
  const linkCol =
    snapshot.link === "live" ? "#10b981" : snapshot.link === "connecting" || snapshot.link === "reconnecting" ? "#f59e0b" : "#ef4444";

  const rollDeg = snapshot.telemetry.rollDegrees || 0;
  const pitchOffset = Math.max(-24, Math.min(24, (snapshot.telemetry.pitchDegrees || 0) * 1.5));

  return (
    <View style={styles.root}>
      {/* 1. FULL-SCREEN VIDEO / SYNTHETIC FPV HORIZON */}
      <View style={StyleSheet.absoluteFill}>
        {activeFrame ? (
          <Image source={{ uri: activeFrame }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        ) : (
          <View style={styles.syntheticFpv}>
            <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
              {/* Horizon line tilting with IMU roll/pitch */}
              <Line
                x1="80"
                y1={110 + pitchOffset - rollDeg * 1.2}
                x2="320"
                y2={110 + pitchOffset + rollDeg * 1.2}
                stroke="rgba(56, 189, 248, 0.35)"
                strokeWidth="1.2"
                strokeDasharray="6,4"
              />
              {/* Center FPV Reticle */}
              <Circle cx="200" cy="110" r="24" stroke="rgba(56, 189, 248, 0.3)" strokeWidth="1" fill="none" />
              <Line x1="186" y1="110" x2="195" y2="110" stroke="#38bdf8" strokeWidth="1.5" />
              <Line x1="205" y1="110" x2="214" y2="110" stroke="#38bdf8" strokeWidth="1.5" />
              <Line x1="200" y1="96" x2="200" y2="105" stroke="#38bdf8" strokeWidth="1.5" />
              <Line x1="200" y1="115" x2="200" y2="124" stroke="#38bdf8" strokeWidth="1.5" />
              {/* Target bounding box indicator */}
              <Rect
                x="178"
                y="88"
                width="44"
                height="44"
                rx="4"
                stroke="rgba(251, 191, 36, 0.45)"
                strokeWidth="1"
                strokeDasharray="4,3"
                fill="none"
              />
            </Svg>
            <View style={styles.fpvWatermark}>
              <Text style={styles.fpvWatermarkText}>
                {isMockMode ? "SIMULAZIONE FPV" : "NO VIDEO STREAM"} · CAM {camSide.toUpperCase()}
              </Text>
              <Text style={styles.fpvTargetText}>
                {snapshot.thought.activeTarget.label} · {snapshot.telemetry.frontDistanceMeters.toFixed(2)}m
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* 2. TOP FLOATING TELEMETRY BAR */}
      <View
        style={[
          styles.topBar,
          {
            top: Math.max(8, insets.top + 4),
            left: Math.max(12, insets.left + 6),
            right: Math.max(12, insets.right + 6),
          },
        ]}
      >
        {/* Left: Link + FSM + Control Lock */}
        <View style={styles.cluster}>
          <View style={styles.pill}>
            <View style={[styles.dot, { backgroundColor: linkCol }]} />
            <Text style={styles.pillText}>
              {isMockMode ? "DEMO" : snapshot.link.toUpperCase()}
            </Text>
          </View>

          <View style={[styles.pill, { borderColor: riskCol }]}>
            <Text style={[styles.pillText, { color: riskCol }]}>
              {snapshot.telemetry.fsmState}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.pill, canControl ? styles.lockActive : styles.lockIdle]}
            onPress={canControl ? onReleaseLock : onAcquireLock}
          >
            {canControl ? (
              <Unlock size={11} color="#34d399" />
            ) : (
              <Lock size={11} color="#fbbf24" />
            )}
            <Text style={[styles.pillText, { color: canControl ? "#34d399" : "#fbbf24" }]}>
              {canControl ? `@${lock?.holderUsername || "pilota"}` : "PRENDI CONTROLLO"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Center: Battery + Distance + IMU */}
        <View style={styles.cluster}>
          <View style={styles.metricChip}>
            <BatteryCharging size={12} color="#34d399" />
            <Text style={styles.metricText}>
              {snapshot.telemetry.batteryPercent}% · {snapshot.telemetry.batteryVoltage.toFixed(1)}V
            </Text>
          </View>
          <View style={styles.metricChip}>
            <Text style={styles.metricLabel}>DIST</Text>
            <Text style={[styles.metricText, { color: "#38bdf8" }]}>
              {snapshot.telemetry.frontDistanceMeters.toFixed(2)}m
            </Text>
          </View>
          <View style={styles.metricChip}>
            <Text style={styles.metricLabel}>IMU</Text>
            <Text style={styles.metricText}>
              {rollDeg.toFixed(1)}° / {snapshot.telemetry.pitchDegrees.toFixed(1)}°
            </Text>
          </View>
        </View>

        {/* Right: Cam Switch + AI Drawer + Settings */}
        <View style={styles.cluster}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setCamSide((s) => (s === "left" ? "right" : "left"))}
          >
            <Camera size={12} color="#e2e8f0" />
            <Text style={styles.iconBtnText}>{camSide === "left" ? "L" : "R"}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconBtn} onPress={onOpenFusion}>
            <Brain size={13} color="#38bdf8" />
            <Text style={styles.iconBtnText}>AI & FUSION</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconBtn} onPress={onOpenSettings}>
            <Settings size={14} color="#e2e8f0" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. BOTTOM OVERLAYS (LEFT D-PAD, CENTER DECISION, RIGHT RADAR + GAIT/ESTOP) */}
      <View
        pointerEvents="box-none"
        style={[
          styles.bottomArea,
          {
            bottom: Math.max(10, insets.bottom + 4),
            left: Math.max(12, insets.left + 6),
            right: Math.max(12, insets.right + 6),
          },
        ]}
      >
        {/* Bottom-Left: Tactical Vector Pad */}
        <View style={[styles.dpadWrap, !canControl && styles.disabled]}>
          <View style={styles.dpadRow}>
            <TouchableOpacity
              disabled={!canControl}
              style={styles.dpadBtn}
              onPress={() => triggerMotion("CMD:STRAFE_L")}
            >
              <ArrowUpLeft size={18} color="#f8fafc" />
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.dpadBtn, styles.dpadPrimary]}
              onPress={() => triggerMotion("CMD:FORWARD")}
            >
              <ArrowUp size={20} color="#f8fafc" />
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={styles.dpadBtn}
              onPress={() => triggerMotion("CMD:STRAFE_R")}
            >
              <ArrowUpRight size={18} color="#f8fafc" />
            </TouchableOpacity>
          </View>

          <View style={styles.dpadRow}>
            <TouchableOpacity
              disabled={!canControl}
              style={styles.dpadBtn}
              onPress={() => triggerMotion("CMD:TURN_L")}
            >
              <RotateCcw size={17} color="#f8fafc" />
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.dpadBtn, styles.dpadStop]}
              onPress={() => triggerMotion("CMD:STOP")}
            >
              <Square size={15} color="#fed7aa" fill="#fed7aa" />
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={styles.dpadBtn}
              onPress={() => triggerMotion("CMD:TURN_R")}
            >
              <RotateCw size={17} color="#f8fafc" />
            </TouchableOpacity>
          </View>

          <View style={styles.dpadRow}>
            <View style={styles.dpadSpacer} />
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.dpadBtn, styles.dpadPrimary]}
              onPress={() => triggerMotion("CMD:BACKWARD")}
            >
              <ArrowDown size={20} color="#f8fafc" />
            </TouchableOpacity>
            <View style={styles.dpadSpacer} />
          </View>
        </View>

        {/* Bottom-Center: Compact Decision Pill */}
        <View style={[styles.decisionPill, { borderColor: riskCol }]}>
          <Text style={[styles.decisionCmd, { color: riskCol }]} numberOfLines={1}>
            {snapshot.thought.currentDecision.command}
          </Text>
          <Text style={styles.decisionJust} numberOfLines={1}>
            {snapshot.thought.currentDecision.justification}
          </Text>
        </View>

        {/* Bottom-Right: Mini Radar + Gait/Speed + E-STOP */}
        <View style={styles.rightControls}>
          <LidarRadar
            points={snapshot.lidarPointsCloud}
            frontDistanceM={snapshot.telemetry.frontDistanceMeters}
            fusion={snapshot.fusion}
            size={110}
            compact
          />

          <View style={styles.actionPanel}>
            {/* Gait Selector */}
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
                  <Text style={[styles.segText, gait === g && styles.segTextActive]}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Speed Selector */}
            <View style={styles.segRow}>
              {[25, 50, 75, 100].map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.segBtn, speed === v && styles.segSpeedActive]}
                  onPress={() => setSpeed(v)}
                >
                  <Text style={[styles.segText, speed === v && styles.segSpeedText]}>{v}%</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* E-STOP */}
            <TouchableOpacity style={styles.estopBtn} onPress={triggerEstop} activeOpacity={0.75}>
              <AlertOctagon size={15} color="#ffffff" />
              <Text style={styles.estopText}>E-STOP</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#04070e",
  },
  syntheticFpv: {
    flex: 1,
    backgroundColor: "#050a14",
    justifyContent: "center",
    alignItems: "center",
  },
  fpvWatermark: {
    position: "absolute",
    top: "56%",
    alignItems: "center",
    gap: 2,
  },
  fpvWatermarkText: {
    color: "rgba(148, 163, 184, 0.55)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  fpvTargetText: {
    color: "rgba(251, 191, 36, 0.7)",
    fontSize: 11,
    fontWeight: "700",
  },
  topBar: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(9, 13, 22, 0.76)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 8,
    zIndex: 20,
  },
  cluster: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { color: "#f8fafc", fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
  lockActive: { borderColor: "rgba(16, 185, 129, 0.45)", backgroundColor: "rgba(6, 78, 59, 0.45)" },
  lockIdle: { borderColor: "rgba(251, 191, 36, 0.45)", backgroundColor: "rgba(120, 53, 15, 0.45)" },
  metricChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
  },
  metricLabel: { color: "#64748b", fontSize: 9, fontWeight: "800" },
  metricText: { color: "#e2e8f0", fontSize: 11, fontWeight: "700", fontVariant: ["tabular-nums"] },
  iconBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  iconBtnText: { color: "#f8fafc", fontSize: 10, fontWeight: "800" },
  bottomArea: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    zIndex: 20,
  },
  dpadWrap: {
    backgroundColor: "rgba(9, 13, 22, 0.72)",
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    gap: 6,
  },
  dpadRow: { flexDirection: "row", gap: 6 },
  dpadBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  dpadPrimary: { backgroundColor: "rgba(37, 99, 235, 0.35)", borderColor: "rgba(59, 130, 246, 0.5)" },
  dpadStop: { backgroundColor: "rgba(154, 52, 18, 0.75)", borderColor: "rgba(249, 115, 22, 0.5)" },
  dpadSpacer: { width: 44, height: 44 },
  decisionPill: {
    maxWidth: 240,
    backgroundColor: "rgba(9, 13, 22, 0.76)",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
    marginBottom: 4,
  },
  decisionCmd: { fontSize: 10, fontWeight: "900", letterSpacing: 0.6 },
  decisionJust: { color: "#cbd5e1", fontSize: 10 },
  rightControls: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  actionPanel: {
    width: 210,
    backgroundColor: "rgba(9, 13, 22, 0.76)",
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    gap: 6,
  },
  segRow: { flexDirection: "row", gap: 4 },
  segBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    alignItems: "center",
  },
  segBtnActive: { backgroundColor: "#065f46", borderWidth: 1, borderColor: "#10b981" },
  segSpeedActive: { backgroundColor: "rgba(56, 189, 248, 0.22)", borderWidth: 1, borderColor: "#38bdf8" },
  segText: { color: "#94a3b8", fontSize: 9, fontWeight: "800" },
  segTextActive: { color: "#ecfdf5" },
  segSpeedText: { color: "#38bdf8" },
  estopBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#dc2626",
    borderRadius: 9,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: "#f87171",
  },
  estopText: { color: "#ffffff", fontSize: 13, fontWeight: "900", letterSpacing: 1.2 },
  disabled: { opacity: 0.45 },
});
