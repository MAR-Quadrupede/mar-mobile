import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { X } from "lucide-react-native";
import { LidarRadar } from "@/components/LidarRadar";
import { SECTOR_ORDER, riskColor, type CoreSnapshot } from "@/types/mar";

type Props = {
  snapshot: CoreSnapshot;
  onClose: () => void;
};

export function FusionThoughtDrawer({ snapshot, onClose }: Props) {
  const { telemetry, thought, fusion } = snapshot;

  return (
    <View style={styles.backdrop}>
      <TouchableOpacity style={styles.dismissArea} activeOpacity={1} onPress={onClose} />
      <View style={styles.drawer}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Telemetria & Sensori</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={16} color="#A1A1AA" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={{ alignItems: "center" }}>
            <LidarRadar points={snapshot.lidarPointsCloud} frontDistanceM={telemetry.frontDistanceMeters} fusion={fusion} size={160} />
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Radio LoRa (via Ground Station)</Text>
            <View style={styles.listCard}>
              <View style={styles.sectorRow}>
                <Text style={styles.sectorName}>Transport</Text>
                <Text style={styles.sectorDist}>{snapshot.activeTransport}</Text>
              </View>
              <View style={[styles.sectorRow, styles.rowBorder]}>
                <Text style={styles.sectorName}>RSSI / SNR</Text>
                <Text style={styles.sectorDist}>
                  {snapshot.rfMetrics?.linkAlive && snapshot.rfMetrics.rssiDbm != null ? `${snapshot.rfMetrics.rssiDbm} dBm` : "—"}
                  {" · "}
                  {snapshot.rfMetrics?.linkAlive && snapshot.rfMetrics.snrDb != null ? `${snapshot.rfMetrics.snrDb} dB` : "—"}
                </Text>
              </View>
              <View style={[styles.sectorRow, styles.rowBorder]}>
                <Text style={styles.sectorName}>RF TX / RX</Text>
                <Text style={styles.sectorDist}>
                  {snapshot.rfMetrics?.txCount ?? 0} / {snapshot.rfMetrics?.rxCount ?? 0}
                  {snapshot.rfMetrics?.linkAlive ? " · attivo" : " · non disponibile"}
                </Text>
              </View>
              <View style={[styles.sectorRow, styles.rowBorder]}>
                <Text style={styles.sectorName}>FSM</Text>
                <Text style={styles.sectorDist}>{telemetry.fsmState}</Text>
              </View>
              <View style={[styles.sectorRow, styles.rowBorder]}>
                <Text style={styles.sectorName}>Motivo</Text>
                <Text style={[styles.sectorDist, { flex: 1, textAlign: "right" }]} numberOfLines={2}>
                  {snapshot.thought.currentDecision.justification || "—"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.grid}>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Distanza frontale</Text>
              <Text style={styles.metricVal}>{telemetry.frontDistanceMeters.toFixed(2)} m</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Ultrasuoni</Text>
              <Text style={styles.metricVal}>{telemetry.ultrasonicMeters.toFixed(2)} m</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Roll / Pitch</Text>
              <Text style={styles.metricVal}>
                {telemetry.rollDegrees.toFixed(1)}° / {telemetry.pitchDegrees.toFixed(1)}°
              </Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricLabel}>Punti LiDAR</Text>
              <Text style={styles.metricVal}>{telemetry.lidarPoints}</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Settori</Text>
            <View style={styles.listCard}>
              {SECTOR_ORDER.map((name, idx) => {
                const sec = fusion?.sectors?.[name];
                const col = riskColor(sec?.level);
                return (
                  <View
                    key={name}
                    style={[styles.sectorRow, idx > 0 && styles.rowBorder]}
                  >
                    <View style={styles.sectorLeft}>
                      <View style={[styles.riskDot, { backgroundColor: col }]} />
                      <Text style={styles.sectorName}>{name}</Text>
                    </View>
                    <Text style={styles.sectorDist}>
                      {sec?.fused_dist_cm != null ? `${sec.fused_dist_cm.toFixed(0)} cm` : "—"}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Log Decisioni ({thought.currentStage})</Text>
            <View style={styles.listCard}>
              {thought.recentThoughts.slice(0, 8).map((ev, idx) => (
                <View key={ev.id} style={[styles.thoughtItem, idx > 0 && styles.rowBorder]}>
                  <View style={styles.thoughtTop}>
                    <Text style={styles.thoughtAction}>{ev.chosenAction}</Text>
                    <Text style={styles.thoughtTime}>{ev.timestamp}</Text>
                  </View>
                  <Text style={styles.thoughtReason}>{ev.reasoning}</Text>
                </View>
              ))}
              {thought.recentThoughts.length === 0 && (
                <Text style={styles.emptyText}>Nessun evento recente.</Text>
              )}
            </View>
          </View>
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
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    zIndex: 50,
  },
  dismissArea: { flex: 1 },
  drawer: {
    width: 320,
    maxWidth: "85%",
    backgroundColor: "#14161A",
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255, 255, 255, 0.08)",
    paddingTop: 12,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.06)",
  },
  headerTitle: { color: "#F4F4F5", fontSize: 13, fontWeight: "700" },
  closeBtn: { padding: 4 },
  scroll: { padding: 14, gap: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  metric: {
    width: "48%",
    backgroundColor: "#0B0C0E",
    padding: 10,
    borderRadius: 8,
  },
  metricLabel: { color: "#71717A", fontSize: 10, fontWeight: "600" },
  metricVal: {
    color: "#F4F4F5",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  section: { gap: 6 },
  sectionTitle: { color: "#71717A", fontSize: 11, fontWeight: "600" },
  listCard: {
    backgroundColor: "#0B0C0E",
    borderRadius: 8,
    overflow: "hidden",
  },
  rowBorder: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.06)",
  },
  sectorRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sectorLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  riskDot: { width: 6, height: 6, borderRadius: 3 },
  sectorName: { color: "#E4E4E7", fontSize: 12, fontWeight: "500" },
  sectorDist: { color: "#A1A1AA", fontSize: 12, fontVariant: ["tabular-nums"] },
  thoughtItem: { paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  thoughtTop: { flexDirection: "row", justifyContent: "space-between" },
  thoughtAction: { color: "#E4E4E7", fontSize: 11, fontWeight: "700" },
  thoughtTime: { color: "#52525B", fontSize: 10, fontVariant: ["tabular-nums"] },
  thoughtReason: { color: "#A1A1AA", fontSize: 11 },
  emptyText: { color: "#52525B", fontSize: 11, padding: 12 },
});
