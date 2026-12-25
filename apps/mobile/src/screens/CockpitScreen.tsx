import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, Image, StyleSheet, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import {
  ArrowLeft,
  ArrowRight,
  VideoOff,
  Sliders,
  Activity,
  OctagonAlert,
  Camera,
} from "lucide-react-native";
import { marBridge } from "@/services/marBridge";
import { Joystick } from "@/components/Joystick";
import { buildVisionStreamUrl } from "@/utils/visionUrls";
import { type CoreSnapshot, type ServerProfile } from "@/types/mar";

type Props = {
  snapshot: CoreSnapshot;
  frames: { left?: string; right?: string };
  profile: ServerProfile;
  foreground: boolean;
  blockedReason: string | null;
  commandAlert: string | null;
  onSendCommand: (cmd: string, speed?: number) => Promise<void>;
  onEstop: () => Promise<void>;
  onOpenFusion: () => void;
  onOpenSettings: () => void;
};

export function CockpitScreen({
  snapshot,
  frames,
  profile,
  foreground,
  blockedReason,
  commandAlert,
  onSendCommand,
  onEstop,
  onOpenFusion,
  onOpenSettings,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width - insets.left - insets.right < 640;
  const [gait, setGait] = useState("TROT");
  const [speed, setSpeed] = useState(50);
  const [camSide, setCamSide] = useState<"left" | "right">("left");

  const canControl = blockedReason === null;

  useEffect(() => {
    const visionBase = profile.visionBaseUrl.trim();
    if (!foreground || !visionBase) return;
    const url = buildVisionStreamUrl(visionBase, camSide);
    marBridge.startVideoStream(camSide, url).catch(() => {});
    return () => {
      marBridge.stopVideoStream(camSide).catch(() => {});
    };
  }, [camSide, foreground, profile.visionBaseUrl]);

  const triggerMotion = async (cmd: string, customSpeed?: number) => {
    if (!canControl && cmd !== "CMD:STOP") return;
    await onSendCommand(cmd, Math.min(customSpeed ?? speed, speed));
  };

  const triggerEstop = async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    await onEstop();
  };

  const activeFrame = camSide === "left" ? frames.left : frames.right;
  const linkCol =
    snapshot.link === "live"
      ? "#22C55E"
      : snapshot.link === "connecting" || snapshot.link === "reconnecting"
        ? "#F59E0B"
        : "#EF4444";

  const transportLabel =
    snapshot.activeTransport === "LORA"
      ? snapshot.rfMetrics?.rssiDbm != null
        ? `LoRa ${snapshot.rfMetrics.rssiDbm}dBm`
        : "LoRa"
      : snapshot.activeTransport === "IP"
        ? snapshot.ipMetrics?.latencyMs != null
          ? `IP ${snapshot.ipMetrics.latencyMs.toFixed(0)}ms`
          : "IP"
        : "Offline";

  return (
    <View style={styles.root}>
      {/* Keep the status bar separate from the video. */}
      <View style={[styles.viewport, { top: insets.top + 60, left: insets.left + (compact ? 12 : 154), right: insets.right + (compact ? 12 : 234), bottom: insets.bottom + 12 }]}>

        {activeFrame ? (
          <Image accessibilityLabel="Video del rover" source={{ uri: activeFrame }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : (
          <View style={styles.standbyFeed}>
            <VideoOff size={26} color="#3F3F46" strokeWidth={1.6} />
            <Text style={styles.standbyTitle}>
              Video non disponibile
            </Text>
            <Text style={styles.standbySub}>
              {camSide === "left" ? "Occhio SX" : "Occhio DX"} · stereo via IP (non LoRa)
            </Text>
            <Text style={styles.standbyHint}>
              {profile.visionBaseUrl.trim().replace(/^https?:\/\//, "") || "Video non disponibile senza un collegamento IP al rover."}
            </Text>
            <Text style={styles.standbyHint}>
              Apri Sensori per vedere il radar LiDAR.
            </Text>
          </View>
        )}
      </View>

      {/* 2. TOP STATUS STRIP */}
      <View
        style={[
          styles.topBar,
          {
            top: Math.max(8, insets.top + 4),
            left: Math.max(12, insets.left + 8),
            right: Math.max(12, insets.right + 8),
          },
        ]}
      >
        <View style={styles.barGroup}>
          <View style={styles.statusItem}>
            <View style={[styles.dot, { backgroundColor: linkCol }]} />
            <Text style={styles.barText}>{canControl ? "Pronto" : "Comandi bloccati"}</Text>
          </View>

          <View style={styles.divider} />
          <Text style={styles.barText}>{transportLabel}</Text>
          {(commandAlert || blockedReason) && (
            <Text accessibilityLiveRegion="polite" style={{ color: "#FCD34D", flexShrink: 1 }}>
              {commandAlert || blockedReason}
            </Text>
          )}

          <View style={styles.divider} />
            <Text style={styles.barMuted} numberOfLines={1}>{snapshot.telemetry.fsmState === "EMERGENCY_STOP" ? "Arresto attivo" : snapshot.telemetry.fsmState}</Text>
        </View>

        <View style={styles.barGroup}>
          <Text style={styles.metricText}>
            {snapshot.link === "live" && snapshot.telemetry.batteryVoltage > 0
              ? `Batteria ${snapshot.telemetry.batteryPercent}%` : "Batteria —"}
          </Text>
          <View style={styles.divider} />
          <Text style={styles.metricText}>
            Fronte {snapshot.telemetry.frontDistanceMeters > 0 && snapshot.link === "live"
              ? `${snapshot.telemetry.frontDistanceMeters.toFixed(2)} m` : "—"}
          </Text>
        </View>

        <View style={styles.barGroup}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={camSide === "left" ? "Mostra camera destra" : "Mostra camera sinistra"}
            style={styles.topBtn}
            onPress={() => setCamSide((s) => (s === "left" ? "right" : "left"))}
          >
            <Camera size={13} color="#E4E4E7" />
            <Text style={styles.topBtnText}>{camSide === "left" ? "SX" : "DX"}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.topBtn} onPress={onOpenFusion}>
            <Activity size={13} color="#E4E4E7" />
            <Text style={styles.topBtnText}>Sensori</Text>
          </TouchableOpacity>

          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Impostazioni" style={styles.topBtn} onPress={onOpenSettings}>
            <Sliders size={13} color="#E4E4E7" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 3. BOTTOM CONTROLS */}
      <View
        pointerEvents="box-none"
        style={[
          styles.bottomArea,
          {
            bottom: Math.max(10, insets.bottom + 6),
            left: Math.max(14, insets.left + 8),
            right: Math.max(14, insets.right + 8),
          },
        ]}
      >
        {/* Left Thumb: Strafe + Analog Joystick */}
        <View style={styles.leftStickCluster}>
          <View style={styles.strafeRow}>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.strafeBtn, !canControl && styles.disabled]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                triggerMotion("CMD:STRAFE_L");
              }}
            >
              <ArrowLeft size={14} color="#E4E4E7" />
              <Text style={styles.strafeText}>SX</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={!canControl}
              style={[styles.strafeBtn, !canControl && styles.disabled]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                triggerMotion("CMD:STRAFE_R");
              }}
            >
              <Text style={styles.strafeText}>DX</Text>
              <ArrowRight size={14} color="#E4E4E7" />
            </TouchableOpacity>
          </View>

          <Joystick
            size={130}
            disabled={!canControl}
            onVectorChange={(cmd, spd) => triggerMotion(cmd, spd)}
          />
        </View>

        {/* Right Thumb: Mini LiDAR + Gait/Speed + E-STOP */}
        <View style={styles.rightCluster}>
          <View style={styles.controlCard}>
            <View style={styles.segRow}>
              {["STAND", "TROT", "WALK", "SIT"].map((g) => {
                const active = gait === g;
                return (
                  <TouchableOpacity
                    key={g}
                    disabled={!canControl}
                    style={[styles.segBtn, active && styles.segActive, !canControl && styles.disabled]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setGait(g);
                      triggerMotion(`CMD:GAIT_${g}`);
                    }}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>
                      {g.charAt(0) + g.slice(1).toLowerCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.segRow}>
              {[25, 50, 75, 100].map((v) => {
                const active = speed === v;
                return (
                  <TouchableOpacity
                    key={v}
                    style={[styles.segBtn, active && styles.segActive]}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSpeed(v);
                    }}
                  >
                    <Text style={[styles.segText, active && styles.segTextActive]}>{v}%</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Arresto di emergenza" style={styles.estopBtn} onPress={triggerEstop} activeOpacity={0.8}>
              <OctagonAlert size={15} color="#FFFFFF" />
              <Text style={styles.estopText}>E-STOP</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#151515" },
  viewport: { position: "absolute", borderRadius: 12, overflow: "hidden" },
  standbyFeed: {
    flex: 1,
    backgroundColor: "#0E1013",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  standbyTitle: {
    color: "#71717A",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },
  standbySub: {
    color: "#52525B",
    fontSize: 11,
    fontVariant: ["tabular-nums"],
  },
  standbyHint: {
    color: "#3F3F46",
    fontSize: 10,
    textAlign: "center",
    paddingHorizontal: 24,
    marginTop: 2,
  },
  topBar: {
    position: "absolute",
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#222222",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.09)",
    paddingHorizontal: 12,
    zIndex: 20,
  },
  barGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  barText: { color: "#F4F4F5", fontSize: 11, fontWeight: "600" },
  barMuted: { color: "#A1A1AA", fontSize: 11, fontWeight: "600" },
  divider: { width: 1, height: 14, backgroundColor: "rgba(255, 255, 255, 0.1)" },
  metricText: {
    color: "#E4E4E7",
    fontSize: 11,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  topBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#22252B",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  topBtnText: { color: "#F4F4F5", fontSize: 11, fontWeight: "600" },
  bottomArea: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    zIndex: 20,
  },
  leftStickCluster: {
    alignItems: "center",
    gap: 8,
  },
  strafeRow: {
    flexDirection: "row",
    gap: 8,
  },
  strafeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(20, 22, 26, 0.82)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  strafeText: { color: "#E4E4E7", fontSize: 10, fontWeight: "700" },
  rightCluster: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
  },
  controlCard: {
    width: 212,
    backgroundColor: "#222222",
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    gap: 6,
  },
  segRow: {
    flexDirection: "row",
    backgroundColor: "#14161A",
    borderRadius: 7,
    padding: 2,
    gap: 2,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 5,
    alignItems: "center",
  },
  segActive: {
    backgroundColor: "#F4F4F5",
  },
  segText: {
    color: "#A1A1AA",
    fontSize: 10,
    fontWeight: "600",
  },
  segTextActive: {
    color: "#0B0C0E",
    fontWeight: "700",
  },
  estopBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#DC2626",
    borderRadius: 8,
    paddingVertical: 10,
  },
  estopText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  disabled: { opacity: 0.4 },
});
